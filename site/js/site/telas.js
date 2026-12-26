/* Telas que deslizam de lado, como páginas de um caderno.
   - Cada item do menu é uma .tela; só uma fica visível, então o navegador desenha pouco.
   - No menu, a pastilha clara desliza até o item escolhido.
   - No celular, dá para trocar arrastando o dedo para o lado.
   Só "transform" é animado: a placa de vídeo move a imagem pronta, sem redesenhar nada. */

const CURVA = "cubic-bezier(0.32, 0.72, 0, 1)"; // sai rápido e pousa macio
const DURACAO = 460;
const calmo = matchMedia("(prefers-reduced-motion: reduce)");
const raiz = document.documentElement;

const menu = document.querySelector(".menu");
const marcador = menu.querySelector(".menu__marcador");
const telas = [...document.querySelectorAll(".tela")];
const rolagens = new Map(); // onde a pessoa estava em cada tela, para o "voltar"

let atual = telas.find((t) => !t.classList.contains("fora"));
let troca = null; // a passagem que está acontecendo agora, se houver
let terminou = Promise.resolve();

/* Trabalho pesado espera por aqui, para não engasgar o deslize. */
export const fimDaTroca = () => terminou;

const linkDe = (tela) => menu.querySelector(`a[href="#${tela.id}"]`);

/* Leva a pastilha para o item da tela: muda de lugar na hora e anima a diferença. */
function marcar(tela) {
  const link = linkDe(tela);
  for (const a of menu.querySelectorAll("a")) a.removeAttribute("aria-current");
  link?.setAttribute("aria-current", "page");
  const antes = marcador.getBoundingClientRect();
  marcador.getAnimations().forEach((a) => a.cancel());
  marcador.style.transform = "";
  marcador.hidden = !link?.offsetWidth; // "Etapas" não aparece no menu do celular
  if (marcador.hidden) return;
  link.append(marcador);
  const depois = marcador.getBoundingClientRect();
  if (!antes.width || calmo.matches) return;
  marcador.animate([
    { transform: `translateX(${antes.left - depois.left}px)`, width: `${antes.width}px` },
    { transform: "none", width: `${depois.width}px` },
  ], { duration: DURACAO, easing: CURVA });
}

/* Põe as duas telas lado a lado. sentido: 1 = a nova vem da direita, -1 = da esquerda. */
function preparar(nova, sentido, rolagemNova = 0) {
  troca?.encerrar();
  const velha = atual, rolagemVelha = scrollY;
  const largura = raiz.clientWidth;
  const posicoes = (p) => [-sentido * p * largura, sentido * (1 - p) * largura].map((x) => `translateX(${x}px)`);
  let animacoes = [], avanco = 0, avisar;
  terminou = new Promise((ok) => { avisar = ok; });

  rolagens.set(velha.id, rolagemVelha);
  raiz.classList.add("trocando"); // o CSS solta as telas da página; o 3D do Início pausa
  for (const t of [velha, nova]) t.classList.add("passando");
  nova.classList.remove("fora");
  velha.scrollTop = rolagemVelha;
  nova.scrollTop = rolagemNova;

  function mover(p) {
    avanco = p;
    posicoes(p).forEach((x, i) => { [velha, nova][i].style.transform = x; });
  }
  /* ficou: a tela que permanece */
  function fechar(ficou) {
    if (troca !== esta) return;
    troca = null;
    animacoes.forEach((a) => a.cancel());
    for (const t of [velha, nova]) {
      t.classList.remove("passando");
      t.classList.toggle("fora", t !== ficou);
      t.style.transform = "";
    }
    raiz.classList.remove("trocando");
    scrollTo({ top: ficou === nova ? rolagemNova : rolagemVelha, behavior: "instant" });
    avisar();
  }
  async function terminar(aceitou, animar = true) {
    const destino = aceitou ? 1 : 0;
    esta.encerrar = () => fechar(aceitou ? nova : velha);
    if (animar && !calmo.matches) {
      const [de, para] = [posicoes(avanco), posicoes(destino)];
      const duracao = DURACAO * (0.45 + 0.55 * Math.abs(destino - avanco)); // falta pouco, leva menos
      animacoes = [velha, nova].map((t, i) => t.animate(
        [{ transform: de[i] }, { transform: para[i] }], { duration: duracao, easing: CURVA, fill: "forwards" }));
      await Promise.all(animacoes.map((a) => a.finished)).catch(() => {}); // cancelada: outra troca começou
    }
    esta.encerrar();
  }
  const esta = { nova, mover, terminar, encerrar: () => fechar(velha) };
  troca = esta;
  mover(0);
  return esta;
}

