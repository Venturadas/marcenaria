/* Lista de peças que conversa com o 3D.
   - clicar numa linha avisa a página (aoEscolher), que manda o 3D destacar;
   - quando a escolha nasce no 3D, a página chama marcar(id).
   Sem 3D não há o que destacar, então as linhas viram texto simples. */
import { criar } from "./dom.js";
import { inteiro, medidaDaPeca } from "./formato.js";

export function criarListaDePecas(caixa, pecas, { interativa, aoEscolher }) {
  const linhas = new Map();
  let escolhida = null;

  const lista = criar("ul", { classe: "pecas__lista" });
  lista.dataset.lenisPrevent = ""; // com o mouse em cima, a roda move a lista, não a página
  for (const peca of pecas) {
    const cor = criar("span", { classe: "pecas__cor" });
    cor.style.backgroundColor = peca.cor || "";

    // Quem vê lê "600 × 700 × 18"; o leitor de tela ouve o nome de cada medida
    const medida = criar("span", { classe: "pecas__medida medida", texto: medidaDaPeca(peca) });
    medida.setAttribute("aria-hidden", "true");
    const falada = criar("span", {
      classe: "so-leitor",
      texto: `Largura ${inteiro(peca.largura)}, altura ${inteiro(peca.altura)}, profundidade ${inteiro(peca.profundidade)} milímetros`,
    });

    const linha = criar(interativa ? "button" : "div", {
      classe: "pecas__linha",
      filhos: [
        cor,
        criar("span", { classe: "pecas__nome", texto: peca.nome }),
        criar("span", { classe: "pecas__material", texto: peca.material ?? "" }),
        medida,
        falada,
      ],
    });
    if (interativa) {
      linha.type = "button";
      linha.setAttribute("aria-pressed", "false");
      // Clicar de novo na mesma peça desfaz a escolha
      linha.addEventListener("click", () => {
        const nova = escolhida === peca.id ? null : peca.id;
        marcar(nova);
        aoEscolher(nova);
      });
    }
    linhas.set(peca.id, linha);
    lista.append(criar("li", { filhos: [linha] }));
  }

  const legenda = criar("p", { classe: "pecas__legenda", texto: "Largura × altura × profundidade, em mm" });
  caixa.replaceChildren(legenda, lista);

  /* Traz a linha para a área visível DA LISTA. Não usamos scrollIntoView porque
     ele rolaria a página inteira e, na abertura, isso mudaria a etapa do 3D. */
  function revelar(linha) {
    const l = linha.getBoundingClientRect();
    const c = lista.getBoundingClientRect();
    if (l.top < c.top) lista.scrollTop -= c.top - l.top + 8;
    else if (l.bottom > c.bottom) lista.scrollTop += l.bottom - c.bottom + 8;
    if (l.left < c.left) lista.scrollLeft -= c.left - l.left + 20;
    else if (l.right > c.right) lista.scrollLeft += l.right - c.right + 20;
  }

  function marcar(id) {
    if (!interativa) return;
    linhas.get(escolhida)?.setAttribute("aria-pressed", "false");
    const linha = linhas.get(id);
    escolhida = linha ? id : null;
    if (!linha) return;
    linha.setAttribute("aria-pressed", "true");
    revelar(linha);
  }

  return { marcar };
}
