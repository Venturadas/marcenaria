/* ==========================================================================
   SEPARAÇÃO — como cada peça se destaca da folha no fim do roteiro.

   Módulo puro (sem three.js). Tudo avança na direção de quem olha, em camadas:
   caixas pouco, tampo e cuba mais, gavetas em cascata, eletros por último. As
   portas também giram na dobradiça: assim o interior aparece de frente.
   ========================================================================== */

/* Distâncias em mm: quanto avança para a frente e quanto sobe. */
const MOVIMENTO = {
  CAIXA: [120, 0], PRATELEIRA: [320, 0], PAINEL: [330, 0], PORTA: [330, 0],
  GAVETA: [260, 0], TAMPO: [360, 150], OUTRO: [260, 0], ELETRO: [240, 0],
};
const POR_DETALHE = { NICHO: [190, 0], MICROONDAS: [470, 0], FORNO: [600, 0], CUBA: [360, 370], GELADEIRA: [200, 0] };
const ABERTURA_DA_PORTA = 72 * Math.PI / 180;

/** Para cada peça: { avanco, sobe (mm), giro (radianos), inicio, fim (0 a 1) }. */
export function planejarSeparacao(pecas) {
  const xs = pecas.map((p) => p.x + p.largura / 2);
  const esq = Math.min(...xs), vao = Math.max(...xs) - esq || 1;
  return pecas.map((peca, i) => {
    let [avanco, sobe] = POR_DETALHE[peca.detalhe] || MOVIMENTO[peca.tipo] || MOVIMENTO.OUTRO;
    if (peca.tipo === "GAVETA") {
      // Cascata: quanto mais baixa na coluna, mais aberta, e todas aparecem.
      avanco += 95 * pecas.filter((o) => o.tipo === "GAVETA" && Math.abs(o.x - peca.x) < 40 && o.y > peca.y).length;
    }
    // Pedra em pé (frontão) sobe mais que a deitada, senão some atrás dela.
    if (peca.tipo === "TAMPO" && peca.altura > peca.profundidade) [avanco, sobe] = [200, 260];

    // As frentes abrem primeiro, da esquerda para a direita; o resto vem em seguida.
    const inicio = 0.3 * (xs[i] - esq) / vao + (["PORTA", "GAVETA"].includes(peca.tipo) ? 0 : 0.12);
    return {
      avanco, sobe, inicio, fim: inicio + 0.55,
      giro: peca.tipo === "PORTA" ? ABERTURA_DA_PORTA * (dobradicaNaDireita(peca, pecas) ? 1 : -1) : 0,
    };
  });
}

/** Portas vizinhas abrem aos pares, como na obra: a 1ª para um lado, a 2ª para o outro. */
export function dobradicaNaDireita(porta, pecas) {
  // "Antes" é à esquerda de quem olha de frente; numa perna de L a parede corre em z.
  const [ao, plano, s] = porta.perna ? ["z", "x", porta.saida === "DIREITA" ? 1 : -1] : ["x", "z", 1];
  const antes = pecas.filter((o) => o.tipo === "PORTA" && Boolean(o.perna) === Boolean(porta.perna) &&
    o[ao] * s < porta[ao] * s && Math.abs(o[plano] - porta[plano]) < 5 && Math.abs(o.y - porta.y) < 5);
  return antes.length % 2 === 1;
}

/** Curva macia de 0 a 1 entre dois instantes: parte e chega sem tranco. */
export function suave(inicio, fim, valor) {
  const t = Math.min(Math.max((valor - inicio) / (fim - inicio), 0), 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}
