/* Seis móveis de exemplo em elevação (vista de frente), todos na mesma escala e
   apoiados no mesmo piso. São ilustrações nossas, não projetos entregues.
   Cada móvel é uma lista de traços em centímetros, com y medido a partir do piso:
     [x, y, largura, altura]           → retângulo
     [x, y, largura, altura, "apoio"]  → objeto que não é marcenaria (TV, fogão), tracejado */
import { criar, criarSvg } from "./dom.js";

/* Repete n colunas iguais: serve para portas e gavetas sem escrever uma a uma */
const colunas = (x, y, l, a, n) => Array.from({ length: n }, (_, i) => [x + (l / n) * i, y, l / n, a]);
const linhas = (x, y, l, a, n) => Array.from({ length: n }, (_, i) => [x, y + (a / n) * i, l, a / n]);

const MOVEIS = {
  COZINHA: [
    ...colunas(0, 210, 60, 50, 1), ...colunas(60, 150, 200, 110, 4),
    [0, 8, 60, 202], [8, 95, 44, 50, "apoio"], [8, 150, 44, 32, "apoio"],
    [60, 86, 200, 5], ...linhas(60, 8, 45, 78, 4), ...colunas(105, 8, 155, 78, 3),
    [150, 91, 3, 28, "apoio"], [150, 117, 16, 3, "apoio"],
  ],
  SALA: [
    [0, 45, 190, 150], [35, 78, 120, 70, "apoio"], ...colunas(0, 12, 190, 28, 3),
    [195, 0, 65, 240], ...linhas(195, 80, 65, 160, 4), ...colunas(195, 0, 65, 80, 2),
  ],
  QUARTO: [
    ...colunas(0, 215, 250, 45, 5), ...colunas(0, 8, 150, 207, 3), ...linhas(150, 8, 50, 90, 4),
    [150, 98, 50, 117], [153, 200, 44, 2], ...colunas(200, 8, 50, 207, 1),
  ],
  BANHEIRO: [
    ...colunas(0, 125, 120, 75, 3), [0, 82, 120, 4], ...colunas(0, 40, 80, 42, 2), ...linhas(80, 40, 40, 42, 2),
    [38, 86, 44, 12, "apoio"], [58, 98, 3, 16, "apoio"],
  ],
  ESCRITORIO: [
    [0, 72, 170, 3], ...linhas(125, 0, 45, 72, 3), [0, 0, 3, 72], [0, 150, 170, 3], [0, 190, 170, 3],
    [0, 150, 3, 43], [84, 150, 3, 43], [167, 150, 3, 43], [45, 82, 60, 36, "apoio"], [72, 75, 6, 7, "apoio"],
  ],
  AREA_GOURMET: [
    [0, 0, 80, 85], [0, 85, 80, 60, "apoio"], [15, 145, 50, 115, "apoio"],
    [80, 86, 170, 5], ...colunas(80, 8, 110, 78, 2), [190, 8, 60, 78], ...linhas(194, 12, 52, 70, 5),
    ...colunas(80, 185, 170, 45, 3), [80, 160, 170, 3],
  ],
};

const LARGURA = 270; // moldura igual para todos: é isso que mantém a mesma escala
const ALTURA = 268;

export function desenharComodos(lista) {
  for (const item of lista.children) {
    const tracos = MOVEIS[item.dataset.comodo] ?? [];
    const formas = tracos.map(([x, y, l, a, tipo]) =>
      criarSvg("rect", { x, y: ALTURA - y - a, width: l, height: a, class: tipo ?? "movel" }));
    const piso = criarSvg("line", { x1: 0, x2: LARGURA, y1: ALTURA, y2: ALTURA, class: "piso" });
    // Decorativo: o texto ao lado já diz o que é, então o leitor de tela pula o desenho
    item.prepend(criarSvg("svg", { viewBox: `-1 0 ${LARGURA} ${ALTURA + 2}`, "aria-hidden": "true" }, [...formas, piso]));
  }
}

/* Cômodo que já tem projeto publicado ganha um atalho para ele, com o filtro ligado.
   Os outros ficam sem link: não prometemos o que não há para mostrar. */
export function ligarComodos(lista, projetos, filtrar) {
  for (const item of lista.children) {
    const { comodo } = item.dataset;
    const quantos = projetos.filter((p) => p.comodo === comodo).length;
    if (!quantos) continue;
    const nome = item.querySelector("h3").textContent.toLowerCase();
    const link = criar("a", { href: "#projetos", texto: quantos === 1 ? "Ver projeto" : "Ver projetos" });
    link.append(criar("span", { classe: "so-leitor", texto: ` de ${nome}` }));
    link.addEventListener("click", () => filtrar(comodo));
    item.append(link);
  }
}
