/* Botões do palco 3D, usados no início e na página de projeto.
   Começa só com a foto e "Visualizar projeto". O clique desmonta o móvel e o leva
   para a folha; depois aparecem os botões para ir e voltar entre as três vistas. */
import { criar } from "./dom.js";

/* progresso: ponto do roteiro 3D (0 = foto, 1 = tudo separado) */
const VISTAS = [
  { nome: "Foto", progresso: 0 },
  { nome: "Medidas", progresso: 0.8 },
  { nome: "Peças", progresso: 1 },
];
const PECAS = VISTAS.length - 1;
const DURACAO = 3800; // ms para o percurso inteiro; trechos menores levam menos
const calmo = matchMedia("(prefers-reduced-motion: reduce)");

/* aoMudarVista recebe o nome da vista escolhida. */
export function criarVistas(caixa, moldura, { aoMudarVista } = {}) {
  let cena = null, progresso = 0, quadro = 0, pedido = false;

  const visualizar = criar("button", { type: "button", classe: "botao", texto: "Visualizar projeto" });
  const botoes = VISTAS.map(({ nome }, i) => {
    const botao = criar("button", { type: "button", texto: nome });
    botao.addEventListener("click", () => irPara(i));
    return botao;
  });
  const grupo = criar("div", { classe: "vistas__grupo", filhos: botoes, hidden: true });
  grupo.setAttribute("role", "group");
  grupo.setAttribute("aria-label", "Vista do projeto");
  caixa.replaceChildren(visualizar, grupo);

  function aplicar(p) {
    progresso = p;
    // Parado no começo, quem aparece é a própria foto, mais nítida que a do 3D
    moldura.classList.toggle("moldura--parada", p === 0);
    cena.definirProgresso(p);
  }

  /* Anima do ponto atual até a vista. Um novo clique no meio do caminho só muda o rumo. */
  function irPara(i) {
    cancelAnimationFrame(quadro);
    botoes.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    aoMudarVista?.(VISTAS[i].nome);
    cena.endireitar();
    const origem = progresso, destino = VISTAS[i].progresso;
    const duracao = calmo.matches ? 0 : Math.max(1000, DURACAO * Math.abs(destino - origem));
    const inicio = performance.now();
    const passo = (agora) => {
      const t = duracao ? Math.min(1, Math.max(0, (agora - inicio) / duracao)) : 1;
      // Parte e chega devagar; no meio a velocidade é quase constante
      aplicar(t === 1 ? destino : origem + (destino - origem) * (t - Math.sin(2 * Math.PI * t) / (2 * Math.PI) * 0.7));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
  }

  function abrir() {
    visualizar.hidden = true;
    grupo.hidden = false;
    irPara(PECAS);
    botoes[PECAS].focus({ preventScroll: true }); // o botão clicado sumiu: o foco segue para o grupo
  }
  visualizar.addEventListener("click", () => {
    if (cena) return abrir();
    // O 3D ainda está baixando: avisa e abre sozinho quando chegar
    pedido = true;
    visualizar.textContent = "Preparando…";
  });

  moldura.classList.add("moldura--parada");

  return {
    ligar(novaCena) {
      cena = novaCena;
      cena.permitirGiro(true); // arrastar gira o projeto
      if (pedido) abrir();
    },
    /* Sem 3D neste aparelho: não há o que visualizar, fica a foto */
    desligar() {
      cancelAnimationFrame(quadro);
      cena = null;
      caixa.hidden = true;
    },
  };
}
