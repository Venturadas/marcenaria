/* Tela "Ideias": escolher um ambiente, mexer nele e pedir algo parecido.
   A cena 3D fica em js/cena3d/ideias.js; aqui estão só os botões. */
import { CORES, IDEIAS } from "./catalogo-ideias.js";
import { criar, porId } from "./dom.js";
import { abrirPedido } from "./pedido-ideia.js";
import { fimDaTroca } from "./telas.js";

const palco = porId("ideias-palco"), imagem = porId("ideias-imagem"), botaoAbrir = porId("ideias-abrir");
const foto = (ideia) => `imagens/ideia-${ideia.id}.webp`;

// O link de um pedido traz a escolha no endereço (?ideia=quarto&cor=verde): abre igual
const endereco = new URLSearchParams(location.search);
const doEndereco = (lista, nome) => lista.find((item) => item.id === endereco.get(nome)) ?? lista[0];
let ideia = doEndereco(IDEIAS, "ideia"), cor = doEndereco(CORES, "cor"), cena = null, aberto = false;

/* Grupo de botões em que só um fica marcado */
function criarEscolha(caixa, itens, marcado, desenhar, aoEscolher) {
  const botoes = itens.map((item) => {
    const botao = criar("button", { type: "button", ...desenhar(item) });
    botao.addEventListener("click", () => { marcar(item); aoEscolher(item); });
    return botao;
  });
  const marcar = (item) => botoes.forEach((b, i) => b.setAttribute("aria-pressed", String(itens[i] === item)));
  marcar(marcado);
  caixa.replaceChildren(...botoes);
}

function mostrarIdeia(nova) {
  ideia = nova;
  imagem.src = foto(ideia); // aparece enquanto o 3D não chega, ou se ele não existir
  imagem.alt = `Ideia de projeto: ${ideia.nome}`;
  cena?.escolher(ideia.id);
}

async function carregarCena() {
  try {
    const { criarIdeias } = await import("../cena3d/ideias.js");
    cena = await criarIdeias(porId("ideias-tela"), {
      inicial: ideia.id, cor,
      aoMudar: (tudo) => { aberto = tudo; botaoAbrir.textContent = tudo ? "Fechar tudo" : "Abrir tudo"; },
    });
  } catch {
    return; // sem 3D, ficam as imagens e o pedido, que funcionam do mesmo jeito
  }
  cena.escolher(ideia.id); // pode ter mudado enquanto carregava
  palco.classList.add("pronto");
  porId("ideias-ajustes").hidden = porId("ideias-dica").hidden = false;
  palco.addEventListener("pointerdown", () => { porId("ideias-dica").hidden = true; }, { once: true });
}

/** marcaPronta: promessa com os contatos da marcenaria */
export function ligarIdeias(marcaPronta) {
  criarEscolha(porId("ideias-opcoes"), IDEIAS, ideia, (item) => ({
    filhos: [criar("img", { src: foto(item), alt: "", width: 800, height: 600, loading: "lazy", decoding: "async" }), criar("span", { texto: item.nome })],
  }), mostrarIdeia);
  criarEscolha(porId("ideias-cores"), CORES, cor, (item) => {
    const amostra = criar("span", { classe: "cores__amostra" });
    amostra.style.background = item.cor;
    return { filhos: [amostra, criar("span", { classe: "so-leitor", texto: item.nome })], title: item.nome };
  }, (nova) => { cor = nova; cena?.pintar(cor); });

  imagem.loading = "lazy";
  mostrarIdeia(ideia);
  botaoAbrir.addEventListener("click", () => cena.abrirTudo(!aberto));
  porId("ideias-pedir").addEventListener("click", async () => {
    abrirPedido({ marca: await marcaPronta, ideia, cor, foto: cena?.fotografar() ?? null });
  });

  // O 3D é pesado: só começa quando a pessoa abre esta tela, e depois do deslize
  new IntersectionObserver(([e], observador) => {
    if (!e.isIntersecting) return;
    observador.disconnect();
    fimDaTroca().then(carregarCena);
  }).observe(palco);
}
