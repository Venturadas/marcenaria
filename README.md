# Marcenaria

Site institucional para marceneiros: a foto real do móvel vira um protótipo 3D e se separa em peças, com medidas.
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
