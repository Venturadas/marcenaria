/* Rolagem da página inicial, com GSAP + ScrollTrigger (e Lenis no computador).
   As bibliotecas entram por <script> no index.html e ficam em window.

   O palco fica preso com position: sticky (CSS), e não com o "pin" do GSAP: dá o
   mesmo resultado e não treme no celular quando a barra do navegador some. Ao
   ScrollTrigger cabe transformar a rolagem numa linha do tempo de 0 a 1. */
const { gsap, ScrollTrigger, Lenis } = window;

export const temGsap = Boolean(gsap && ScrollTrigger);
if (temGsap) gsap.registerPlugin(ScrollTrigger);

/* Etapas: foto, saindo da foto, de frente, na folha, peça por peça.
   Quando cada uma começa (0 a 1 da rolagem) e onde parar ao clicar nela. */
const INICIO_DA_ETAPA = [0, 0.09, 0.29, 0.5, 0.78];
const PARADA_DA_ETAPA = [0, 0.19, 0.43, 0.73, 0.97];

/* Progresso do 3D: anda, para um pouco para dar tempo de olhar, anda de novo. */
const TRECHOS = [
  { p: 0.2, de: 0.03, ate: 0.17 },  // a foto vira impressão e o móvel começa a sair
  { p: 0.48, de: 0.2, ate: 0.41 },  // gira até ficar de frente
  { p: 0.8, de: 0.45, ate: 0.7 },   // pousa na folha de projeto
  { p: 1, de: 0.76, ate: 0.94 },    // as peças se destacam
];

let lenis = null;

/* Lenis tira os degraus da roda do mouse. Só no computador: no toque, a rolagem do
   próprio aparelho já é contínua e mexer nela incomoda. */
export function suavizarRolagem() {
  if (!Lenis || !temGsap) return;
  gsap.matchMedia().add("(pointer: fine) and (min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
    lenis = new Lenis({ lerp: 0.12 });
    lenis.on("scroll", ScrollTrigger.update);
    const quadro = (segundos) => lenis?.raf(segundos * 1000); // um relógio só para os dois
    gsap.ticker.add(quadro);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(quadro);
      lenis.destroy();
      lenis = null;
    };
  });
}

function rolarAte(y) {
  if (lenis) lenis.scrollTo(y, { duration: 1.6 });
  else window.scrollTo({ top: y, behavior: "smooth" });
}

/* No computador a abertura tem o título à esquerda e a foto em pé à direita. A tela
   do 3D já ocupa a largura toda, então basta deslocá-la e ampliá-la no começo e
   trazê-la ao centro quando o móvel sai da foto. Mover com transform não obriga o
   3D a se redesenhar em outro tamanho. */
function posicaoInicial(moldura, foto) {
  const { clientWidth: l, clientHeight: a } = moldura;
  if (window.innerWidth < 900) return { x: 0, scale: 1 };
  const larguraFoto = Math.min(l, a * (foto.largura / foto.altura));
  const scale = Math.min(1.35, Math.max(1, (l * 0.54) / larguraFoto));
  return { x: (l - larguraFoto * scale) / 2, scale };
}

export function ligarRolagem(secao, foto, { aoAvancar, aoTrocarEtapa }) {
  const moldura = secao.querySelector(".moldura");
  const estado = { p: 0 };
  let etapa = -1;
  let gatilho;

  // gsap.context guarda tudo o que foi criado aqui, para desligar() desfazer de uma vez
  const contexto = gsap.context(() => {
    const linha = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: secao,
        start: () => `top ${document.querySelector(".topo").offsetHeight}px`, // o palco para embaixo do cabeçalho
        end: "bottom bottom",
        scrub: true, // quem suaviza é o motor 3D; suavizar duas vezes deixaria o giro atrasado
        invalidateOnRefresh: true, // tela mudou de tamanho: recalcula a posição inicial
      },
      onUpdate() {
        aoAvancar(estado.p);
        const s = this.progress();
        const nova = INICIO_DA_ETAPA.reduce((atual, inicio, i) => (s >= inicio ? i : atual), 0);
        if (nova !== etapa) aoTrocarEtapa((etapa = nova));
      },
    });
    gatilho = linha.scrollTrigger;

    for (const { p, de, ate } of TRECHOS) {
      linha.to(estado, { p, duration: ate - de, ease: "sine.inOut" }, de);
    }
    linha.fromTo(moldura,
      { x: () => posicaoInicial(moldura, foto).x, scale: () => posicaoInicial(moldura, foto).scale },
      { x: 0, scale: 1, duration: 0.2, ease: "sine.inOut" }, 0.06);
    linha.fromTo(secao.querySelector(".abertura__inicio"), { opacity: 1, y: 0 }, { opacity: 0, y: -40, duration: 0.06 }, 0.03);
    linha.fromTo("#fita", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.04 }, INICIO_DA_ETAPA[4]);
    linha.set({}, {}, 1); // estica a linha do tempo até 1, para a última etapa ter sua pausa
  }, secao);

  aoTrocarEtapa((etapa = 0));

  return {
    irPara(n) {
      rolarAte(gatilho.start + (gatilho.end - gatilho.start) * PARADA_DA_ETAPA[n]);
    },
    desligar: () => contexto.revert(),
  };
}

/* A única entrada animada do site: a foto se abre como uma porta de correr e a régua
   das etapas se desenha. Só acontece para quem está no topo da página. */
export function animarEntrada(secao) {
  if (window.scrollY > 40) return;
  gsap.timeline({ defaults: { ease: "expo.out" } })
    .fromTo(secao.querySelector(".abertura__palco"),
      { clipPath: "inset(0% 0% 0% 100%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.5, clearProps: "all" })
    .fromTo(secao.querySelector(".passos ol"),
      { clipPath: "inset(0% 100% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.1, clearProps: "all" }, 0.35);
}
