/* Menu do celular. No desktop os links ficam sempre à vista e o botão some (CSS). */
import { porId } from "./dom.js";

export function ligarMenu() {
  const botao = porId("abrir-menu");
  const menu = porId("menu");

  function alternar(aberto) {
    botao.setAttribute("aria-expanded", String(aberto));
    botao.textContent = aberto ? "Fechar" : "Menu";
    menu.classList.toggle("aberto", aberto);
  }

  botao.addEventListener("click", () => alternar(botao.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", (evento) => {
    if (evento.target.closest("a")) alternar(false);
  });
  // Esc fecha e devolve o foco para o botão, como se espera de um menu
  document.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape" || !menu.classList.contains("aberto")) return;
    alternar(false);
    botao.focus();
  });
  // Tocar fora, ou sair do menu com Tab, também fecha
  document.addEventListener("pointerdown", (evento) => {
    if (!evento.target.closest(".topo")) alternar(false);
  });
  menu.addEventListener("focusout", (evento) => {
    if (evento.relatedTarget && !evento.relatedTarget.closest(".topo")) alternar(false);
  });
}
