/* Seção "Por dentro": o projeto em destaque sai da foto e vira peças. */
import { criarDeslizante } from "./deslizante.js";
import { porId } from "./dom.js";
import { enderecoDoProjeto, pecasDeCorte } from "./formato.js";
import { criarListaDePecas } from "./lista-pecas.js";
import { montarPalco } from "./palco.js";
import { ligarRolagem } from "./rolagem.js";

/* Mesma condição usada no CSS: palco preso só para quem aceita movimento e tem
   altura de tela suficiente (celular deitado não tem). */
const podePrender = window.matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 500px)");

const secao = porId("dentro");
const passos = [...secao.querySelectorAll("[data-passo]")];

function mostrarEtapa(etapa) {
  secao.dataset.etapa = etapa;
  // Item invisível não pode receber foco: inert tira a fita da navegação
  porId("fita").inert = secao.dataset.modo === "rolagem" && etapa !== passos.length - 1;
  passos.forEach((botao, i) => {
    if (i === etapa) botao.setAttribute("aria-current", "step");
    else botao.removeAttribute("aria-current");
  });
}

/* O 3D é pesado: só começa a baixar quando a pessoa está chegando perto. */
const chegarPerto = () => new Promise((perto) => {
  new IntersectionObserver(([e], observador) => {
    if (e.isIntersecting) { observador.disconnect(); perto(); }
  }, { rootMargin: "1200px 0px" }).observe(secao);
});

export function esconderPalco() { secao.hidden = true; }

export async function abrirPalco(projeto) {
  const pecas = pecasDeCorte(projeto);
  const moldura = porId("moldura");
  let cena = null, semCena = false, lista = null, rolagem = null, progresso = 0;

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
    const modo = semCena ? "foto" : podePrender.matches ? "rolagem" : "controle";
    secao.dataset.modo = modo;
    mostrarEtapa(0);
    if (modo === "rolagem") rolagem = ligarRolagem(secao, { aoAvancar: avancar, aoTrocarEtapa: mostrarEtapa });
    else deslizante.definir(progresso);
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

  await chegarPerto();
  cena = await montarPalco({
    moldura, projeto,
    aoSelecionar: (peca) => lista.marcar(peca?.id ?? null),
    aoPerder: ficarSoComAFoto,
  });
  if (cena) cena.definirProgresso(progresso); // a pessoa pode ter rolado enquanto o 3D baixava
  else ficarSoComAFoto();
}
