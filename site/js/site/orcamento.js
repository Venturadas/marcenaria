/* Pedido de orçamento. Não existe servidor recebendo este formulário: ele só
   monta um texto e abre o WhatsApp (ou o e-mail) da marcenaria com ele pronto. */
import { criar, porId } from "./dom.js";
import { linkEmail, linkWhatsapp } from "./formato.js";

function montarMensagem(dados) {
  const campo = (nome) => String(dados.get(nome) ?? "").trim();
  const medidas = [["largura", "de largura"], ["altura", "de altura"], ["profundidade", "de profundidade"]]
    .filter(([nome]) => campo(nome))
    .map(([nome, rotulo]) => `${campo(nome).replace(/\s*m$/i, "")} m ${rotulo}`);

  return [
    `Olá! Meu nome é ${campo("nome")} e quero um orçamento.`,
    `Cômodo: ${campo("comodo")}`,
    medidas.length && `Medidas aproximadas: ${medidas.join(", ")}`,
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
  const temZap = Boolean(linkWhatsapp(marca.whatsapp, ""));

  if (!temZap && !marca.email) {
    enviar.disabled = true;
    retorno.textContent =
      "O contato desta marcenaria ainda não foi configurado. Preencha “whatsapp” ou “email” no arquivo conteudo/marcenaria.json para receber pedidos por aqui.";
    return;
  }
  enviar.textContent = temZap ? "Continuar no WhatsApp" : "Continuar no e-mail";

  const obrigatorios = [...formulario.querySelectorAll("[required]")];
  for (const campo of obrigatorios) {
    // Só corrige ao digitar se o erro já apareceu: não reclama antes da hora
    campo.addEventListener("input", () => campo.hasAttribute("aria-invalid") && conferir(campo));
  }

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    retorno.replaceChildren();
    const faltando = obrigatorios.filter((campo) => !conferir(campo));
    if (faltando.length) {
      faltando[0].focus();
      return;
    }

    const mensagem = montarMensagem(new FormData(formulario));
    const destino = temZap
      ? linkWhatsapp(marca.whatsapp, mensagem)
      : linkEmail(marca.email, "Pedido de orçamento", mensagem);

    // O link fica na tela porque alguns navegadores bloqueiam a janela nova
    const link = criar("a", { href: destino, texto: temZap ? "Abrir a conversa" : "Abrir o e-mail" });
    if (temZap) Object.assign(link, { target: "_blank", rel: "noopener" });
    retorno.append("Sua mensagem está pronta. Falta só enviar por lá. Se nada abriu, use este link: ", link, ".");
    link.click();
  });
}
