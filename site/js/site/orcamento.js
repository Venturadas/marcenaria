/* Pedido de orçamento. Não existe servidor recebendo este formulário: ele monta um
   texto e abre o WhatsApp (ou o e-mail) da marcenaria com ele pronto.

   Com fotos, o caminho é outro. O link do WhatsApp só aceita texto; quem consegue
   levar arquivos é o "compartilhar" do celular, com as fotos e a mensagem juntas.
   Ali é a pessoa que escolhe o WhatsApp e a conversa. */
import { criar, porId } from "./dom.js";
import { linkEmail, linkWhatsapp } from "./formato.js";
import { ligarFotos } from "./fotos.js";
import { ligarMedidas } from "./medidas.js";

function montarMensagem(dados, medidas) {
  const campo = (nome) => String(dados.get(nome) ?? "").trim();
  return [
    `Olá! Meu nome é ${campo("nome")} e quero um orçamento.`,
    `Cômodo: ${campo("comodo")}`,
    medidas.length && ["Medidas aproximadas:", ...medidas.map((m) => `- ${m}`)].join("\n"),
    campo("mensagem"),
  ].filter(Boolean).join("\n");
}

/* Mostra o erro embaixo do campo e avisa o leitor de tela com aria-invalid. */
function conferir(campo) {
  const vazio = !campo.value.trim();
  campo.setAttribute("aria-invalid", String(vazio));
  porId(campo.getAttribute("aria-describedby")).hidden = !vazio;
  return !vazio;
}

export function ligarOrcamento(marca) {
  const formulario = porId("formulario");
  const retorno = porId("retorno");
  const enviar = porId("enviar");
  const lerMedidas = ligarMedidas();
  const lerFotos = ligarFotos();

  /* O destino pode mudar com a página aberta, quando alguém adiciona o número */
  function atualizarDestino() {
    const temZap = Boolean(linkWhatsapp(marca.whatsapp, ""));
    enviar.disabled = !temZap && !marca.email;
    enviar.textContent = temZap ? "Enviar no WhatsApp" : "Enviar por e-mail";
    retorno.replaceChildren(...(enviar.disabled ? ["Falta o contato: preencha “whatsapp” ou “email” em conteudo/marcenaria.json."] : []));
  }
  document.addEventListener("whatsapp-mudou", atualizarDestino);
  atualizarDestino();

  const obrigatorios = [...formulario.querySelectorAll("[required]")];
  for (const campo of obrigatorios) {
    // Só corrige ao digitar se o erro já apareceu: não reclama antes da hora
    campo.addEventListener("input", () => campo.hasAttribute("aria-invalid") && conferir(campo));
  }

  /* Link para a conversa com a mensagem pronta */
  function criarLink(mensagem, texto) {
    const zap = linkWhatsapp(marca.whatsapp, mensagem);
    const link = criar("a", { classe: "botao botao--contorno", href: zap ?? linkEmail(marca.email, "Pedido de orçamento", mensagem), texto });
    if (zap) Object.assign(link, { target: "_blank", rel: "noopener" });
    return link;
  }

  async function enviarComFotos(mensagem, fotos) {
    const pacote = { files: fotos, text: mensagem };
    const link = criarLink(mensagem, "Abrir a conversa só com a mensagem");
    const explicar = (texto) => retorno.replaceChildren(criar("p", { texto }), link);

    if (!navigator.canShare?.(pacote)) {
      // Computador: abre a conversa, e as fotos entram por lá
      explicar("Este navegador não envia fotos direto. Abra a conversa e anexe as fotos nela.");
      return;
    }
    // Alguns aparelhos mandam as fotos e perdem o texto: copiada, a mensagem é só colar
    navigator.clipboard?.writeText(mensagem).catch(() => {});
    explicar("Escolha o WhatsApp e a conversa da marcenaria. Se o texto não for junto, é só colar: ele já foi copiado.");
    try {
      await navigator.share(pacote);
    } catch (motivo) {
      if (motivo.name !== "AbortError") explicar("O aparelho não abriu o compartilhamento. Abra a conversa e anexe as fotos nela.");
    }
  }

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    retorno.replaceChildren();
    const faltando = obrigatorios.filter((campo) => !conferir(campo));
    if (faltando.length) {
      faltando[0].focus();
      return;
    }

    const mensagem = montarMensagem(new FormData(formulario), lerMedidas());
    const fotos = lerFotos();
    if (fotos.length) {
      enviarComFotos(mensagem, fotos);
      return;
    }
    // O link fica na tela porque alguns navegadores bloqueiam a janela nova
    const link = criarLink(mensagem, "Abrir a mensagem");
    retorno.replaceChildren(criar("p", { texto: "Mensagem pronta. Se nada abriu, use o botão." }), link);
    link.click();
  });
}
