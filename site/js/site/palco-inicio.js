/* Seção "Por dentro": o projeto em destaque sai da foto e vira peças. */
import { porId } from "./dom.js";
import { enderecoDoProjeto, pecasDeCorte } from "./formato.js";
import { criarListaDePecas } from "./lista-pecas.js";
import { montarPalco } from "./palco.js";
import { fimDaTroca } from "./telas.js";
import { criarVistas } from "./vistas.js";

const secao = porId("dentro");

/* O 3D é pesado: só começa quando a pessoa abre esta tela, e depois do deslize,
   para não disputar o processador com a animação. */
const abrirTela = () => new Promise((abriu) => {
  new IntersectionObserver(([e], observador) => {
    if (e.isIntersecting) { observador.disconnect(); fimDaTroca().then(abriu); }
  }).observe(secao);
});

/* Sem projeto para mostrar, a tela sai também do menu */
export function esconderPalco() {
  secao.hidden = true;
  for (const link of document.querySelectorAll('a[href="#dentro"]')) link.hidden = true;
}

export async function abrirPalco(projeto) {
  const pecas = pecasDeCorte(projeto);
  const moldura = porId("moldura");
  let cena = null, lista = null;

  const montarLista = (interativa) => {
    lista = criarListaDePecas(porId("pecas"), pecas, { interativa, aoEscolher: (id) => cena?.selecionar(id) });
  };
  // Sem 3D: a foto continua e a lista vira texto
  function ficarSoComAFoto() {
    cena = null;
    vistas.desligar();
    montarLista(false);
    porId("pecas").querySelector("ul").tabIndex = 0; // sem botões dentro, a fita recebe o foco para rolar
    mostrarFita(true);
  }
  function mostrarFita(visivel) {
    porId("fita").classList.toggle("visivel", visivel);
    porId("fita").inert = !visivel; // escondida, também sai da navegação por teclado
  }

  porId("ver-projeto").href = enderecoDoProjeto(projeto);
  montarLista(true);
  mostrarFita(false);
  const vistas = criarVistas(porId("vistas"), moldura, {
    aoMudarVista: (nome) => {
      mostrarFita(nome === "Peças");
      if (nome !== "Peças") cena.selecionar(null);
    },
  });

  await abrirTela();
  cena = await montarPalco({
    moldura, projeto,
    aoSelecionar: (peca) => lista.marcar(peca?.id ?? null),
    aoPerder: ficarSoComAFoto,
  });
  if (cena) vistas.ligar(cena);
  else ficarSoComAFoto();
}
