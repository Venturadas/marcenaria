/* Página de um projeto: /projeto.html?slug=nome-do-projeto */
import { buscarProjetos } from "./api.js";
import { preencherCotas } from "./cotas.js";
import { criarDeslizante } from "./deslizante.js";
import { porId } from "./dom.js";
import { contarPecas, linkEmail, linkWhatsapp, lugarEAno, pecasDeCorte } from "./formato.js";
import { criarListaDePecas } from "./lista-pecas.js";
import { preencherMarcenaria } from "./marcenaria.js";
import { montarPalco } from "./palco.js";
import { montarPrancha } from "./prancha.js";
import { mostrarProjetos } from "./projetos.js";

const slug = new URLSearchParams(location.search).get("slug");
const ficha = porId("ficha");

function mostrarErro(titulo, texto, podeTentar) {
  ficha.dataset.estado = "erro";
  document.title = titulo;
  porId("titulo").textContent = titulo;
  porId("descricao").textContent = texto;
  porId("saida").hidden = false;
  porId("tentar").hidden = !podeTentar;
}

function preencherFicha(projeto, pecas) {
  ficha.dataset.estado = "pronto";
  document.title = projeto.titulo;
  document.querySelector('meta[name="description"]').content =
    projeto.descricao || `${projeto.titulo}: foto real, protótipo 3D e lista de corte com ${contarPecas(pecas.length)}.`;

  porId("titulo").textContent = projeto.titulo;
  porId("local").textContent = lugarEAno(projeto);
  porId("descricao").textContent = projeto.descricao ?? "";
  preencherCotas(porId("cotas"), projeto.medidas);
  porId("estimadas").hidden = !projeto.medidasEstimadas;
  porId("corte").hidden = !pecas.length;
  porId("titulo-corte").textContent = `Lista de corte, ${contarPecas(pecas.length)}`;
  porId("detalhes").hidden = false;
}

async function montar3D(projeto, pecas) {
  let cena = null;
  let lista;
  let progresso = 0;

  function montarLista(interativa) {
    lista = criarListaDePecas(porId("pecas"), pecas, { interativa, aoEscolher: (id) => cena?.selecionar(id) });
  }
  function semCena() {
    cena = null;
    ficha.dataset.semCena = "";
    porId("deslizante").hidden = true;
    montarLista(false);
  }

  montarLista(true);
  criarDeslizante(porId("deslizante"), (p) => {
    progresso = p;
    cena?.definirProgresso(p);
  });

  cena = await montarPalco({
    moldura: porId("moldura"),
    projeto,
    aoSelecionar: (peca) => lista.marcar(peca?.id ?? null),
    aoPerder: semCena,
  });
  if (!cena) return semCena();
  cena.permitirGiro(true);
  cena.definirProgresso(progresso);
}

function mostrarOutros(projetos) {
  const outros = projetos.filter((p) => p.slug !== slug).slice(0, 3);
  if (!outros.length) return;
  mostrarProjetos(porId("lista-outros"), outros, { faixas: outros.length === 1 ? 1 : 0 });
  porId("outros").hidden = false;
}

/* O botão já nasce apontando para o formulário; com WhatsApp ou e-mail
   configurado, ele abre a conversa citando este projeto. */
function ligarPedido(marca, projeto) {
  const mensagem = `Olá! Vi o projeto "${projeto.titulo}" no site e quero um orçamento de algo parecido.\n${location.href}`;
  const zap = linkWhatsapp(marca.whatsapp, mensagem);
  const botao = porId("pedir");
  if (zap) Object.assign(botao, { href: zap, target: "_blank", rel: "noopener", textContent: "Pedir um assim no WhatsApp" });
  else if (marca.email) botao.href = linkEmail(marca.email, `Orçamento: ${projeto.titulo}`, mensagem);
}

porId("tentar").addEventListener("click", () => location.reload());

let projetos = [];
let projeto = null;
try {
  projetos = await buscarProjetos();
  projeto = projetos.find((p) => p.slug === slug);
  if (!projeto) mostrarErro("Projeto não encontrado", "Ele pode ter saído do ar.", false);
} catch {
  mostrarErro("O projeto não carregou", "Confira a internet e tente de novo.", true);
}

if (projeto) {
  const pecas = pecasDeCorte(projeto);
  preencherFicha(projeto, pecas);
  montar3D(projeto, pecas);
  montarPrancha(projeto);
}
mostrarOutros(projetos);
// Depois do título pronto, para a aba ficar "Projeto | Marcenaria"
const marca = await preencherMarcenaria();
if (projeto) ligarPedido(marca, projeto);
