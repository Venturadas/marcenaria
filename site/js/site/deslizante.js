/* Controle "Montado ↔ Separado". É um <input type="range"> de verdade, então
   setas, Home/End e leitores de tela funcionam sem código extra. */
import { criar } from "./dom.js";

function descrever(p) {
  if (p < 0.1) return "Foto";
  if (p < 0.4) return "Saindo da foto";
  if (p < 0.6) return "De frente";
  if (p < 0.85) return "Na folha de projeto";
  return "Peças separadas";
}

export function criarDeslizante(caixa, aoMudar) {
  const controle = criar("input", { type: "range", min: 0, max: 100, step: 1, value: 0 });
  controle.setAttribute("aria-label", "Separar as peças do móvel");

  function vestir() {
    const p = controle.valueAsNumber / 100;
    controle.style.setProperty("--p", p); // pinta o trecho já percorrido
    controle.setAttribute("aria-valuetext", descrever(p));
    return p;
  }
  function definir(p) {
    controle.value = Math.round(p * 100);
    aoMudar(vestir());
  }
  controle.addEventListener("input", () => aoMudar(vestir()));

  // As pontas também são botões: um toque leva direto ao começo ou ao fim.
  // O percurso é animado para dar para ver de onde cada peça saiu.
  let quadro = 0;
  function levarAte(destino) {
    cancelAnimationFrame(quadro);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return definir(destino);
    const origem = controle.valueAsNumber / 100;
    const inicio = performance.now();
    const passo = (agora) => {
      const t = Math.min(1, Math.max(0, (agora - inicio) / 1400));
      definir(origem + (destino - origem) * (t * t * (3 - 2 * t))); // começa e termina devagar
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
  }
  controle.addEventListener("pointerdown", () => cancelAnimationFrame(quadro));

  const ponta = (texto, p) => {
    const botao = criar("button", { type: "button", texto });
    botao.addEventListener("click", () => levarAte(p));
    return botao;
  };
  caixa.replaceChildren(ponta("Montado", 0), controle, ponta("Separado", 1));
  caixa.hidden = false;
  vestir();
  return { definir };
}
