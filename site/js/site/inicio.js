/* Página inicial: busca os dados e distribui para cada seção. */
import { abrirSala } from "./abertura.js";
import { buscarProjetos } from "./api.js";
import { desenharComodos, ligarComodos } from "./comodos.js";
import { criar, porId } from "./dom.js";
import { preencherMarcenaria } from "./marcenaria.js";
import { ligarMenu } from "./menu.js";
import { ligarNumero } from "./numero.js";
import { ligarOrcamento } from "./orcamento.js";
import { abrirPalco, esconderPalco } from "./palco-inicio.js";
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
    esconderPalco();
    recado("Os projetos não carregaram.");
    porId("tentar").hidden = false;
    return;
  }

  if (!projetos.length) {
    esconderPalco();
    recado("Fotos em breve.");
    return;
  }

  const caixa = porId("lista-projetos");
  mostrarProjetos(caixa, projetos);
  const filtrar = criarFiltro(porId("filtro"), projetos, (escolhidos) => {
    mostrarProjetos(caixa, escolhidos);
    porId("aviso-filtro").textContent = escolhidos.length === 1 ? "1 projeto" : `${escolhidos.length} projetos`;
  });
  ligarComodos(porId("casa"), projetos, filtrar);
  abrirPalco(projetos[0]); // o destaque já vem primeiro
}

porId("tentar").addEventListener("click", () => location.reload());
abrirSala();
ligarMenu();
desenharComodos(porId("casa"));
const [marca] = await Promise.all([preencherMarcenaria(), iniciarProjetos()]);
ligarNumero(marca); // antes do orçamento, que precisa saber para onde enviar
ligarOrcamento(marca);

// Quem chega por /#orcamento foi levado ao lugar antes de as fotos entrarem: reposiciona
if (location.hash.length > 1) requestAnimationFrame(() => porId(location.hash.slice(1))?.scrollIntoView());
