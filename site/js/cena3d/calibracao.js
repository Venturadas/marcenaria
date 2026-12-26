/* ==========================================================================
   CALIBRAÇÃO — descobre de onde a foto foi tirada.

   Entrada: os 4 cantos da frente do móvel marcados na foto + largura e altura
   reais. Saída: a câmera (lente, posição e direção) que, olhando para o móvel
   em milímetros, reproduz exatamente aquela foto.

   Caminho: 1) homografia (plano da frente → foto);
            2) distância focal, tirada da própria homografia;
            3) posição e rotação;
            4) ajuste fino, reduzindo o erro entre canto marcado e calculado.

   Módulo puro: sem DOM e sem three.js, roda igual no navegador e no Node.
   Eixos: os do contrato (x direita, y cima, z para o fundo), em milímetros.
   ========================================================================== */

/* Lente presumida quando a foto não revela a focal: 55° no lado maior,
   perto da câmera principal de um celular. */
const FOV_PADRAO = 55 * Math.PI / 180;

/* Confiança em cada informação do ajuste fino. O canto marcado à mão erra cerca
   de 0,15% da foto; a lente real pode fugir da padrão em ~35%. Numa foto oblíqua
   os cantos mandam; numa frontal eles nada dizem da lente e a padrão prevalece. */
const ERRO_DO_CANTO = 0.0015;
const VARIACAO_DA_LENTE = 0.35;

/**
 * @returns {{
 *   focal: number,                 // em pixels da foto
 *   focalConfiavel: boolean,       // false = usou a lente presumida
 *   posicao: number[], direita: number[], cima: number[], frente: number[],
 *   erro: number,                  // erro médio de reprojeção, em pixels da foto
 *   projetar: (x:number, y:number, z:number) => {x:number, y:number, profundidade:number}
 * }}
 */
export function calcularCamera({ cantos, medidas, foto }) {
  const { largura: L, altura: A } = medidas;
  const ladoMaior = Math.max(foto.largura, foto.altura);
  if (!(L > 0 && A > 0 && ladoMaior > 0) || cantos?.length !== 4) {
    throw new Error("Calibração: informe 4 cantos, as medidas e o tamanho da foto.");
  }

  // Cantos do móvel (mm) e onde eles aparecem na foto (pixels a partir do centro).
  const reais = [[0, A], [L, A], [L, 0], [0, 0]];
  const vistos = cantos.map((c) => [(c.x - 0.5) * foto.largura, (c.y - 0.5) * foto.altura]);

  const H = homografia(reais, vistos);
  const focalPadrao = ladoMaior / 2 / Math.tan(FOV_PADRAO / 2);
  const focalDaFoto = focalPelaHomografia(H, L, A, ladoMaior);

  // Parte das duas hipóteses de lente e fica com a que melhor explica os cantos.
  let melhor = null;
  for (const focal of [focalDaFoto, focalPadrao]) {
    if (!focal) continue;
    const ajuste = ajustar(poseInicial(H, focal), reais, vistos, focalPadrao, ladoMaior);
    if (!melhor || ajuste.custo < melhor.custo) melhor = ajuste;
  }
  if (!melhor || !Number.isFinite(melhor.custo)) {
    throw new Error("Calibração: os 4 cantos não formam um retângulo visível.");
  }

  const { focal, R, t } = melhor;
  const [direita, baixo, frente] = R;
  const cima = baixo.map((v) => -v);
  // t é a origem do móvel vista da câmera; invertendo, a câmera vista do móvel.
  const posicao = [0, 1, 2].map((i) => -(R[0][i] * t[0] + R[1][i] * t[1] + R[2][i] * t[2]));

  const projetar = (x, y, z) => {
    const p = paraCamera(R, t, [x, y, z]);
    return {
      x: 0.5 + focal * p[0] / p[2] / foto.largura,
      y: 0.5 + focal * p[1] / p[2] / foto.altura,
      profundidade: p[2],
    };
  };
  const erro = reais.reduce((soma, [x, y], i) => {
    const q = projetar(x, y, 0);
    return soma + Math.hypot((q.x - cantos[i].x) * foto.largura, (q.y - cantos[i].y) * foto.altura);
  }, 0) / 4;

  return { focal, focalConfiavel: Boolean(focalDaFoto), posicao, direita, cima, frente, erro, projetar };
}

/* ---------- 1. Homografia: matriz 3×3 que leva o plano da frente até a foto ---------- */
function homografia(reais, vistos) {
  const linhas = [], valores = [];
  reais.forEach(([x, y], i) => {
    const [u, v] = vistos[i];
    linhas.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); valores.push(u);
    linhas.push([0, 0, 0, x, y, 1, -v * x, -v * y]); valores.push(v);
  });
  const h = resolver(linhas, valores);
  if (!h) throw new Error("Calibração: cantos alinhados ou repetidos.");
  return [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
}

/* ---------- 2. Focal ----------
   As colunas da homografia são os eixos x e y do móvel vistos pela lente. Na
   realidade eles são perpendiculares e têm a mesma escala; cada fato dá uma
   equação para w = 1/focal². Juntamos as duas por mínimos quadrados.
   Em foto frontal as duas viram 0 = 0 (caso degenerado) e devolvemos null. */
