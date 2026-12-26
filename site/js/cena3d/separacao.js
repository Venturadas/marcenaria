/* ==========================================================================
   SEPARAÇÃO — decide quanto cada peça anda, e quando.

   Módulo puro (sem three.js): recebe as peças em milímetros e devolve, para
   cada uma, o deslocamento final e a janela de tempo dentro da rolagem.
   ========================================================================== */

/* Vetor de cada "saida" do contrato (z positivo vai para o fundo). */
export const DIRECOES = {
  FRENTE: [0, 0, -1], FUNDO: [0, 0, 1],
  ESQUERDA: [-1, 0, 0], DIREITA: [1, 0, 0],
  CIMA: [0, 1, 0], BAIXO: [0, -1, 0],
};

const EIXOS = [["x", "largura"], ["y", "altura"], ["z", "profundidade"]];
const centro = (p) => EIXOS.map(([o, t]) => p[o] + p[t] / 2);

/* Quanto o volume das duas peças se atravessa em cada eixo (negativo = folga). */
const invasao = (a, da, b, db) => EIXOS.map(([o, t], i) =>
  Math.min(a[o] + a[t] + da[i], b[o] + b[t] + db[i]) - Math.max(a[o] + da[i], b[o] + db[i]));
const seCruzam = (a, da, b, db, folga = 0) => invasao(a, da, b, db).every((v) => v > -folga);

const PARADO = [0, 0, 0];

/* Quanto cada tipo anda, em relação ao passo do móvel. A caixa é a referência
   e fica no lugar; o que fecha a caixa sai mais. */
const ALCANCE = { CAIXA: 0, PORTA: 0.95, GAVETA: 0.7, PAINEL: 0.5, TAMPO: 0.4, PRATELEIRA: 0.45, OUTRO: 0.6 };

export function planejarSeparacao(pecas, medidas) {
  const maior = Math.max(medidas.largura, medidas.altura, medidas.profundidade);
  const passo = Math.min(Math.max(maior * 0.16, 160), 480);

  const itens = pecas.map((peca, indice) => ({
    peca, indice, direcao: DIRECOES[peca.saida] || DIRECOES.FRENTE, alcance: 0,
    // Perna de uma cozinha em L: tudo que fica à frente do plano principal.
    perna: peca.z + peca.profundidade / 2 < -100,
  }));

  definirAlcances(itens, passo);

  /* Além de sair pela frente, tudo se afasta um pouco do centro. Isso abre um
     vão entre vizinhas; como as posições só esticam, nunca causa colisão. */
  const meio = [medidas.largura / 2, 0, medidas.profundidade / 2];
  const esticar = [0.13, 0.2, 0];
  const lado = itens.some((i) => i.perna && centro(i.peca)[0] < meio[0]) ? -1 : 1;

  /* A perna do L inteira também se afasta da parede principal, dando espaço para
     as peças dela saírem de lado sem bater nas portas da frente. Procuramos o
     menor afastamento que resolve. */
  let abertura = 0;
  const posicionar = () => itens.forEach((i) => {
    const c = centro(i.peca);
    i.deslocamento = i.direcao.map((d, e) =>
      d * i.alcance + (c[e] - meio[e]) * esticar[e] + (e === 0 && i.perna ? lado * abertura : 0));
  });
  posicionar();
  const daPerna = itens.filter((i) => i.perna), doResto = itens.filter((i) => !i.perna);
  const bate = () => daPerna.some((a) => doResto.some((b) =>
    seCruzam(a.peca, a.deslocamento, b.peca, b.deslocamento, passo * 0.18)));
  while (daPerna.length && abertura < maior * 0.6 && bate()) { abertura += passo * 0.1; posicionar(); }

  definirJanelas(itens, medidas);
  return itens.map(({ deslocamento, inicio, fim }) => ({ deslocamento, inicio, fim }));
}

/* Distância de cada peça na sua direção. Vai de trás para a frente: quem está
   sobre outra (cuba sobre tampo, porta sobre caixa) anda sempre mais que ela. */
function definirAlcances(itens, passo) {
  const face = (i) => {
    const e = i.direcao.findIndex((d) => d !== 0), [o, t] = EIXOS[e];
    return i.direcao[e] > 0 ? i.peca[o] + i.peca[t] : -i.peca[o];
  };
  // Gavetas da mesma coluna abrem em cascata: a de baixo sai mais, e todas aparecem.
  const gavetas = itens.filter((i) => i.peca.tipo === "GAVETA");
  const degrau = (i) => {
    const coluna = gavetas.filter((g) => Math.abs(g.peca.x - i.peca.x) < 40 && Math.abs(g.peca.z - i.peca.z) < 40);
    return coluna.filter((g) => g.peca.y > i.peca.y).length;
  };

  for (const i of [...itens].sort((a, b) => face(a) - face(b))) {
    const { tipo } = i.peca;
    if (tipo === "ELETRO") {
      // Eletro embutido sai do vão; um solto, como a geladeira, só acompanha.
      const embutido = itens.some((o) => o !== i && seCruzam(o.peca, PARADO, i.peca, PARADO, -5));
      i.alcance = embutido ? passo * 0.9 : 0;
    } else {
      i.alcance = (ALCANCE[tipo] ?? 0.6) * passo;
      if (tipo === "GAVETA") i.alcance += degrau(i) * passo * 0.16;
      if (tipo === "CAIXA" && i.direcao !== DIRECOES.FRENTE) i.alcance = passo * 0.5;
      if (i.direcao[1] < 0) i.alcance = passo * 0.25; // para baixo quase não há espaço
    }
    for (const o of itens) {
      if (o === i || o.direcao !== i.direcao || !o.alcance || face(o) >= face(i)) continue;
      const e = i.direcao.findIndex((d) => d !== 0);
      const sobreposta = invasao(o.peca, PARADO, i.peca, PARADO).every((v, k) => k === e || v > 5);
      if (sobreposta) i.alcance = Math.max(i.alcance, o.alcance + passo * 0.3);
    }
  }
}

/* Ordem da coreografia, como uma desmontagem de verdade: pedra e cuba sobem,
   as frentes saem da esquerda para a direita e as caixas aparecem por último.
   Os tempos vão de 0 a 1 dentro da fase de separação. */
function definirJanelas(itens, medidas) {
  for (const i of itens) {
    const x = Math.min(Math.max(centro(i.peca)[0] / medidas.largura, 0), 1);
    const ordem = i.direcao[1] !== 0 ? 0 : 0.12 + 0.3 * x;
    i.inicio = i.perna ? Math.min(ordem, 0.1) : ordem;
    i.fim = i.inicio + 0.55;
  }
}

/* Curva macia de 0 a 1 entre dois instantes: parte e chega sem tranco. */
export function suave(inicio, fim, valor) {
  const t = Math.min(Math.max((valor - inicio) / (fim - inicio), 0), 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}
