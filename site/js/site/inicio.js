/* Página inicial: busca os dados e distribui para cada seção. */
import { abrirSala } from "./abertura.js";
import { buscarProjetos } from "./api.js";
import { desenharComodos, ligarComodos } from "./comodos.js";
import { criar, porId } from "./dom.js";
import { preencherMarcenaria } from "./marcenaria.js";
import { ligarNumero } from "./numero.js";
import { ligarOrcamento } from "./orcamento.js";
import { abrirPalco, esconderPalco } from "./palco-inicio.js";
import { criarFiltro, mostrarProjetos } from "./projetos.js";
import { ligarTelas } from "./telas.js";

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
ligarTelas();
const salaPronta = abrirSala();
desenharComodos(porId("casa"));
const [marca] = await Promise.all([preencherMarcenaria(), iniciarProjetos()]);
ligarNumero(marca); // antes do orçamento, que precisa saber para onde enviar
ligarOrcamento(marca);

// Com o móvel da abertura pronto, adianta as fotos das outras telas: elas abrem já prontas
await salaPronta;
for (const { foto, previa } of await buscarProjetos().catch(() => [])) {
  for (const src of [foto.cartao ?? foto.url, previa]) if (src) Object.assign(new Image(), { fetchPriority: "low", src });
}
