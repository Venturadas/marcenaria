/* Monta a lista de projetos. O desenho muda com a quantidade:
   - 1 projeto: faixa grande, com a foto de um lado e o título do outro;
   - 2 projetos: duas fotos grandes lado a lado;
   - 3: uma fileira; 4 ou mais: o primeiro em faixa e o resto em fileiras.
   Nas fileiras a largura de cada foto segue a proporção dela, sem cortar nada. */
import { criar } from "./dom.js";
import { COMODOS, enderecoDoProjeto, metros } from "./formato.js";

function foto(projeto) {
  const img = criar("img", {
    alt: `Foto do projeto ${projeto.titulo}`,
    loading: "lazy",
    decoding: "async",
    width: projeto.foto.largura, // reserva o espaço antes de a foto chegar
    height: projeto.foto.altura,
    src: projeto.foto.url,
  });
  // A etiqueta imita a ponta da trena: caramelo aqui sempre quer dizer medida
  const trena = criar("span", { classe: "trena medida", texto: `${metros(projeto.medidas.largura)} de largura` });
  return criar("div", { classe: "projeto__foto", filhos: [img, trena] });
}

function cartao(projeto, grande) {
  const link = criar("a", { href: enderecoDoProjeto(projeto), texto: projeto.titulo });
  const texto = criar("div", {
    classe: "projeto__texto",
    filhos: [
      criar("h3", { filhos: [link] }), // o CSS estica este link por cima da foto
    ],
  });
  if (grande) {
    // Decorativo: o título já é o link, e dois links iguais atrapalham quem usa teclado
    const convite = criar("span", { classe: "projeto__convite", texto: "Abrir em 3D" });
    convite.setAttribute("aria-hidden", "true");
    texto.append(convite);
  }
  const item = criar("li", { classe: grande ? "projeto projeto--faixa" : "projeto", filhos: [foto(projeto), texto] });
  item.style.setProperty("--proporcao", projeto.foto.largura / projeto.foto.altura);
  return item;
}

export function mostrarProjetos(caixa, projetos, { faixas = [2, 3].includes(projetos.length) ? 0 : 1 } = {}) {
  const partes = [];
  if (faixas) {
    partes.push(criar("ul", { classe: "faixas", filhos: projetos.slice(0, faixas).map((p) => cartao(p, true)) }));
  }
  if (projetos.length > faixas) {
    const classe = projetos.length - faixas === 2 ? "fileiras fileiras--par" : "fileiras";
    partes.push(criar("ul", { classe, filhos: projetos.slice(faixas).map((p) => cartao(p, false)) }));
  }
  caixa.replaceChildren(...partes);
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
