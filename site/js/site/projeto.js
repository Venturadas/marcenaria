/* Página de um projeto: /projeto.html?slug=nome-do-projeto */
import { buscarProjeto, buscarProjetos } from "./api.js";
import { preencherCotas } from "./cotas.js";
import { criarDeslizante } from "./deslizante.js";
import { porId } from "./dom.js";
import { contarPecas, linkEmail, linkWhatsapp, lugarEAno, pecasDeCorte } from "./formato.js";
import { criarListaDePecas } from "./lista-pecas.js";
import { preencherMarcenaria } from "./marcenaria.js";
import { ligarMenu } from "./menu.js";
import { montarPalco } from "./palco.js";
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
  porId("detalhes").hidden = false;
}

async function montar3D(projeto, pecas) {
  let cena = null;
  let lista;
  let progresso = 0;

  function montarLista(interativa) {
    const dica = interativa ? " Escolha uma para achar no protótipo." : "";
    porId("resumo-corte").textContent = `${contarPecas(pecas.length)}.${dica}`;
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

async function mostrarOutros() {
  try {
    const outros = (await buscarProjetos()).filter((p) => p.slug !== slug).slice(0, 3);
    if (!outros.length) return;
    mostrarProjetos(porId("lista-outros"), outros, { faixas: outros.length === 1 ? 1 : 0 });
    porId("outros").hidden = false;
  } catch {
    // Extra da página: se falhar, a seção só não aparece
  }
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

async function buscarOuExplicar() {
  if (!slug) {
    mostrarErro("Projeto não encontrado", "O endereço está incompleto. Escolha um projeto na lista.", false);
    return null;
  }
  try {
    return await buscarProjeto(slug);
  } catch (erro) {
    if (erro.status === 404) mostrarErro("Projeto não encontrado", "Ele pode ter saído do ar ou o endereço está errado.", false);
    else mostrarErro("O projeto não carregou", "Confira a internet e tente de novo.", true);
    return null;
  }
}

porId("tentar").addEventListener("click", () => location.reload());
ligarMenu();
const projeto = await buscarOuExplicar();
if (projeto) {
  const pecas = pecasDeCorte(projeto);
  preencherFicha(projeto, pecas);
  montar3D(projeto, pecas);
}
mostrarOutros();
// Depois do título pronto, para a aba ficar "Projeto | Marcenaria"
const marca = await preencherMarcenaria();
if (projeto) ligarPedido(marca, projeto);
