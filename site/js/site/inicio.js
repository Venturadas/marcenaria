/* Página inicial: busca os dados e distribui para cada seção. */
import { aberturaSemProjeto, abrirComProjeto } from "./abertura.js";
import { buscarProjetos } from "./api.js";
import { desenharComodos, ligarComodos } from "./comodos.js";
import { criar, porId } from "./dom.js";
import { preencherMarcenaria } from "./marcenaria.js";
import { ligarMenu } from "./menu.js";
import { ligarOrcamento } from "./orcamento.js";
import { montarPrancha } from "./prancha.js";
import { criarFiltro, mostrarProjetos } from "./projetos.js";

function recado(texto) {
  const caixa = porId("lista-projetos");
  caixa.replaceChildren(criar("p", { classe: "recado", texto }));
  caixa.setAttribute("aria-busy", "false");
}

async function iniciarProjetos() {
  let projetos;
  try {
    projetos = await buscarProjetos();
  } catch {
    aberturaSemProjeto("Os projetos não carregaram. Confira a internet e tente de novo.");
    recado("Os projetos não carregaram.");
    porId("tentar").hidden = false;
    montarPrancha(null);
    return;
  }

  if (!projetos.length) {
    aberturaSemProjeto("Conte o que você precisa e a gente desenha.");
    recado("As fotos dos primeiros projetos entram aqui em breve.");
    montarPrancha(null);
    return;
  }

  const caixa = porId("lista-projetos");
  mostrarProjetos(caixa, projetos);
  const filtrar = criarFiltro(porId("filtro"), projetos, (escolhidos) => {
    mostrarProjetos(caixa, escolhidos);
    porId("aviso-filtro").textContent = escolhidos.length === 1 ? "1 projeto" : `${escolhidos.length} projetos`;
  });
  ligarComodos(porId("casa"), projetos, filtrar);
  montarPrancha(projetos[0]);
  abrirComProjeto(projetos[0]); // a API já manda o destaque primeiro
}

porId("tentar").addEventListener("click", () => location.reload());
ligarMenu();
desenharComodos(porId("casa"));
const [marca] = await Promise.all([preencherMarcenaria(), iniciarProjetos()]);
ligarOrcamento(marca);

// Quem chega por /#orcamento foi levado ao lugar antes de as fotos entrarem: reposiciona
if (location.hash.length > 1) requestAnimationFrame(() => porId(location.hash.slice(1))?.scrollIntoView());
