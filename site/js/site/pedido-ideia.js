/* "Quero algo assim": monta o pedido sozinho, com o print do móvel na cor escolhida,
   a descrição e as medidas. A pessoa só confere e envia. */
import { criar, porId } from "./dom.js";
import { compartilhar, enderecoDoPedido, levaImagens } from "./envio.js";

const janela = porId("pedido-ideia"), retorno = porId("pedido-retorno");
let ultimoTexto = ""; // o que o site escreveu no formulário, para trocar sem apagar o resto

const pagina = (ideia, cor) => new URL(`ideia/${ideia.id}-${cor.id}.html`, document.baseURI).href;

const descrever = (ideia, cor) => [
  `*${ideia.nome}*`,
  `Cor das portas: ${cor.nome.toLowerCase()}`,
  ideia.descricao,
  `Medidas do exemplo: ${ideia.medidas}`,
  `Ver a ideia: ${pagina(ideia, cor)}`,
].join("\n");

/* Quebra um texto em linhas que cabem na largura */
function quebrar(c, texto, largura) {
  const linhas = [""];
  for (const palavra of texto.split(" ")) {
    const junto = `${linhas.at(-1)} ${palavra}`.trim();
    if (c.measureText(junto).width <= largura) linhas[linhas.length - 1] = junto;
    else linhas.push(palavra);
  }
  return linhas;
}

/* O print: a cena como está na tela e, embaixo, a ficha da ideia */
async function montarPrint(imagem, ideia, cor) {
  await document.fonts.ready;
  const L = 1200, margem = 56, entrelinha = 44;
  const [lImagem, aImagem] = [imagem.naturalWidth ?? imagem.width, imagem.naturalHeight ?? imagem.height];
  const alto = Math.round(Math.min(L * aImagem / lImagem, 1000));
  const tela = criar("canvas", { width: L, height: 10 }), c = tela.getContext("2d");
  const letra = (peso, tamanho) => { c.font = `${peso} ${tamanho}px "Archivo", system-ui, sans-serif`; };
  letra(400, 32);
  const linhas = quebrar(c, ideia.descricao, L - 2 * margem);
  tela.height = alto + 230 + (linhas.length + 1) * entrelinha; // mudar o tamanho limpa o canvas

  c.fillStyle = "#faf6ef"; c.fillRect(0, 0, L, tela.height);
  // Preenche a faixa de cima cortando a sobra, sem esticar
  const escala = Math.max(L / lImagem, alto / aImagem), [l, a] = [lImagem * escala, aImagem * escala];
  c.save(); c.beginPath(); c.rect(0, 0, L, alto); c.clip();
  c.drawImage(imagem, (L - l) / 2, (alto - a) / 2, l, a);
  c.restore();

  c.fillStyle = "#241a14"; c.textBaseline = "alphabetic";
  letra(700, 58); c.fillText(ideia.nome, margem, alto + 88);
  c.fillStyle = cor.cor; c.beginPath(); c.arc(margem + 20, alto + 142, 20, 0, 7); c.fill();
  c.fillStyle = "#241a14"; letra(600, 32); c.fillText(`Portas na cor ${cor.nome.toLowerCase()}`, margem + 56, alto + 153);
  letra(400, 32);
  linhas.forEach((linha, i) => c.fillText(linha, margem, alto + 218 + i * entrelinha));
  c.fillStyle = "#6b5a4c";
  c.fillText(`Medidas do exemplo: ${ideia.medidas}`, margem, alto + 226 + linhas.length * entrelinha);

  const dados = await new Promise((pronto) => tela.toBlob(pronto, "image/jpeg", 0.88));
  return new File([dados], `${ideia.id}-${cor.id}.jpg`, { type: "image/jpeg" });
}

async function carregar(src) {
  const imagem = new Image();
  imagem.src = src;
  await imagem.decode();
  return imagem;
}

/* foto: canvas com a cena, ou null quando o aparelho não tem 3D */
export async function abrirPedido({ marca, ideia, cor, foto }) {
  const descricao = descrever(ideia, cor);
  const mensagem = `Olá! Vi uma ideia no site e quero um orçamento de algo assim.\n\n${descricao}\n\nPodemos combinar uma visita?`;
  const explicar = (texto) => { retorno.textContent = texto; };
  explicar("");

  const enviar = porId("pedido-enviar"), endereco = enderecoDoPedido(marca, mensagem);
  enviar.hidden = !endereco;
  if (endereco) enviar.href = endereco;
  enviar.textContent = marca.whatsapp ? "Enviar no WhatsApp" : "Enviar por e-mail";

  /* Quem quer pôr medidas e fotos do lugar segue para o formulário, já preenchido */
  porId("pedido-completar").onclick = () => {
    const campo = porId("f-mensagem");
    const resto = campo.value.replace(ultimoTexto, "").trim();
    ultimoTexto = descricao;
    campo.value = resto ? `${descricao}\n\n${resto}` : descricao;
    porId("f-comodo").value = ideia.comodo;
    janela.close();
  };

  const previa = porId("pedido-print"), comPrint = porId("pedido-com-print");
  previa.removeAttribute("src");
  previa.alt = `${ideia.nome}, portas na cor ${cor.nome.toLowerCase()}`;
  comPrint.hidden = true;
  janela.showModal();

  let print;
  try {
    print = await montarPrint(foto ?? await carregar(`ideia/${ideia.id}-${cor.id}.jpg`), ideia, cor);
  } catch {
    return; // sem o print, o pedido em texto continua funcionando
  }
  const src = URL.createObjectURL(print);
  previa.src = src;
  janela.addEventListener("close", () => URL.revokeObjectURL(src), { once: true });

  const compartilha = levaImagens([print]);
  comPrint.hidden = false;
  comPrint.textContent = compartilha ? "Enviar com o print" : "Baixar o print";
  comPrint.onclick = () => {
    if (compartilha) compartilhar(mensagem, [print], explicar);
    else criar("a", { href: src, download: print.name }).click();
  };
}

porId("pedido-fechar").addEventListener("click", () => janela.close());
janela.addEventListener("click", (e) => { if (e.target === janela) janela.close(); }); // toque fora fecha
