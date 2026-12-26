/* Liga a rolagem da página ao palco 3D.
   Usa a rolagem nativa do navegador, a mais fluida que existe. Quem suaviza o
   movimento é só o motor 3D; duas suavizações somadas dariam sensação de atraso. */

/* Etapas: foto, saindo da foto, de frente, na folha, peça por peça.
   Em que ponto do 3D (0 a 1) cada uma começa, e onde parar ao clicar nela. */
const INICIO_DA_ETAPA = [0, 0.03, 0.34, 0.55, 0.84];
const PARADA_DA_ETAPA = [0, 0.2, 0.47, 0.8, 1];

/* Rolagem → progresso do 3D. Sempre andando, com uma pausa curta na folha pronta
   (para ler as medidas) e outra no fim. */
const CAMINHO = [[0, 0], [0.03, 0], [0.7, 0.8], [0.76, 0.8], [0.95, 1], [1, 1]];

function converter(valor, de, para) {
  const i = Math.max(1, CAMINHO.findIndex((ponto) => valor <= ponto[de]));
  const a = CAMINHO[i - 1], b = CAMINHO[i];
  const t = b[de] === a[de] ? 0 : (valor - a[de]) / (b[de] - a[de]);
  return a[para] + (b[para] - a[para]) * t;
}

export function ligarRolagem(secao, { aoAvancar, aoTrocarEtapa }) {
  const ouvintes = new AbortController();
  let inicio = 0, percurso = 1, etapa = -1, pedido = 0;

  // Mede só quando a página muda de tamanho: medir a cada rolagem travaria
  function medir() {
    const palco = secao.querySelector("[data-preso]");
    inicio = secao.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(palco).top);
    percurso = Math.max(1, secao.offsetHeight - palco.offsetHeight);
    atualizar();
  }
  function atualizar() {
    pedido = 0;
    const s = Math.min(1, Math.max(0, (window.scrollY - inicio) / percurso));
    const p = converter(s, 0, 1);
    aoAvancar(p);
    const nova = INICIO_DA_ETAPA.findLastIndex((comeco) => p >= comeco);
    if (nova !== etapa) aoTrocarEtapa((etapa = nova));
  }

  window.addEventListener("scroll", () => { pedido ||= requestAnimationFrame(atualizar); }, { passive: true, signal: ouvintes.signal });
  const observador = new ResizeObserver(medir);
  observador.observe(document.body); // conteúdo acima que muda de altura também conta
  medir();

  return {
    irPara(n) {
      const s = n === 0 ? 0 : converter(PARADA_DA_ETAPA[n], 1, 0);
      window.scrollTo({ top: inicio + percurso * s + 1, behavior: "smooth" });
    },
    desligar() { ouvintes.abort(); observador.disconnect(); cancelAnimationFrame(pedido); },
  };
}
