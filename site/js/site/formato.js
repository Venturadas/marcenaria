/* Transforma os dados do projeto em texto para gente ler. Só funções puras:
   nada aqui mexe na página. */

export const COMODOS = {
  COZINHA: "Cozinha",
  SALA: "Sala",
  QUARTO: "Quarto",
  BANHEIRO: "Banheiro",
  ESCRITORIO: "Escritório",
  LAVANDERIA: "Lavanderia",
  AREA_GOURMET: "Área gourmet",
};

/* O cliente pensa em metros; a lista de corte é que fala em milímetros. */
export function metros(mm) {
  return `${(mm / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
}

/* Milímetros como o 3D mostra: 1109 vira "1.109" */
export const inteiro = (mm) => Math.round(mm).toLocaleString("pt-BR");

export const medidaDaPeca = (p) =>
  `${inteiro(p.largura)} × ${inteiro(p.altura)} × ${inteiro(p.profundidade)}`;

/* Geladeira e forno entram no 3D para compor a cena, mas não saem da oficina. */
export const pecasDeCorte = (projeto) => (projeto.pecas ?? []).filter((p) => p.tipo !== "ELETRO");

/* \u00a0 é o espaço que não quebra: o número nunca fica sozinho no fim da linha */
export const contarPecas = (n) => (n === 1 ? "1\u00a0peça" : `${n}\u00a0peças`);

export const enderecoDoProjeto = (projeto) => `projeto.html?slug=${encodeURIComponent(projeto.slug)}`;

/* "Cozinha em Campinas, 2026", pulando o que estiver vazio */
export function lugarEAno({ comodo, cidade, ano }) {
  const lugar = [COMODOS[comodo], cidade && `em ${cidade}`].filter(Boolean).join(" ");
  return [lugar, ano].filter(Boolean).join(", ");
}

/* Link do WhatsApp com a mensagem pronta. Número sem código do país ganha o 55. */
export function linkWhatsapp(numero, mensagem) {
  let digitos = String(numero ?? "").replace(/\D/g, "");
  if (!digitos) return null;
  if (digitos.length <= 11) digitos = `55${digitos}`;
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensagem)}`;
}

export function linkEmail(email, assunto, mensagem) {
  if (!email) return null;
  return `mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(mensagem)}`;
}
