/* Liga a rolagem da página ao 3D enquanto o palco está preso.
   Só roda durante a rolagem: parado, não gasta bateria. */

/* [quanto da seção já rolou, progresso do 3D]. Os trechos em que o segundo
   número não muda são pausas, para dar tempo de ler cada texto. */
const CURVA = [[0, 0], [0.05, 0], [0.26, 0.25], [0.36, 0.25], [0.56, 0.6], [0.64, 0.6], [0.88, 1], [1, 1]];

/* A partir de que ponto cada texto entra, e onde parar quando alguém clica na etapa. */
const INICIO_DA_ETAPA = [0, 0.15, 0.44, 0.74];
const PARADA_DA_ETAPA = [0, 0.31, 0.6, 0.94];

function progressoDaCena(s) {
  const i = Math.max(1, CURVA.findIndex(([x]) => s <= x));
  const [x0, y0] = CURVA[i - 1];
  const [x1, y1] = CURVA[i];
  return y0 + (y1 - y0) * ((s - x0) / (x1 - x0));
}

export function ligarRolagem(secao, { aoAvancar, aoTrocarEtapa }) {
  const preso = secao.firstElementChild;
  let atual = null;  // progresso mostrado agora
  let etapa = -1;
  let quadro = 0;

  // O palco para embaixo do cabeçalho fixo, por isso a conta desconta essa altura
  const cabecalho = () => document.querySelector(".topo").offsetHeight;
  const percurso = () => secao.offsetHeight - preso.offsetHeight;
  const rolado = () =>
    Math.min(1, Math.max(0, (cabecalho() - secao.getBoundingClientRect().top) / percurso()));

  function desenhar() {
    quadro = 0;
    const s = rolado();
    const alvo = progressoDaCena(s);
    // A roda do mouse anda aos saltos; aproximar aos poucos deixa o giro contínuo
    atual = atual === null || Math.abs(alvo - atual) < 0.001 ? alvo : atual + (alvo - atual) * 0.2;
    aoAvancar(atual);

    let nova = 0;
    INICIO_DA_ETAPA.forEach((inicio, i) => { if (s >= inicio) nova = i; });
    if (nova !== etapa) aoTrocarEtapa((etapa = nova));
    if (atual !== alvo) pedir();
  }
  function pedir() {
    quadro ||= requestAnimationFrame(desenhar);
  }

  window.addEventListener("scroll", pedir, { passive: true });
  window.addEventListener("resize", pedir);
  pedir();

  return {
    irPara(n) {
      const topo = secao.getBoundingClientRect().top + window.scrollY - cabecalho();
      window.scrollTo({ top: topo + percurso() * PARADA_DA_ETAPA[n], behavior: "smooth" });
    },
    desligar() {
      cancelAnimationFrame(quadro);
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
    },
  };
}
