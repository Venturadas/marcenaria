/* Abertura do site: um armário desenhado do tamanho da tela.
   As portas abrem, o título aparece dentro do móvel e cada porta mostra a medida.

   Tudo aqui é HTML e CSS. As portas só mudam "transform", que o navegador anima na
   placa de vídeo sem recalcular a página: por isso é leve até em celular simples. */
import { criar, criarSvg, porId } from "./dom.js";
import { inteiro } from "./formato.js";

const ALTURA_REAL = 2700; // mm: um armário até o teto. Dela sai a escala de todas as medidas.
const calmo = matchMedia("(prefers-reduced-motion: reduce)");

/* O que há atrás das portas. Cada desenho cabe em 100 × 100 e se apoia na base. */
const ret = (x, y, l, a, c = "a") => criarSvg("rect", { x, y: 100 - y - a, width: l, height: a, rx: 1, class: c });
const INTERIORES = {
  pratos: () => [ret(0, 48, 100, 2.5), ...[0, 4, 8, 12, 16].map((y) => ret(12, y, 34, 3, "b")), ret(60, 0, 12, 20, "c"), ret(76, 0, 12, 20, "c"),
    ret(12, 51, 16, 22, "c"), ret(34, 51, 16, 30), ret(58, 51, 30, 14, "b")],
  livros: () => [ret(0, 48, 100, 2.5), ...[36, 30, 38, 33, 36, 28].map((a, i) => ret(10 + i * 9, 0, 7.5, a, "abc"[i % 3])), ret(70, 0, 22, 16, "b"),
    ...[30, 36, 32, 38].map((a, i) => ret(52 + i * 9.5, 51, 8, a, "bca"[i % 3])), ret(12, 51, 26, 18, "c")],
  cabides: () => [ret(0, 90, 100, 1.6), ...[8, 24, 40, 56, 72].map((x, i) =>
    criarSvg("path", { class: "bacba"[i], d: `M${x + 10} 10v4l10 6v${[52, 44, 58, 40, 50][i]}h-20v-${[52, 44, 58, 40, 50][i]}l10-6` })), ret(12, 0, 30, 9, "c"), ret(56, 0, 30, 9, "a")],
  potes: () => [ret(0, 48, 100, 2.5), ret(10, 0, 20, 30, "c"), ret(36, 0, 20, 24, "b"), ret(62, 0, 26, 36), ret(14, 51, 30, 20, "b"), ret(56, 51, 14, 28), ret(76, 51, 14, 28, "c")],
};

function desenhar(nome) {
  return criarSvg("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", class: "vao__dentro" }, INTERIORES[nome]());
}

/* Um vão do móvel: fundo, conteúdo e as frentes que o fecham.
   area = [coluna, quantas colunas, linha]; lados = "e" (dobradiça à esquerda), "d" ou "ed" (par). */
function criarVao({ area: [coluna, colunas, linha], lados, dentro, gavetas }) {
  const vao = criar("div", { classe: gavetas ? "vao vao--gavetas" : "vao" });
  vao.style.gridArea = `${linha} / ${coluna} / span 1 / span ${colunas}`;
  if (dentro) vao.append(desenhar(dentro));
  const frente = (classe) => criar("button", { type: "button", tabIndex: -1, classe: `frente ${classe}`, filhos: [criar("span", { classe: "frente__medida medida" })] });
  if (gavetas) for (let i = 0; i < gavetas; i++) vao.append(frente("frente--gaveta"));
  else for (const lado of lados) vao.append(frente(`frente--${lado === "e" ? "esquerda" : "direita"}`));
  return vao;
}

