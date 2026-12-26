/* Preenche nome, cidade e contatos nas duas páginas. No HTML, cada lugar é
   marcado com data-marca="campo". Campo vazio em marcenaria.json = item escondido. */
import { buscarMarcenaria } from "./api.js";
import { linkWhatsapp } from "./formato.js";

const alvos = (campo) => document.querySelectorAll(`[data-marca="${campo}"]`);

function ligar(campo, endereco, texto) {
  for (const link of alvos(campo)) {
    link.hidden = !endereco;
    if (endereco) link.href = endereco;
    if (texto) link.textContent = texto;
  }
}

/* O dono pode ter digitado "@veio", "veio" ou o endereço inteiro. */
function usuarioDoInstagram(valor) {
  return (valor ?? "").trim().replace(/^.*instagram\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
}

export async function preencherMarcenaria() {
  let marca;
  try {
    marca = await buscarMarcenaria();
  } catch {
    return {}; // sem estes dados o site continua útil: os contatos só não aparecem
  }

  if (marca.nome) {
    for (const alvo of alvos("nome")) alvo.textContent = marca.nome;
    document.title = `${document.title} | ${marca.nome}`;
  }
  for (const alvo of alvos("cidade")) alvo.textContent = marca.cidade ? ` em ${marca.cidade}` : "";

  const sobre = marca.sobre?.trim();
  for (const alvo of alvos("sobre")) alvo.textContent = sobre ?? "";
  for (const bloco of document.querySelectorAll('[data-bloco="sobre"]')) bloco.hidden = !sobre;

  ligar("whatsapp", linkWhatsapp(marca.whatsapp, "Olá! Vi o site de vocês e quero um orçamento de móvel planejado."));
  // avisoEmail é opcional: no modelo, avisa que o endereço é só de teste
  const textoEmail = marca.avisoEmail ? `${marca.email} (${marca.avisoEmail})` : marca.email;
  ligar("email", marca.email && `mailto:${marca.email}`, textoEmail);
  const instagram = usuarioDoInstagram(marca.instagram);
  ligar("instagram", instagram && `https://www.instagram.com/${encodeURIComponent(instagram)}/`, `@${instagram}`);
  return marca;
}
