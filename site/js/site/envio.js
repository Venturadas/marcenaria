/* Como um pedido sai do site. Não existe servidor: ele vai pelo WhatsApp (ou e-mail).
   O link do WhatsApp abre a conversa certa, mas só leva texto. Imagens vão pelo
   "compartilhar" do aparelho, onde é a pessoa que escolhe a conversa. */
import { criar } from "./dom.js";
import { linkEmail, linkWhatsapp } from "./formato.js";

/* Endereço da conversa com a mensagem pronta; null se não há contato cadastrado */
export const enderecoDoPedido = (marca, mensagem) =>
  linkWhatsapp(marca.whatsapp, mensagem) ?? linkEmail(marca.email, "Pedido de orçamento", mensagem);

/* Botão que leva a esse endereço */
export function criarLinkDoPedido(marca, mensagem, texto) {
  const link = criar("a", { classe: "botao botao--contorno", href: enderecoDoPedido(marca, mensagem), texto });
  if (marca.whatsapp) Object.assign(link, { target: "_blank", rel: "noopener" });
  return link;
}

export const levaImagens = (files) => Boolean(navigator.canShare?.({ files }));

/* explicar(texto): mostra à pessoa o que fazer */
export async function compartilhar(mensagem, files, explicar) {
  // Alguns aparelhos mandam as imagens e perdem o texto: copiada, a mensagem é só colar
  navigator.clipboard?.writeText(mensagem).catch(() => {});
  explicar("Escolha o WhatsApp e a conversa da marcenaria. Se o texto não for junto, é só colar: ele já foi copiado.");
  try {
    await navigator.share({ files, text: mensagem });
  } catch (motivo) {
    if (motivo.name !== "AbortError") explicar("O aparelho não abriu o compartilhamento. Abra a conversa e anexe a imagem nela.");
  }
}
