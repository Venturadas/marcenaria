/* ==========================================================================
   PROTÓTIPO — recria cada peça com o detalhe que um marceneiro reconhece:
   caixa oca com fundo e prateleiras, porta com dobradiça e perfil, gaveta com
   corpo e corrediça, tampo com o recorte da cuba, forno, geladeira...

   Cada função recebe um Montador `m` e desenha em mm, olhando a peça de frente
   (ver formas.js). O primeiro argumento de cada bloco é o nome do material,
   definido em materiais.js.
   ========================================================================== */
import { Montador } from "./formas.js";
import { dobradicaNaDireita } from "./separacao.js";

const CHAPA = 15, FUNDO = 6;

/** Devolve Map material → geometria, já na posição do móvel montado. */
export function modelarPeca(peca, todas) {
  const m = new Montador();
  const face = faceDaPeca(peca, todas);
  const deLado = face === "ESQUERDA" || face === "DIREITA";
  const t = {
    l: deLado ? peca.profundidade : peca.largura,
    a: peca.altura,
    p: deLado ? peca.largura : peca.profundidade,
  };
  const vizinhas = todas.filter((o) => o !== peca);
  const modelo = DETALHES[peca.detalhe] || TIPOS[peca.tipo] || bloco;
  modelo(m, t, { peca, face, vizinhas });
  return m.finalizar(peca, face);
}

/* ---------- Para que lado a peça olha ---------- */
function faceDaPeca(peca, todas) {
  const lateral = peca.saida === "ESQUERDA" || peca.saida === "DIREITA" ? peca.saida : null;
  if (peca.tipo === "ELETRO") return lateral || "FRENTE";
  if (peca.tipo === "TAMPO") return "FRENTE";
  if (peca.tipo !== "CAIXA") {
    // Frente fina na largura = virada de lado (a perna do L).
    if (peca.largura < peca.profundidade && peca.largura < 60) return lateral || "ESQUERDA";
    return "FRENTE";
  }
  // Caixa abre para onde houver mais frente encostada nela.
  const area = (face) => naFrenteDaCaixa(peca, face, todas)
    .reduce((soma, o) => soma + Math.max(o.largura, o.profundidade) * o.altura, 0);
  return ["FRENTE", "ESQUERDA", "DIREITA"].reduce((a, b) => (area(b) > area(a) ? b : a));
}

/* Portas, gavetas e painéis encostados numa face da caixa. */
function naFrenteDaCaixa(caixa, face, todas) {
  return todas.filter((o) => {
    if (!["PORTA", "GAVETA", "PAINEL"].includes(o.tipo) || comum(caixa, o, "y", "altura") < 20) return false;
    if (face === "FRENTE") {
      return o.largura >= o.profundidade && comum(caixa, o, "x", "largura") > 20 &&
        Math.abs(o.z + o.profundidade - caixa.z) < 40;
    }
    const folga = face === "ESQUERDA" ? o.x + o.largura - caixa.x : caixa.x + caixa.largura - o.x;
    return o.largura < o.profundidade && comum(caixa, o, "z", "profundidade") > 20 && Math.abs(folga) < 40;
  });
}

/** Peça de onde vem a cor de uma parte. A régua da caixa copia a cor das portas dela. */
export function donaDaCor(material, peca, todas) {
  if (material !== "fechamento") return peca;
  return naFrenteDaCaixa(peca, faceDaPeca(peca, todas), todas)[0] || peca;
}

/* Trecho em comum de duas peças num eixo, em mm (0 = nenhum). */
const comum = (a, b, o, t) => Math.max(0, Math.min(a[o] + a[t], b[o] + b[t]) - Math.max(a[o], b[o]));
const atravessa = (a, b) =>
  comum(a, b, "x", "largura") > 5 && comum(a, b, "y", "altura") > 5 && comum(a, b, "z", "profundidade") > 5;

