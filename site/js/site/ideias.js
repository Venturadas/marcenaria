/* Tela "Ideias": escolher um ambiente, mexer nele e pedir algo parecido.
   A cena 3D fica em js/cena3d/ideias.js; aqui estão só os botões. */
import { criar, porId } from "./dom.js";
import { fimDaTroca } from "./telas.js";

/* comodo: o mesmo texto da lista do formulário de orçamento */
const IDEIAS = [
  { id: "cozinha", nome: "Cozinha com ilha", comodo: "Cozinha" },
  { id: "quarto", nome: "Guarda-roupa", comodo: "Quarto" },
  { id: "escritorio", nome: "Escritório", comodo: "Escritório" },
  { id: "banheiro", nome: "Banheiro", comodo: "Banheiro" },
];
const CORES = [
  { nome: "Areia", cor: "#e2d0b4" },
  { nome: "Verde", cor: "#6d7a5f" },
  { nome: "Azul", cor: "#4d6273" },
  { nome: "Café", cor: "#4b362b" },
  { nome: "Madeira", cor: "#8a5c3e", madeira: true },
];

const palco = porId("ideias-palco"), imagem = porId("ideias-imagem"), botaoAbrir = porId("ideias-abrir");
const foto = (ideia) => `imagens/ideia-${ideia.id}.webp`;
let ideia = IDEIAS[0], cor = CORES[0], cena = null, aberto = false;

/* Grupo de botões em que só um fica marcado */
function criarEscolha(caixa, itens, desenhar, aoEscolher) {
  const botoes = itens.map((item) => {
    const botao = criar("button", { type: "button", ...desenhar(item) });
    botao.addEventListener("click", () => { marcar(item); aoEscolher(item); });
    return botao;
  });
  const marcar = (item) => botoes.forEach((b, i) => b.setAttribute("aria-pressed", String(itens[i] === item)));
  marcar(itens[0]);
  caixa.replaceChildren(...botoes);
}

function mostrarIdeia(nova) {
  ideia = nova;
  imagem.src = foto(ideia); // aparece enquanto o 3D não chega, ou se ele não existir
  imagem.alt = `Ideia de projeto: ${ideia.nome}`;
  cena?.escolher(ideia.id);
}

/* Leva a escolha para o formulário, sem apagar o que a pessoa já escreveu */
function preencherPedido() {
  const mensagem = porId("f-mensagem"), frase = `Gostei da ideia: ${ideia.nome}, cor ${cor.nome.toLowerCase()}.`;
  const resto = mensagem.value.replace(/^Gostei da ideia: .*\n?/, "");
  mensagem.value = resto ? `${frase}\n${resto}` : frase;
  porId("f-comodo").value = ideia.comodo;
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

export function ligarIdeias() {
  criarEscolha(porId("ideias-opcoes"), IDEIAS, (item) => ({
    filhos: [criar("img", { src: foto(item), alt: "", width: 800, height: 600, loading: "lazy", decoding: "async" }), criar("span", { texto: item.nome })],
  }), mostrarIdeia);
  criarEscolha(porId("ideias-cores"), CORES, (item) => {
    const amostra = criar("span", { classe: "cores__amostra" });
    amostra.style.background = item.cor;
    return { filhos: [amostra, criar("span", { classe: "so-leitor", texto: item.nome })], title: item.nome };
  }, (nova) => { cor = nova; cena?.pintar(cor); });

  imagem.loading = "lazy";
  mostrarIdeia(ideia);
  botaoAbrir.addEventListener("click", () => cena.abrirTudo(!aberto));
  porId("ideias-pedir").addEventListener("click", preencherPedido);

  // O 3D é pesado: só começa quando a pessoa abre esta tela, e depois do deslize
  new IntersectionObserver(([e], observador) => {
    if (!e.isIntersecting) return;
    observador.disconnect();
    fimDaTroca().then(carregarCena);
  }).observe(palco);
}
