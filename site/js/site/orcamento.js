/* Pedido de orçamento: junta o que foi preenchido num texto e manda por envio.js. */
import { criar, porId } from "./dom.js";
import { compartilhar, criarLinkDoPedido, levaImagens } from "./envio.js";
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
    const temZap = Boolean(marca.whatsapp);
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

  function enviarComFotos(mensagem, fotos) {
    const link = criarLinkDoPedido(marca, mensagem, "Abrir a conversa só com a mensagem");
    const explicar = (texto) => retorno.replaceChildren(criar("p", { texto }), link);
    if (levaImagens(fotos)) compartilhar(mensagem, fotos, explicar);
    else explicar("Este navegador não envia fotos direto. Abra a conversa e anexe as fotos nela."); // computador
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
    const link = criarLinkDoPedido(marca, mensagem, "Abrir a mensagem");
    retorno.replaceChildren(criar("p", { texto: "Mensagem pronta. Se nada abriu, use o botão." }), link);
    link.click();
  });
}