/* Trecho de `o` visto de frente por quem olha `peca`: esquerda→direita. */
function naFrente(peca, o, face) {
  const x = face === "ESQUERDA" ? peca.z + peca.profundidade - o.z - o.profundidade
    : face === "DIREITA" ? o.z - peca.z : o.x - peca.x;
  const deLado = face !== "FRENTE";
  return { x, y: o.y - peca.y, l: deLado ? o.profundidade : o.largura, a: o.altura };
}

/* ---------- Marcenaria ---------- */
function caixa(m, { l, a, p }, { peca, face, vizinhas }) {
  // Peça pequena demais para ser oca (um sarrafo, um montante) fica maciça.
  if (Math.min(l, a, p) < 90) return bloco(m, { l, a, p });

  m.interior = { l, a, p, abertura: "frente" };
  const nicho = peca.detalhe === "NICHO", c = nicho ? 18 : CHAPA;
  m.chapa("chapa", 0, 0, 0, c, a, p);
  m.chapa("chapa", l - c, 0, 0, c, a, p);
  m.chapa("chapa", c, 0, 0, l - 2 * c, c, p);

  const temCuba = vizinhas.some((o) => o.detalhe === "CUBA" && atravessa(peca, o));
  if (temCuba) { // sob a cuba não há tampo de caixa: só duas travessas
    m.chapa("chapa", c, a - c, 0, l - 2 * c, c, 70);
    m.chapa("chapa", c, a - 90, p - FUNDO - c, l - 2 * c, 90, c);
  } else {
    m.chapa("chapa", c, a - c, 0, l - 2 * c, c, p);
  }
  if (!nicho) fecharVaos(m, { l, a }, naFrenteDaCaixa(peca, face, vizinhas).map((o) => naFrente(peca, o, face)));
  m.chapa("fundo", c, c, p - FUNDO - 8, l - 2 * c, a - 2 * c, FUNDO, 0.3);

  // Vão largo não se sustenta sozinho: recebe divisões a cada ~900 mm.
  const vaos = Math.max(1, Math.round(l / 900)), vao = (l - c) / vaos;
  const temEletro = vizinhas.some((o) => o.tipo === "ELETRO" && atravessa(peca, o));
  if (!temEletro) for (let i = 1; i < vaos; i++) m.chapa("chapa", i * vao, c, 12, c, a - 2 * c, p - 26);

  const qtd = nicho || temEletro ? 0 : Math.max(0, Math.min(peca.prateleiras || 0, 12));
  for (let i = 1; i <= qtd; i++) {
    const y = c + (a - 2 * c) * i / (qtd + 1) - c / 2;
    for (let v = 0; v < vaos; v++) m.chapa("chapa", v * vao + c, y, 25, vao - c, c, p - 40);
  }
}

/* As portas quase nunca cobrem a caixa inteira: sobra a faixa do puxador em cima ou
   embaixo e o acabamento do canto. Na obra isso é fechado com uma régua da mesma cor
   das frentes, um pouco recuada. */
function fecharVaos(m, { l, a }, frentes) {
  if (!frentes.length) return;
  const x0 = Math.min(...frentes.map((f) => f.x)), x1 = Math.max(...frentes.map((f) => f.x + f.l));
  const y0 = Math.min(...frentes.map((f) => f.y)), y1 = Math.max(...frentes.map((f) => f.y + f.a));
  const regua = (x, y, larg, alt) => { if (Math.min(larg, alt) > 18 && Math.min(larg, alt) < 140) m.chapa("fechamento", x, y, -1, larg, alt, 16); };
  regua(0, y1 - 14, l, a - y1 + 14);
  regua(0, 0, l, y0 + 14);
  regua(0, 0, x0 + 6, a);
  regua(x1 - 6, 0, l - x1 + 6, a);
}

const PERFIL = 20; // altura do perfil puxador, mm

/* Frente laqueada com perfil de alumínio na borda por onde a mão puxa:
   em cima nos armários de baixo, embaixo nos aéreos. */
