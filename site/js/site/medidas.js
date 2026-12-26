/* Medidas do orçamento: uma ficha por lugar ("Parede da pia", "Torre do forno"...).
   Uma obra costuma ter vários móveis lado a lado, então dá para somar fichas. */
import { criar, porId } from "./dom.js";

const LIMITE = 15;
const CAMPOS = [["largura", "Largura", "3,10"], ["altura", "Altura", "2,70"], ["profundidade", "Profundidade", "0,60"]];

function criarFicha(aoTirar) {
  const nome = criar("input", { maxLength: 60, placeholder: "Ex.: parede da pia" });
  nome.dataset.campo = "lugar";
  const medidas = CAMPOS.map(([campo, rotulo, exemplo]) => {
    const entrada = criar("input", { inputMode: "decimal", maxLength: 8, placeholder: exemplo });
    entrada.dataset.campo = campo;
    return criar("label", { texto: rotulo, filhos: [entrada] });
  });
  const tirar = criar("button", { type: "button", classe: "lugar__tirar", texto: "Remover" });
  const ficha = criar("li", {
    classe: "lugar",
    filhos: [criar("label", { texto: "Nome do lugar", filhos: [nome] }), criar("div", { classe: "campo__medidas", filhos: medidas }), tirar],
  });
  tirar.addEventListener("click", () => aoTirar(ficha));
  return ficha;
}

export function ligarMedidas() {
  const lista = porId("lugares");
  const mais = porId("mais-medida");

  function somar() {
    const ficha = criarFicha((qual) => {
      qual.remove();
      mais.disabled = false;
      mais.focus(); // o botão clicado sumiu; o foco não pode se perder
    });
    lista.append(ficha);
    mais.disabled = lista.children.length >= LIMITE;
    return ficha;
  }
  mais.addEventListener("click", () => somar().querySelector("input").focus());
  somar();

  /* Devolve uma linha de texto por ficha preenchida: "Parede da pia: 3,10 m de largura" */
  return () => [...lista.children].flatMap((ficha, i) => {
    const valor = (campo) => ficha.querySelector(`[data-campo="${campo}"]`).value.trim();
    const medidas = CAMPOS.filter(([campo]) => valor(campo))
      .map(([campo, rotulo]) => `${valor(campo).replace(/\s*m$/i, "")} m de ${rotulo.toLowerCase()}`);
    if (!medidas.length && !valor("lugar")) return [];
    return `${valor("lugar") || `Medida ${i + 1}`}: ${medidas.join(", ") || "a medir"}`;
  });
}
