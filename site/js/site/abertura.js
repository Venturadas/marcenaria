/* Abertura da página inicial: o projeto em destaque no palco 3D. */
import { criarDeslizante } from "./deslizante.js";
import { preencherCotas } from "./cotas.js";
import { porId } from "./dom.js";
import { contarPecas, enderecoDoProjeto, pecasDeCorte } from "./formato.js";
import { criarListaDePecas } from "./lista-pecas.js";
import { montarPalco } from "./palco.js";
import { ligarRolagem } from "./rolagem.js";

/* Mesma condição usada no CSS: palco preso só para quem aceita movimento e tem
   altura de tela suficiente (celular deitado não tem). */
const podePrender = window.matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 500px)");

const secao = document.querySelector(".abertura");
const convite = porId("convite");

/* Texto invisível não pode receber foco: inert tira da navegação os botões e
   links das etapas que não estão na tela. */
function mostrarEtapa(etapa) {
  secao.dataset.etapa = etapa;
  const preso = secao.dataset.modo === "rolagem";
  secao.querySelector(".etapa__acoes").inert = preso && etapa !== 0;
  secao.querySelector(".etapa--4").inert = preso && etapa !== 3;
  for (const botao of secao.querySelectorAll("[data-passo]")) {
    if (Number(botao.dataset.passo) === etapa) botao.setAttribute("aria-current", "step");
    else botao.removeAttribute("aria-current");
  }
}
mostrarEtapa(0);

export function aberturaSemProjeto(texto) {
  secao.dataset.modo = "vazio";
  convite.textContent = texto;
  mostrarEtapa(0);
}

export async function abrirComProjeto(projeto) {
  const pecas = pecasDeCorte(projeto);
  const total = contarPecas(pecas.length);
  let cena = null;
  let semCena = false;
  let lista = null;
  let rolagem = null;
  let progresso = 0;

  const avancar = (p) => {
    progresso = p;
    cena?.definirProgresso(p);
  };
  const montarLista = (interativa) => {
    lista = criarListaDePecas(porId("pecas"), pecas, { interativa, aoEscolher: (id) => cena?.selecionar(id) });
  };

  preencherCotas(porId("cotas"), projeto.medidas);
  if (pecas.length > 1) porId("titulo-pecas").textContent = `${total}, cada uma com a sua medida`;
  porId("ver-projeto").href = enderecoDoProjeto(projeto);
  montarLista(true);

  const deslizante = criarDeslizante(porId("deslizante"), avancar);

  /* Decide entre palco preso, controle deslizante e só a foto. Roda de novo se a
     pessoa girar o celular ou mudar a preferência de movimento. */
  function escolherModo() {
    rolagem?.desligar();
    rolagem = null;
    const modo = semCena ? "foto" : podePrender.matches ? "rolagem" : "controle";
    secao.dataset.modo = modo;

    if (modo === "rolagem") {
      convite.textContent = `Role a página para ver esta foto virar protótipo e se separar em ${total}.`;
      rolagem = ligarRolagem(secao, { aoAvancar: avancar, aoTrocarEtapa: mostrarEtapa });
      return;
    }
    convite.textContent = modo === "foto"
      ? "Na foto, um móvel pronto. A lista mostra as peças que o formam, cada uma com a sua medida."
      : `Use o controle embaixo da foto para ver o protótipo se separar em ${total}.`;
    mostrarEtapa(0);
    deslizante.definir(progresso);
  }

  // Sem 3D: a foto continua e a lista vira texto
  function ficarSoComAFoto() {
    semCena = true;
    cena = null;
    montarLista(false);
    porId("pecas").tabIndex = 0; // a lista rola; sem botões dentro, ela mesma recebe o foco
    escolherModo();
  }

  porId("passos").addEventListener("click", ({ target }) => {
    const botao = target.closest("[data-passo]");
    if (botao) rolagem?.irPara(Number(botao.dataset.passo));
  });
  podePrender.addEventListener("change", escolherModo);
  escolherModo();

  cena = await montarPalco({
    moldura: porId("moldura"),
    projeto,
    aoSelecionar: (peca) => lista.marcar(peca?.id ?? null),
    aoPerder: ficarSoComAFoto,
  });
  if (cena) cena.definirProgresso(progresso); // a pessoa pode ter rolado enquanto o 3D baixava
  else ficarSoComAFoto();
}
