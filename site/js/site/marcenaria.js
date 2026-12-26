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

/* "Sobre nós": o texto e a foto do dono tomam o lugar do convite para personalizar. */
function contarHistoria({ sobre, fotoSobre, nome }) {
  const convite = document.getElementById("historia-convite");
  if (!convite) return; // a página de projeto não tem esta seção
  const texto = sobre?.trim(), quadro = document.getElementById("historia-foto");
  convite.hidden = Boolean(texto);
  for (const alvo of alvos("sobre")) { alvo.textContent = texto ?? ""; alvo.hidden = !texto; }
  if (fotoSobre) {
    const foto = Object.assign(new Image(), { loading: "lazy", src: fotoSobre, alt: `Equipe ou oficina: ${nome}` });
    quadro.replaceChildren(foto);
    quadro.classList.add("com-foto");
  } else quadro.hidden = Boolean(texto); // com texto e sem foto, não sobra moldura vazia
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

  contarHistoria(marca);

  ligar("whatsapp", linkWhatsapp(marca.whatsapp, "Olá! Vi o site de vocês e quero um orçamento de móvel planejado."));
  // avisoEmail é opcional: no modelo, avisa que o endereço é só de teste
  const textoEmail = marca.avisoEmail ? `${marca.email} (${marca.avisoEmail})` : marca.email;
  ligar("email", marca.email && `mailto:${marca.email}`, textoEmail);
  const instagram = usuarioDoInstagram(marca.instagram);
  ligar("instagram", instagram && `https://www.instagram.com/${encodeURIComponent(instagram)}/`, `@${instagram}`);
  return marca;
}