function frenteComPerfil(m, { l, a, p }, perfilEmbaixo) {
  const y0 = perfilEmbaixo ? PERFIL : 0;
  m.chapa("frente", 0, y0, 0, l, a - PERFIL, p, 1.5);
  const y = perfilEmbaixo ? 0 : a - PERFIL;
  m.chapa("metal", 0, y, 0, l, PERFIL, 2.5, 0.8);                               // aba que aparece
  m.chapa("metal", 0, perfilEmbaixo ? y : y + PERFIL - 3, 0, l, 3, p, 0.8);     // dobra do perfil
  m.chapa("metal", 0, y, p - 3, l, PERFIL, 3, 0.8);
}

function porta(m, { l, a, p }, { peca, vizinhas }) {
  if (p > 60) return bloco(m, { l, a, p }, "frente");
  frenteComPerfil(m, { l, a, p }, peca.y > 1200);

  // Dobradiças do lado em que a porta abre.
  const naDireita = dobradicaNaDireita(peca, [peca, ...vizinhas]);
  const n = a > 1400 ? 4 : a > 900 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const y = 90 + (a - 180) * i / (n - 1), x = naDireita ? l - 23 : 23;
    m.cilindro("metal", [x, y, p - 1], [x, y, p + 2], 17.5);                    // caneco de 35 mm
    m.chapa("metal", naDireita ? x - 9 : x - 14, y - 7, p + 2, 23, 14, 9, 2);
    m.chapa("metal", naDireita ? l - 13 : 3, y - 6, p + 8, 10, 12, 42, 2);      // braço
  }
}

function gaveta(m, { l, a, p }, { peca, vizinhas }) {
  const soFrente = p <= 60, esp = soFrente ? p : 18;
  frenteComPerfil(m, { l, a, p: esp }, false);

  // O cadastro costuma trazer só a frente; o corpo vai até onde a caixa permite.
  const dona = vizinhas.find((o) => o.tipo === "CAIXA" && comum(o, peca, "x", "largura") > peca.largura * 0.8 &&
    comum(o, peca, "y", "altura") > 20 && Math.abs(o.z - peca.z - p) < 40);
  const fundo = soFrente ? (dona ? dona.profundidade - 50 : 0) : p - esp;
  if (fundo < 80 || a < 60) return;

  const c = 12, x = 30, larg = l - 60, alt = Math.max(50, a - 48), y = 14;
  m.chapa("chapa", x, y, esp, c, alt, fundo);
  m.chapa("chapa", x + larg - c, y, esp, c, alt, fundo);
  m.chapa("chapa", x + c, y, esp, larg - 2 * c, alt, c);
  m.chapa("chapa", x + c, y, esp + fundo - c, larg - 2 * c, alt, c);
  m.chapa("fundo", x + c, y + 8, esp + c, larg - 2 * c, FUNDO, fundo - 2 * c, 0.3);
  for (const lado of [x - 9, x + larg]) m.chapa("metal", lado, y + alt * 0.35, esp + 4, 9, 34, fundo - 8, 1); // corrediças
}

/* Pedra: recebe o recorte de qualquer cuba ou eletro que a atravesse. */
function tampo(m, { l, a, p }, { peca, vizinhas }) {
  const furos = vizinhas.filter((o) => o.tipo === "ELETRO" && atravessa(peca, o)).map((o) => {
    const x0 = Math.max(o.x - peca.x + 14, 30), x1 = Math.min(o.x + o.largura - peca.x - 14, l - 30);
    // Na chapa deitada o "alto" do desenho é o fundo do móvel.
    const y0 = Math.max(o.z - peca.z + 14, 30), y1 = Math.min(o.z + o.profundidade - peca.z - 14, p - 30);
    return { x: x0, y: y0, l: x1 - x0, a: y1 - y0 };
  }).filter((f) => f.l > 0 && f.a > 0);
  if (furos.length) m.chapaComFuros("pedra", l, a, p, furos, true);
  else m.chapa("pedra", 0, 0, 0, l, a, p, 2.5);
}

