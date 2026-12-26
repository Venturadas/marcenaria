/* Conversa com o servidor. As páginas nunca chamam fetch direto: assim o
   tratamento de erro e de demora fica num lugar só. */

const LIMITE_MS = 12000;

async function buscar(caminho) {
  // Sem limite, uma conexão ruim deixaria a página "carregando" para sempre
  const resposta = await fetch(caminho, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(LIMITE_MS),
  });
  if (!resposta.ok) {
    const erro = new Error(`O servidor respondeu ${resposta.status}`);
    erro.status = resposta.status; // a página do projeto trata o 404 de outro jeito
    throw erro;
  }
  return resposta.json();
}

export const buscarProjetos = () => buscar("/api/projetos");
export const buscarProjeto = (slug) => buscar(`/api/projetos/${encodeURIComponent(slug)}`);
export const buscarMarcenaria = () => buscar("/api/marcenaria");
