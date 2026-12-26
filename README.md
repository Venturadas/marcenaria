# Marcenaria

Site institucional para marceneiros: a foto real do móvel vira um protótipo 3D e se separa em peças, com medidas.

O site é um meio de contato. O 3D só apresenta os móveis já feitos: a visita, a medição e o preço são com o marceneiro.
É HTML, CSS e JavaScript puros, sem banco de dados e sem servidor próprio.

## Como rodar

    cd site
    python3 -m http.server 8080

Abra http://localhost:8080. Abrir o arquivo com dois cliques não funciona: o navegador bloqueia os módulos e os JSON.
Para publicar, envie a pasta `site/` para qualquer hospedagem de site estático.

## Onde mexer

| O que | Arquivo |
|---|---|
| Nome, WhatsApp, e-mail e texto da oficina | `site/conteudo/marcenaria.json` |
| Projetos, medidas e peças | `site/conteudo/projetos.json` |
| Fotos | `site/imagens/` |
| Cores e fonte | `site/css/base.css` |

O significado de cada campo dos projetos está em `docs/CONTRATO.md`.
As medidas da cozinha de exemplo são aproximadas, calculadas a partir das fotos.

## Telas que deslizam

Cada item do menu é uma tela; só uma é desenhada por vez, e a troca é de lado: pelo menu ou, no celular,
arrastando o dedo (`site/js/site/telas.js`). Para criar outra tela, ponha a classe `tela` e um `id` na seção
e um link para esse `id` no menu.

Fotos de projeto em `site/imagens/`: use `.webp` com cerca de 1500 px de largura em `url` e uma cópia
de 900 px em `cartao`. Foto pesada é o que mais atrasa o site.

## Ideias em 3D

A tela "Ideias" mostra ambientes de exemplo, não projetos entregues. As ideias e as cores ficam em
`site/js/site/catalogo-ideias.js`, os móveis em `site/js/cena3d/moveis-ideias.js` e a cena em `site/js/cena3d/ideias.js`.
Ideia nova: crie a função do móvel, registre em `AMBIENTES`, inclua em `IDEIAS` (`catalogo-ideias.js`) e salve a
imagem `site/imagens/ideia-<id>.webp` (800 x 600), que aparece enquanto o 3D carrega.

"Quero algo assim" monta o pedido com o print, a descrição e um link para a mesma ideia na mesma cor. A imagem que o
WhatsApp mostra nesse link vem de `site/ideia/`. **Mudou o domínio, as cores ou os móveis? Gere de novo:**
`node ferramentas/gerar-ideias.mjs https://seu-dominio.com.br` (com o site rodando na porta 8080 e o Playwright instalado).

## Sobre nós

Escreva a história em `sobre` e o caminho da foto em `fotoSobre`, em `site/conteudo/marcenaria.json`
(`\n\n` separa parágrafos). Vazios, a tela mostra o convite para personalizar.

## Orçamento com fotos

O site não tem servidor: as fotos vão pelo "compartilhar" do celular, junto com a mensagem, e o visitante escolhe
o WhatsApp e a conversa. Sem fotos, o botão abre direto a conversa da marcenaria com o texto pronto.
Enquanto `whatsapp` estiver vazio em `marcenaria.json`, aparece "Adicione o WhatsApp", que vale só no aparelho de quem digitou.

A imagem de espera da abertura (`imagens/sala.webp` e `sala-celular.webp`) é a primeira cena de `js/cena3d/sala.js`:
se mudar o móvel, troque também as imagens.