function painel(m, { l, a, p }, { peca, face, vizinhas }) {
  const material = p <= 40 || a <= 40 ? "frente" : "chapa";
  const furos = p > 60 ? [] : vizinhas.filter((o) => o.tipo === "ELETRO" && atravessa(peca, o))
    .map((o) => naFrente(peca, o, face))
    .map((f) => ({ x: f.x + 12, y: f.y + 12, l: f.l - 24, a: f.a - 24 }))
    .filter((f) => f.x > 5 && f.y > 5 && f.x + f.l < l - 5 && f.y + f.a < a - 5);
  if (furos.length) m.chapaComFuros(material, l, a, p, furos, false);
  else m.chapa(material, 0, 0, 0, l, a, p, 1.2);
}

function bloco(m, { l, a, p }, material = "chapa") {
  m.chapa(material, 0, 0, 0, l, a, p, 2);
}

/* ---------- Eletros e cuba (sem marcas) ---------- */
function forno(m, { l, a, p }) {
  const comando = a * 0.17, moldura = 45, porta = a - comando - 6;
  m.chapa("aco", 14, 14, 24, l - 28, a - 28, p - 24);
  m.chapa("vidro", 0, a - comando, 0, l, comando, 26, 3);
  m.chapa("vidro", 0, 0, 0, l, porta, 26, 3);
  // Visor da porta: um vidro um pouco mais claro, rebaixado numa moldura fina.
  m.chapa("visor", moldura, moldura, -0.8, l - 2 * moldura, porta - moldura - 95, 3, 0.5);
  // Barra do puxador e seus dois apoios.
  const y = porta - 45;
  for (const x of [50, l - 50]) m.cilindro("metal", [x, y, 0], [x, y, -38], 6);
  m.cilindro("metal", [28, y, -40], [l - 28, y, -40], 9);
  // Dois botões e o relógio.
  const yb = a - comando / 2;
  for (const x of [l * 0.16, l * 0.84]) {
    m.cilindro("metal", [x, yb, 0], [x, yb, -5], 23, 40);
    m.cilindro("metal", [x, yb, -5], [x, yb, -22], 18, 40);
  }
  m.chapa("luz", l / 2 - 38, yb - 9, -0.8, 76, 18, 2, 0.4);
}

function geladeira(m, { l, a, p }) {
  const esp = Math.min(70, p * 0.12), corte = a * 0.36, pe = 30;
  m.chapa("corpo", 4, pe, esp + 8, l - 8, a - pe, p - esp - 8, 4);
  m.chapa("aco", 20, 0, 60, l - 40, pe, p - 100);
  m.chapa("corpo", 0, pe, 0, l, corte - pe - 4, esp, 7);
  m.chapa("corpo", 0, corte + 4, 0, l, a - corte - 4, esp, 7);
  // Cava de pega entre as duas portas e um painel discreto.
  m.chapa("metal", 6, corte - 4, 14, l - 12, 8, 30, 1);
  m.chapa("visor", l * 0.42, a * 0.8, -0.8, l * 0.16, 90, 2, 0.5);
  m.chapa("luz", l * 0.47, a * 0.8 + 55, -1.4, l * 0.06, 12, 2, 0.3);
}

function microondas(m, { l, a, p }) {
  const painelL = l * 0.24;
  m.chapa("corpo", 0, 8, 14, l, a - 8, p - 14, 5);
  m.chapa("corpo", 0, 8, 0, l - painelL - 2, a - 8, 16, 4);
  m.chapa("corpo", l - painelL, 8, 0, painelL, a - 8, 16, 4);
  m.chapa("vidro", l * 0.09, a * 0.24, -0.8, l - painelL - l * 0.24, a * 0.56, 3, 0.5);
  m.chapa("vidro", l - painelL * 0.82, a * 0.76, -0.8, painelL * 0.64, a * 0.13, 3, 0.5);
  // Puxador vertical e teclado.
  m.cilindro("corpo", [l - painelL - 26, a * 0.16, -18], [l - painelL - 26, a * 0.88, -18], 8);
  for (const y of [0.2, 0.84]) m.cilindro("corpo", [l - painelL - 26, a * y, 2], [l - painelL - 26, a * y, -18], 6);
  for (let i = 0; i < 12; i++) {
    m.chapa("chapa", l - painelL * (0.8 - (i % 3) * 0.23), a * (0.6 - Math.floor(i / 3) * 0.13), -1, painelL * 0.15, a * 0.07, 3, 0.8);
  }
  for (const x of [30, l - 50]) m.chapa("aco", x, 0, 30, 20, 8, p - 60);
}