function abrir(nova, { gravar = true, rolagem = 0, animar = true } = {}) {
  troca?.encerrar();
  if (nova === atual) {
    scrollTo({ top: rolagem, behavior: calmo.matches ? "instant" : "smooth" });
    return;
  }
  const passagem = preparar(nova, telas.indexOf(nova) > telas.indexOf(atual) ? 1 : -1, rolagem);
  atual = nova;
  if (gravar) history.pushState(null, "", `#${nova.id}`);
  marcar(nova);
  passagem.terminar(true, animar).then(() => {
    // Quem usa teclado ou leitor de tela continua a leitura na tela nova
    if (atual === nova && !menu.contains(document.activeElement)) nova.focus({ preventScroll: true });
  });
}

/* Arrastar com o dedo. O CSS (touch-action: pan-y) deixa a rolagem vertical com o
   navegador; aqui chega só o movimento de lado. */
function ligarDedo(area) {
  const OCUPADOS = "input, textarea, select, .pecas--fita, .moldura--3d:not(.moldura--parada)";
  let toque = null, arrasto = null;

  area.addEventListener("pointerdown", (e) => {
    const naBorda = e.clientX < 28 || e.clientX > innerWidth - 28; // ali é o "voltar" do aparelho
    toque = null;
    if (e.pointerType !== "touch" || !e.isPrimary || naBorda || e.target.closest(OCUPADOS)) return;
    toque = { x: e.clientX, y: e.clientY };
  });

  area.addEventListener("pointermove", (e) => {
    if (!e.isPrimary) return;
    if (toque) {
      const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
      if (Math.hypot(dx, dy) < 10) return;
      toque = null;
      if (Math.abs(dx) < Math.abs(dy) * 1.4) return; // está rolando a página
      const sentido = dx < 0 ? 1 : -1;
      troca?.encerrar();
      const vizinha = visiveis()[visiveis().indexOf(atual) + sentido];
      if (vizinha) arrasto = { sentido, inicio: e.clientX, x: e.clientX, hora: e.timeStamp, impulso: 0, p: 0, passagem: preparar(vizinha, sentido) };
      return;
    }
    if (!arrasto) return;
    if (troca !== arrasto.passagem) { arrasto = null; return; } // o menu foi usado no meio
    const tempo = e.timeStamp - arrasto.hora;
    if (tempo > 0) arrasto.impulso = arrasto.impulso * 0.4 - arrasto.sentido * (e.clientX - arrasto.x) / tempo * 0.6;
    arrasto.x = e.clientX;
    arrasto.hora = e.timeStamp;
    arrasto.p = Math.min(1, Math.max(0, -arrasto.sentido * (e.clientX - arrasto.inicio) / innerWidth));
    arrasto.passagem.mover(arrasto.p);
  });

  function soltar(e) {
    if (!e.isPrimary) return;
    toque = null;
    const a = arrasto;
    arrasto = null;
    if (!a || troca !== a.passagem) return;
    // Troca se passou de um terço da tela ou se o dedo saiu rápido naquela direção
    const impulso = e.timeStamp - a.hora > 80 ? 0 : a.impulso;
    const aceitou = e.type === "pointerup" && (a.p > 0.33 ? impulso > -0.45 : impulso > 0.45);
    if (aceitou) {
      atual = a.passagem.nova;
      history.pushState(null, "", `#${atual.id}`);
      marcar(atual);
    }
    a.passagem.terminar(aceitou);
  }
  area.addEventListener("pointerup", soltar);
  area.addEventListener("pointercancel", soltar);
}

const visiveis = () => telas.filter((t) => !t.hidden);
const telaDoEndereco = () => visiveis().find((t) => `#${t.id}` === (location.hash || "#inicio"));

export function ligarTelas() {
  history.scrollRestoration = "manual"; // a posição de cada tela é guardada aqui
  telas.forEach((t) => { t.tabIndex = -1; });
  scrollTo({ top: 0, behavior: "instant" });
  marcar(atual);

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    if (!link || link.target || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const noNome = link.classList.contains("topo__nome"); // o nome da marcenaria volta ao Início
    const tela = noNome ? telas[0] : visiveis().find((t) => link.getAttribute("href") === `#${t.id}`);
    if (!tela) return;
    e.preventDefault();
    abrir(tela);
  });
  addEventListener("popstate", (e) => {
    const tela = telaDoEndereco();
    // hasUAVisualTransition: o gesto de voltar do aparelho já animou
    if (tela && tela !== atual) abrir(tela, { gravar: false, rolagem: rolagens.get(tela.id) ?? 0, animar: !e.hasUAVisualTransition });
  });
  matchMedia("(max-width: 859px)").addEventListener("change", () => marcar(atual));
  ligarDedo(document.querySelector(".telas"));
}
