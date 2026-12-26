/* Cria site/ideia/: uma página e uma imagem para cada ideia em cada cor.

   POR QUE: o pedido leva um link, e o WhatsApp mostra a imagem que a página desse link
   indica (og:image). Como o site não tem servidor, cada combinação tem a sua página.
   O endereço da imagem precisa ser completo: mudou de domínio, rode de novo.

   COMO: na pasta do projeto, com o Playwright instalado e o site rodando na porta 8080:
     node ferramentas/gerar-ideias.mjs https://seu-dominio.com.br */
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { CORES, IDEIAS } from "../site/js/site/catalogo-ideias.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const dominio = process.argv[2]?.replace(/\/$/, "");
if (!dominio) throw new Error("Informe o domínio, como https://seu-dominio.com.br");
const local = process.env.SITE_LOCAL ?? "http://localhost:8080";
const pasta = new URL("../site/ideia/", import.meta.url);

const pagina = (ideia, cor) => `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${ideia.nome}, cor ${cor.nome.toLowerCase()}</title>
  <meta name="robots" content="noindex">
  <meta property="og:title" content="${ideia.nome}, cor ${cor.nome.toLowerCase()}">
  <meta property="og:description" content="${ideia.descricao}">
  <meta property="og:image" content="${dominio}/ideia/${ideia.id}-${cor.id}.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <!-- Quem abre vai direto para a ideia em 3D, na mesma cor -->
  <script>location.replace("../index.html?ideia=${ideia.id}&cor=${cor.id}#ideias");</script>
</head>
<body><a href="../index.html?ideia=${ideia.id}&amp;cor=${cor.id}#ideias">Ver ${ideia.nome}</a></body>
</html>
`;

await mkdir(pasta, { recursive: true });
const navegador = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader"] });
// Com "menos movimento" a cena fica parada: todas as imagens saem do mesmo ângulo
const aba = await navegador.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
await aba.goto(`${local}/#ideias`);
await aba.waitForSelector(".ideias__palco.pronto");
await aba.addStyleTag({ content: ".ideias__palco { position: fixed !important; inset: 0; z-index: 99; max-height: none !important; } .ideias__dica { display: none; }" });
await aba.waitForTimeout(800);

for (const [i, ideia] of IDEIAS.entries()) {
  await aba.locator("#ideias-opcoes button").nth(i).dispatchEvent("click");
  for (const [j, cor] of CORES.entries()) {
    await aba.locator("#ideias-cores button").nth(j).dispatchEvent("click");
    await aba.waitForTimeout(700);
    const nome = `${ideia.id}-${cor.id}`;
    await aba.screenshot({ path: new URL(`${nome}.jpg`, pasta).pathname, type: "jpeg", quality: 82 });
    await writeFile(new URL(`${nome}.html`, pasta), pagina(ideia, cor));
  }
}
await navegador.close();