function cuba(m, { l, a, p }) {
  m.interior = { l, a, p, abertura: "cima" };
  const e = 4, aba = 16, atras = Math.min(85, p * 0.22), topo = a - 2;
  const x0 = 24, x1 = l - 24, z0 = 24, z1 = p - atras;
  // Aba apoiada na pedra.
  m.chapa("inox", 0, topo, 0, l, 4, z0 + e, 1);
  m.chapa("inox", 0, topo, z1, l, 4, p - z1, 1);
  m.chapa("inox", 0, topo, z0, x0 + e, 4, z1 - z0, 1);
  m.chapa("inox", x1 - e, topo, z0, l - x1 + e, 4, z1 - z0, 1);
  // Bacia aberta em cima.
  m.chapa("inox", x0, 0, z0, x1 - x0, e, z1 - z0, 1);
  m.chapa("inox", x0, 0, z0, e, topo, z1 - z0, 1);
  m.chapa("inox", x1 - e, 0, z0, e, topo, z1 - z0, 1);
  m.chapa("inox", x0, 0, z0, x1 - x0, topo, e, 1);
  m.chapa("inox", x0, 0, z1 - e, x1 - x0, topo, e, 1);
  // Degrau para acessórios, ralo e válvula.
  m.chapa("inox", x0 + e, a * 0.72, z1 - e - aba, x1 - x0 - 2 * e, 3, aba, 0.6);
  const zc = (z0 + z1) / 2, xr = l * 0.68;
  m.cilindro("metal", [xr, e, zc], [xr, e + 3, zc], 55, 40);
  m.cilindro("aco", [xr, e + 3, zc], [xr, e + 5, zc], 36, 40);

  // Torneira gourmet: base, haste, arco e ducha.
  const xt = l * 0.36, zt = p - atras / 2, h = 330, r = 95;
  m.cilindro("grafite", [xt, topo + 3, zt], [xt, topo + 12, zt], 27, 36);
  m.cilindro("grafite", [xt, topo + 10, zt], [xt, topo + 120, zt], 17, 30);
  const arco = [[xt, topo + 110, zt], [xt, topo + h * 0.7, zt]];
  for (let g = 0; g <= 180; g += 22.5) {
    const w = g * Math.PI / 180;
    arco.push([xt, topo + h + Math.sin(w) * r, zt - r + Math.cos(w) * r]);
  }
  arco.push([xt, topo + h - 40, zt - 2 * r]);
  m.tubo("grafite", arco, 11, 60);
  m.cilindro("grafite", [xt, topo + h - 30, zt - 2 * r], [xt, topo + h - 130, zt - 2 * r], 17, 30);
  m.cilindro("metal", [xt, topo + h - 130, zt - 2 * r], [xt, topo + h - 136, zt - 2 * r], 14, 30);
  m.cilindro("grafite", [xt + 14, topo + 75, zt], [xt + 85, topo + 105, zt], 6);
}

const TIPOS = {
  CAIXA: caixa, PORTA: porta, GAVETA: gaveta, TAMPO: tampo, PAINEL: painel, PRATELEIRA: painel,
  ELETRO: (m, t) => bloco(m, t, "corpo"), OUTRO: bloco,
};
const DETALHES = { FORNO: forno, GELADEIRA: geladeira, MICROONDAS: microondas, CUBA: cuba, NICHO: caixa };
