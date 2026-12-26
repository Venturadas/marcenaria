/* ==========================================================================
   LEIAUTE — onde cada coisa fica na folha de projeto.

   Módulo puro: só contas, em milímetros. A elevação principal fica nas próprias
   coordenadas do móvel, então o 3D pousa em cima do traço sem conversão.
   ========================================================================== */

const VAO = 330; // espaço entre as duas elevações, atravessado pela linha de dobra

/**
 * corpo e perna: retângulos { x0, x1, y0, y1 } vistos de frente (perna pode ser null)
 * planta: { l, a } tamanho real da planta; proporcaoFoto: largura ÷ altura
 * tela: { largura, altura } em pixels
 */
export function diagramar({ corpo, perna, planta, proporcaoFoto, tela }) {
  // Em tela em pé as duas elevações se empilham; deitada, ficam lado a lado.
  const emPe = Boolean(perna) && tela.largura / tela.altura < 0.9;
  let texto = 60, d; // altura da letra em mm: depende do tamanho da folha, e vice-versa
  for (let volta = 0; volta < 4; volta++) {
    d = montar(texto, { corpo, perna, planta, proporcaoFoto, emPe });
    const { x0, x1, y0, y1 } = d.papel;
    const pixelsPorMm = Math.min(tela.largura / (x1 - x0), tela.altura / (y1 - y0)) * 0.92;
    texto = Math.min(Math.max(emPe || tela.largura < 600 || tela.altura < 450 ? 10.5 : 12.5, tela.altura * 0.0135), 18) / pixelsPorMm;
  }
  return d;
}

function montar(t, { corpo, perna, planta, proporcaoFoto, emPe }) {
  const larguraCorpo = corpo.x1 - corpo.x0, alturaCorpo = corpo.y1 - corpo.y0;
  const faixaCotas = emPe ? t * 4.2 : t * 6.4; // abaixo do móvel: cadeia e total
  const d = { emPe, texto: t, corpo, perna: null, foto: null, planta: null, faixaCotas };

  const l = perna ? perna.x1 - perna.x0 : 0, a = perna ? perna.y1 - perna.y0 : 0;
  // A foto presa e a planta dividem um retângulo livre { x, y, l, a }.
  let livre;
  let x1 = corpo.x1, y0 = corpo.y0, y1 = corpo.y1;
  if (perna && emPe) {
    d.perna = { x: corpo.x0, y: corpo.y0 - faixaCotas - t * 2 - a };
    y0 = d.perna.y;
    livre = { x: corpo.x0 + l + t * 5, y: y0, l: larguraCorpo - l - t * 5, a, deitado: true };
  } else if (perna) {
    d.perna = { x: corpo.x1 + VAO, y: 0 };
    x1 = d.perna.x + l;
    if (alturaCorpo - a > 900) livre = { x: d.perna.x, y: a + t * 3, l, a: alturaCorpo - a - t * 3 };
  }
  if (!livre) { // sem canto livre: abre uma faixa no alto da folha
    const alta = Math.max(620, alturaCorpo * 0.55);
    livre = { x: corpo.x0, y: corpo.y1 + t * 2.5, l: x1 - corpo.x0, a: alta, deitado: true };
    y1 = livre.y + alta;
  }

  const altFoto = Math.min(livre.a, livre.l / proporcaoFoto, livre.deitado ? Infinity : livre.a * 0.68);
  d.foto = { x: livre.x + altFoto * proporcaoFoto / 2, y: livre.y + livre.a - altFoto / 2, altura: altFoto };
  const resto = livre.deitado
    ? { x: livre.x + altFoto * proporcaoFoto + t * 4, y: livre.y, l: livre.l - altFoto * proporcaoFoto - t * 4, a: livre.a }
    : { x: livre.x, y: livre.y, l: livre.l, a: livre.a - altFoto - t * 2.5 };
  const escala = Math.min(resto.l / planta.l, resto.a / planta.a) * 0.85;
  if (escala > 0.15) {
    d.planta = { escala, x: resto.x + (resto.l - planta.l * escala) / 2, y: resto.y + (resto.a - planta.a * escala) / 2 };
  }

  const margem = t * 2.4, rodape = t * (emPe ? 4.6 : 3.6);
  d.papel = {
    x0: corpo.x0 - margem - t * 3.4, x1: x1 + margem + (perna && !emPe ? t * 3.4 : t),
    y0: y0 - faixaCotas - rodape - margem * 0.6, y1: y1 + margem,
  };
  d.moldura = t; // recuo da linha de margem
  d.legenda = { x: d.papel.x1 - t * 2, y: d.papel.y0 + t * 2 };
  // Escala de desenho: a menor padronizada em que a folha cabe num A3.
  const [lado, outro] = [d.papel.x1 - d.papel.x0, d.papel.y1 - d.papel.y0].sort((m, n) => n - m);
  d.escala = [5, 10, 15, 20, 25, 50, 75, 100].find((e) => lado / e <= 420 && outro / e <= 297) || 100;
  return d;
}
