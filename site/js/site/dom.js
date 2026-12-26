/* Atalhos para criar elementos. O texto entra sempre por textContent: o que vem
   dos arquivos de conteúdo nunca é interpretado como HTML. */
export function criar(tag, { classe, texto, filhos = [], ...propriedades } = {}) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto != null) elemento.textContent = texto;
  Object.assign(elemento, propriedades);
  elemento.append(...filhos);
  return elemento;
}

/* SVG precisa ser criado com o "espaço de nomes" dele, senão o navegador ignora. */
export function criarSvg(tag, atributos = {}, filhos = []) {
  const elemento = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [nome, valor] of Object.entries(atributos)) elemento.setAttribute(nome, valor);
  elemento.append(...filhos);
  return elemento;
}

export const porId = (id) => document.getElementById(id);
