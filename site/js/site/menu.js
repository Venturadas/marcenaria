/* Marca no menu (em cima no computador, embaixo no celular) a seção que está na tela. */
export function ligarMenu() {
  const links = [...document.querySelectorAll('.menu a[href^="#"]')];
  // Todas as seções, até as que não estão no menu: passando por elas, nada fica marcado
  const secoes = document.querySelectorAll("main > section[id]");
  const observador = new IntersectionObserver((entradas) => {
    for (const { isIntersecting, target } of entradas) {
      if (!isIntersecting) continue;
      for (const link of links) {
        if (link.hash === `#${target.id}`) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    }
  }, { rootMargin: "-45% 0px -54% 0px" }); // vale a seção que cruza o meio da tela
  secoes.forEach((secao) => observador.observe(secao));
}
