/* As três medidas gerais do móvel, em metros. */
import { criar } from "./dom.js";
import { metros } from "./formato.js";

export function preencherCotas(lista, medidas) {
  const linhas = [["Largura", medidas.largura], ["Altura", medidas.altura], ["Profundidade", medidas.profundidade]];
  lista.replaceChildren(
    ...linhas.map(([nome, valor]) =>
      criar("div", { filhos: [criar("dt", { texto: nome }), criar("dd", { classe: "medida", texto: metros(valor) })] })),
  );
}
