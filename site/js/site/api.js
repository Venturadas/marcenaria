/* Lê o conteúdo do site, que mora em dois arquivos que o dono edita:
     conteudo/projetos.json    lista de projetos
     conteudo/marcenaria.json  nome, contatos e texto da oficina
   Os endereços não começam com "/" para o site funcionar também dentro de uma
   subpasta, como no GitHub Pages. */

const semBarra = (endereco) => endereco.replace(/^\/+/, "");
const LIMITE_MS = 12000;

async function lerArquivo(caminho) {
  // Sem limite, uma conexão ruim deixaria a página "carregando" para sempre.
  // no-cache: confere se o arquivo mudou, para a edição do dono aparecer na hora.
  const resposta = await fetch(caminho, { cache: "no-cache", signal: AbortSignal.timeout(LIMITE_MS) });
  if (!resposta.ok) throw new Error(`${caminho}: o servidor respondeu ${resposta.status}`);
  const texto = await resposta.text();
  try {
    return JSON.parse(texto);
  } catch (erro) {
    // O visitante vê só "não carregou"; aqui fica a pista para quem editou o arquivo
    console.error(`${caminho} tem um erro de digitação (vírgula ou aspas sobrando ou faltando):`, erro.message);
    throw erro;
  }
}

/* Só os publicados, com os destaques na frente. O resto mantém a ordem do arquivo. */
export async function buscarProjetos() {
  const todos = await lerArquivo("conteudo/projetos.json");
  return todos
    .filter((p) => p.publicado === true)
    .sort((a, b) => Number(b.destaque === true) - Number(a.destaque === true))
    // "/imagens/nome-da-foto" vira "imagens/x.jpg", pelo mesmo motivo da subpasta
    .map((p) => ({ ...p, foto: { ...p.foto, url: semBarra(p.foto.url), cartao: p.foto.cartao && semBarra(p.foto.cartao) } }));
}

export const buscarMarcenaria = () => lerArquivo("conteudo/marcenaria.json");