/* O mesmo armário em três formatos: celular (4 colunas), tablet/notebook (6) e monitor largo (8). */
function planta(largura) {
  if (largura < 760) {
    return { colunas: 4, nicho: [1, 4], vaos: [
      { area: [1, 2, 1], lados: "ed", dentro: "livros" }, { area: [3, 2, 1], lados: "ed", dentro: "pratos" },
      { area: [1, 2, 3], lados: "ed", dentro: "potes" }, { area: [3, 2, 3], gavetas: 3 },
    ] };
  }
  const n = largura < 1700 ? 6 : 8;
  const lado = (n - 4) / 2; // colunas de cada lado do nicho
  const vaos = [];
  for (let c = 1; c <= n; c += 2) vaos.push({ area: [c, 2, 1], lados: "ed", dentro: ["livros", "pratos", "potes", "livros"][(c - 1) / 2] });
  for (let c = 1; c <= lado; c++) {
    vaos.push({ area: [c, 1, 2], lados: "e", dentro: "cabides" }, { area: [n - c + 1, 1, 2], lados: "d", dentro: "cabides" });
  }
  vaos.push({ area: [1, 2, 3], lados: "ed", dentro: "potes" }, { area: [n - 1, 2, 3], lados: "ed", dentro: "pratos" });
  for (let c = 3; c < n - 1; c += 2) vaos.push({ area: [c, 2, 3], gavetas: 3 });
  return { colunas: n, nicho: [lado + 1, 4], vaos };
}

export function montarArmario() {
  const armario = porId("armario");
  const nicho = porId("nicho");
  let desenho = 0; // quantas colunas estão montadas agora
  let ritmo = 0;

  const abrir = (frente, aberta) => frente.classList.toggle("aberta", aberta);
  const soltas = () => [...armario.querySelectorAll(".vao:not(.vao--nicho) .frente")];

  function montar() {
    const { colunas, nicho: [inicio, quantas], vaos } = planta(armario.clientWidth);
    if (colunas !== desenho) {
      desenho = colunas;
      armario.querySelectorAll(".vao:not(.vao--nicho)").forEach((v) => v.remove());
      armario.style.setProperty("--colunas", colunas);
      nicho.style.gridArea = `2 / ${inicio} / span 1 / span ${quantas}`;
      armario.append(...vaos.map(criarVao));
      if (armario.classList.contains("pronto")) soltas().forEach((f, i) => abrir(f, i % 4 === 1));
    }
    medir();
  }

  /* As medidas são de verdade: o armário tem 2.700 mm de altura e o resto sai da escala. */
  function medir() {
    const mmPorPixel = ALTURA_REAL / armario.clientHeight;
    const emMm = (px) => inteiro(Math.round(px * mmPorPixel / 5) * 5);
    // Lê tudo antes de escrever, para o navegador calcular a página uma vez só
    const frentes = [...armario.querySelectorAll(".vao .frente")].map((f) => [f.querySelector(".frente__medida"), f.offsetWidth, f.offsetHeight]);
    const nichoL = nicho.offsetWidth, nichoA = nicho.offsetHeight;
    for (const [rotulo, l, a] of frentes) if (rotulo) rotulo.textContent = `${emMm(l)} × ${emMm(a)}`;
    porId("nicho-largura").textContent = `${emMm(nichoL)} mm`;
    porId("nicho-altura").textContent = `${emMm(nichoA)} mm`;
  }

  /* Depois da entrada, uma porta de cada vez abre ou fecha, sem pressa. */
  function viver() {
    clearInterval(ritmo);
    if (calmo.matches) return;
    let vez = 0;
    ritmo = setInterval(() => {
      const todas = soltas();
      vez = (vez + 5) % todas.length; // passo 5 espalha o movimento pelo móvel
      const abertas = todas.filter((f) => f.classList.contains("aberta"));
      abrir(todas[vez], !todas[vez].classList.contains("aberta"));
      if (abertas.length > todas.length * 0.4) abrir(abertas[0], false);
    }, 1500);
  }

  armario.addEventListener("click", ({ target }) => {
    const frente = target.closest(".vao:not(.vao--nicho) .frente");
    if (frente) frente.classList.toggle("aberta");
  });

  new ResizeObserver(montar).observe(armario);
  montar();
  // Fora da tela, o armário para: nada gasta bateria sem ninguém ver
  new IntersectionObserver(([e]) => {
    armario.classList.toggle("parado", !e.isIntersecting);
    if (e.isIntersecting) viver(); else clearInterval(ritmo);
  }).observe(armario);

  // Entrada: o armário aparece fechado e abre, primeiro as portas do título
  document.fonts.ready.then(medir);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    armario.classList.add("pronto");
    soltas().forEach((f, i) => { if (i % 4 === 1) setTimeout(() => abrir(f, true), calmo.matches ? 0 : 700 + i * 90); });
  }));
}
