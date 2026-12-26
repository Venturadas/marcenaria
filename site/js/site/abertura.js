/* Abertura da página inicial: o projeto em destaque no palco 3D. */
import { criarDeslizante } from "./deslizante.js";
import { porId } from "./dom.js";
import { enderecoDoProjeto, pecasDeCorte } from "./formato.js";
import { criarListaDePecas } from "./lista-pecas.js";
import { montarPalco } from "./palco.js";
import { animarEntrada, ligarRolagem, temGsap } from "./rolagem.js";

/* Mesma condição usada no CSS: palco preso só para quem aceita movimento e tem
   altura de tela suficiente (celular deitado não tem). */
const podePrender = window.matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 500px)");

const secao = document.querySelector(".abertura");
const convite = porId("convite");
const passos = [...secao.querySelectorAll("[data-passo]")];

/* Item invisível não pode receber foco: inert tira da navegação os botões e
   links que não estão na tela naquela etapa. */
function mostrarEtapa(etapa) {
  secao.dataset.etapa = etapa;
  const preso = secao.dataset.modo === "rolagem";
  secao.querySelector(".abertura__acoes").inert = preso && etapa !== 0;
  porId("fita").inert = preso && etapa !== passos.length - 1;
  passos.forEach((botao, i) => {
    if (i === etapa) botao.setAttribute("aria-current", "step");
    else botao.removeAttribute("aria-current");
  });
  porId("nome-etapa").textContent = etapa ? passos[etapa].textContent : "";
}
mostrarEtapa(0);

export function aberturaSemProjeto(texto) {
  secao.dataset.modo = "vazio";
  convite.textContent = texto;
  mostrarEtapa(0);
}

export async function abrirComProjeto(projeto) {
  const pecas = pecasDeCorte(projeto);
  const moldura = porId("moldura");
  let cena = null;
  let semCena = false;
  let lista = null;
  let rolagem = null;
  let progresso = 0;

  const avancar = (p) => {
    progresso = p;
    // Parado no começo, quem aparece é a própria foto, mais nítida que a do 3D
    moldura.classList.toggle("moldura--parada", p < 0.001);
    cena?.definirProgresso(p);
  };
  const montarLista = (interativa) => {
    lista = criarListaDePecas(porId("pecas"), pecas, { interativa, aoEscolher: (id) => cena?.selecionar(id) });
  };

  porId("ver-projeto").href = enderecoDoProjeto(projeto);
  montarLista(true);
  const deslizante = criarDeslizante(porId("deslizante"), avancar);

  /* Decide entre palco preso, controle deslizante e só a foto. Roda de novo se a
     pessoa girar o celular ou mudar a preferência de movimento. */
  function escolherModo() {
    rolagem?.desligar();
    rolagem = null;
    const modo = semCena ? "foto" : temGsap && podePrender.matches ? "rolagem" : "controle";
    secao.dataset.modo = modo;
    convite.textContent = modo === "rolagem" ? "Role para tirar o móvel da foto." : "";
    mostrarEtapa(0);
    if (modo === "rolagem") {
      rolagem = ligarRolagem(secao, projeto.foto, { aoAvancar: avancar, aoTrocarEtapa: mostrarEtapa });
    } else {
      deslizante.definir(progresso);
    }
  }

  // Sem 3D: a foto continua e a lista vira texto
  function ficarSoComAFoto() {
    semCena = true;
    cena = null;
    montarLista(false);
    porId("pecas").querySelector("ul").tabIndex = 0; // sem botões dentro, a fita recebe o foco para rolar
    escolherModo();
  }

  porId("passos").addEventListener("click", ({ target }) => {
    const botao = target.closest("[data-passo]");
    if (botao) rolagem?.irPara(Number(botao.dataset.passo));
  });
  podePrender.addEventListener("change", escolherModo);
  escolherModo();

  cena = await montarPalco({
    moldura,
    projeto,
    aoSelecionar: (peca) => lista.marcar(peca?.id ?? null),
    aoPerder: ficarSoComAFoto,
    aoMostrarFoto: () => secao.dataset.modo === "rolagem" && animarEntrada(secao),
  });
  if (cena) cena.definirProgresso(progresso); // a pessoa pode ter rolado enquanto o 3D baixava
  else ficarSoComAFoto();
}