function focalPelaHomografia(H, L, A, ladoMaior) {
  // Trabalha em unidades próximas de 1 para o limite de degeneração fazer sentido.
  const col = (j) => [H[0][j] / ladoMaior, H[1][j] / ladoMaior, H[2][j]];
  const [a1, b1, c1] = col(0), [a2, b2, c2] = col(1);
  const m1 = Math.hypot(a1, b1), m2 = Math.hypot(a2, b2), escala = m1 * m2 || 1;
  const equacoes = [
    [(a1 * a2 + b1 * b2) / escala, -c1 * c2 / escala],
    [(m1 * m1 - m2 * m2) / escala, (c2 * c2 - c1 * c1) / escala],
  ];
  let num = 0, den = 0;
  for (const [k, r] of equacoes) { num += k * r; den += k * k; }
  const fuga = Math.abs(c1) * L + Math.abs(c2) * A; // quanto a perspectiva "foge" no móvel
  if (fuga < 0.02 || den < 1e-9 || num <= 0) return null;
  const focal = ladoMaior * Math.sqrt(den / num);
  const fov = 2 * Math.atan(ladoMaior / 2 / focal) * 180 / Math.PI;
  return fov > 12 && fov < 125 ? focal : null; // fora disso não é lente de verdade
}

/* ---------- 3. Pose ----------
   Tirando a lente da homografia sobram os dois eixos e a origem do móvel, todos
   multiplicados pela mesma escala. */
function poseInicial(H, focal) {
  const semLente = (j) => [H[0][j] / focal, H[1][j] / focal, H[2][j]];
  let ex = semLente(0), ey = semLente(1), t = semLente(2);
  const escala = 2 / (norma(ex) + norma(ey)) * (t[2] < 0 ? -1 : 1); // móvel à frente da câmera
  [ex, ey, t] = [ex, ey, t].map((v) => v.map((n) => n * escala));

  // Deixa os eixos exatamente perpendiculares; o terceiro aponta para o fundo.
  ex = unitario(ex);
  const sobra = escalar(ex, ey);
  ey = unitario(ey.map((n, i) => n - sobra * ex[i]));
  const ez = vetorial(ey, ex);
  return { focal, t, R: [0, 1, 2].map((i) => [ex[i], ey[i], ez[i]]) };
}

/* ---------- 4. Ajuste fino (Levenberg–Marquardt) ----------
   Mexe um pouquinho em 7 valores (lente, 3 giros, 3 posições), mede quanto cada
   um melhora o encaixe e repete até não haver o que ganhar. */
function ajustar(inicio, reais, vistos, focalPadrao, ladoMaior) {
  const sigma = ERRO_DO_CANTO * ladoMaior;
  const residuos = ({ focal, R, t }) => {
    const r = [];
    reais.forEach(([x, y], i) => {
      const p = paraCamera(R, t, [x, y, 0]);
      const z = Math.max(p[2], 1e-3); // canto atrás da câmera: erro enorme, mas finito
      r.push((focal * p[0] / z - vistos[i][0]) / sigma, (focal * p[1] / z - vistos[i][1]) / sigma);
    });
    r.push(Math.log(focal / focalPadrao) / VARIACAO_DA_LENTE);
    return r;
  };
  const mover = (e, d) => ({
    focal: e.focal * Math.exp(d[0]),
    R: multiplicar(rotacao(d.slice(1, 4)), e.R),
    t: e.t.map((v, i) => v + d[4 + i] * e.t[2]),
  });

  let estado = inicio, r = residuos(estado), custo = escalar(r, r), freio = 1e-3;
  for (let volta = 0; volta < 80 && freio < 1e10; volta++) {
    const passo = 1e-6;
    const J = Array.from({ length: 7 }, (_, k) => {
      const d = Array(7).fill(0); d[k] = passo;
      return residuos(mover(estado, d)).map((v, i) => (v - r[i]) / passo);
    });
    const JTJ = J.map((a) => J.map((b) => escalar(a, b)));
    JTJ.forEach((linha, i) => { linha[i] = linha[i] * (1 + freio) + 1e-9; });
    const d = resolver(JTJ, J.map((a) => -escalar(a, r)));
    if (!d) break;
    const novo = mover(estado, d), rNovo = residuos(novo), custoNovo = escalar(rNovo, rNovo);
    if (custoNovo < custo) {
      const ganho = custo - custoNovo;
      estado = novo; r = rNovo; custo = custoNovo; freio = Math.max(freio / 8, 1e-12);
      if (ganho < 1e-12) break;
    } else {
      freio *= 6;
    }
  }
  return { ...estado, custo };
}

/* ---------- Contas de apoio ---------- */
const escalar = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const norma = (v) => Math.hypot(...v);
const unitario = (v) => v.map((n) => n / norma(v));
const vetorial = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const paraCamera = (R, t, p) => R.map((linha, i) => escalar(linha, p) + t[i]);
const multiplicar = (A, B) => A.map((l) => [0, 1, 2].map((j) => l[0] * B[0][j] + l[1] * B[1][j] + l[2] * B[2][j]));

/* Matriz de rotação em torno de um vetor (fórmula de Rodrigues). */
function rotacao(w) {
  const a = norma(w);
  if (a < 1e-15) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const [x, y, z] = w.map((v) => v / a), c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  return [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ];
}

/* Sistema linear por eliminação de Gauss. Devolve null se não houver solução única.
   Cada coluna é normalizada antes, pois misturamos milímetros² com números pequenos. */
function resolver(A, b) {
  const n = b.length;
  const esc = A[0].map((_, j) => Math.max(...A.map((l) => Math.abs(l[j]))) || 1);
  const M = A.map((l, i) => [...l.map((v, j) => v / esc[j]), b[i]]);
  for (let c = 0; c < n; c++) {
    let pivo = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[pivo][c])) pivo = i;
    if (Math.abs(M[pivo][c]) < 1e-14) return null;
    [M[c], M[pivo]] = [M[pivo], M[c]];
    for (let i = 0; i < n; i++) {
      if (i === c) continue;
      const k = M[i][c] / M[c][c];
      for (let j = c; j <= n; j++) M[i][j] -= k * M[c][j];
    }
  }
  return M.map((l, i) => l[n] / l[i] / esc[i]);
}
