/* Cartões de projeto. Cada um mostra a foto real, a folha 3D em que ela se
   transforma e um botão grande: quem olha entende que dá para abrir. */
import { criar, criarSvg } from "./dom.js";
import { COMODOS, contarPecas, enderecoDoProjeto, metros, pecasDeCorte } from "./formato.js";

const imagem = (classe, src, alt, medidas = {}) => criar("img", { classe, src, alt, loading: "lazy", decoding: "async", ...medidas });

/* Cubo aberto: o mesmo desenho de "Por dentro" no menu */
function iconeCubo() {
  const icone = criarSvg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
  icone.append(criarSvg("path", { d: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" }));
  return icone;
}

function cartao(projeto) {
  const { foto, previa, titulo, medidas } = projeto;
  const fotos = criar("div", {
    classe: "cartao__fotos",
    filhos: [imagem("cartao__foto", foto.cartao ?? foto.url, `Foto do projeto ${titulo}`, { width: foto.largura, height: foto.altura })],
  });
  // A prévia é opcional: projeto novo, ainda sem ela, mostra só a foto
  if (previa) fotos.append(imagem("cartao__previa", previa, ""));

  const dados = criar("ul", {
    classe: "cartao__dados",
    filhos: [`${metros(medidas.largura)} de largura`, contarPecas(pecasDeCorte(projeto).length)].map((texto) => criar("li", { texto })),
  });
  // Um link só. O CSS estica a área dele por cima do cartão: tocar na foto também abre.
  const botao = criar("a", { classe: "botao cartao__botao", href: enderecoDoProjeto(projeto), filhos: [iconeCubo(), "Ver este móvel"] });
  botao.setAttribute("aria-label", `Ver este móvel: ${titulo}`);
  return criar("li", { classe: "cartao", filhos: [fotos, criar("h3", { texto: titulo }), dados, botao] });
}

export function mostrarProjetos(caixa, projetos) {
  caixa.replaceChildren(criar("ul", { classe: "cartoes", filhos: projetos.map(cartao) }));
  caixa.setAttribute("aria-busy", "false");
}

/* Só cria botões para cômodos que têm projeto; com um cômodo só, não há o que filtrar.
   Devolve a função que escolhe um cômodo, para outros pontos da página usarem. */
export function criarFiltro(caixa, projetos, aoFiltrar) {
  const presentes = Object.keys(COMODOS).filter((c) => projetos.some((p) => p.comodo === c));
  if (presentes.length < 2) return () => {};

  const botoes = [["", "Todos"], ...presentes.map((c) => [c, COMODOS[c]])].map(([valor, texto]) => {
    const botao = criar("button", { type: "button", texto, value: valor });
    botao.addEventListener("click", () => escolher(valor));
    return botao;
  });
  function escolher(valor) {
    for (const botao of botoes) botao.setAttribute("aria-pressed", String(botao.value === valor));
    aoFiltrar(valor ? projetos.filter((p) => p.comodo === valor) : projetos);
  }
  caixa.replaceChildren(...botoes);
  caixa.hidden = false;
  escolher("");
  return escolher;
}
