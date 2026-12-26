# Contrato do projeto

Site INSTITUCIONAL completo e tecnológico que um marceneiro compra para mostrar os próprios projetos.
SEM banco de dados, SEM login, SEM painel. O conteúdo mora em arquivos JSON que o dono edita.
Marca de exemplo: "Sua Marcenaria" (troque em site/conteudo/marcenaria.json).

Site 100% ESTÁTICO: HTML/CSS/JS puros (módulos ES, sem build), sem back-end. three.js local em
`/vendor/three/three.module.js`. Nada carregado de CDN. A raiz do site é a pasta `site/`.
Conteúdo: site/conteudo/projetos.json (lista) e site/conteudo/marcenaria.json, lidos com fetch.
Use caminhos RELATIVOS em tudo, para funcionar também em subpasta (ex.: GitHub Pages).

## Coordenadas das peças
Milímetros. Origem no canto INFERIOR ESQUERDO da FRENTE do móvel.
x → direita, y → cima, z → para o fundo (parede). z=0 é o plano da frente.
`x,y,z` é o canto inferior-esquerdo-frontal da peça.

## Foto → 3D
A foto é o ponto de partida; o 3D é um PROTÓTIPO RECRIADO do móvel (ferragens, puxadores, interior,
pedra, cuba, forno), alinhado à foto pela câmera calibrada e que assume o lugar dela na transição.
`cantos` = os 4 cantos do retângulo da frente (largura × altura, em z=0) marcados na foto,
normalizados 0..1 (origem no topo-esquerdo da imagem), na ordem: sup-esq, sup-dir, inf-dir, inf-esq.
Um canto pode cair FORA da foto (valores de -2 a 3), quando o móvel está cortado no enquadramento.
Com cantos + medidas reais, calcula-se a câmera que tirou a foto. A foto é projetada nas peças.

## JSON de Projeto
{
  "id": 1, "slug": "cozinha-x", "titulo": "...", "comodo": "COZINHA", "descricao": "...",
  "cidade": "...", "ano": 2026, "publicado": true, "destaque": true,
  "foto": { "url": "/imagens/x.webp", "cartao": "/imagens/x-cartao.webp" (opcional, menor), "largura": 1600, "altura": 1067, "credito": "... ou null" },
  "previa": "imagens/x-3d.webp" (opcional: folha 3D mostrada no cartão do projeto),
  "medidas": { "largura": 3000, "altura": 2400, "profundidade": 600 },
  "cantos": [ {"x":0.1,"y":0.1}, {"x":0.9,"y":0.1}, {"x":0.9,"y":0.9}, {"x":0.1,"y":0.9} ],
  "pecas": [ { "id": 1, "nome": "Porta do aéreo", "tipo": "PORTA", "material": "MDF 18 mm, freijó",
    "cor": "#a9794f", "x":0, "y":1500, "z":0, "largura":600, "altura":700, "profundidade":18 } ]
}
comodo: COZINHA | SALA | QUARTO | BANHEIRO | ESCRITORIO | LAVANDERIA | AREA_GOURMET
tipo: CAIXA | PORTA | GAVETA | TAMPO | PRATELEIRA | PAINEL | ELETRO | OUTRO
Cada peça tem também "saida": FRENTE | ESQUERDA | DIREITA | CIMA | BAIXO | FUNDO = para onde ela desliza
ao separar (padrão FRENTE). Numa cozinha em L, a perna lateral tem z NEGATIVO e saida ESQUERDA.
x, y e z podem ser negativos ou passar de `medidas` (medidas = retângulo de referência da frente).
ELETRO (geladeira, forno) existe para tapar e compor; não entra na lista de corte nem na contagem de peças.
Opcionais da peça: "prateleiras" (inteiro, para CAIXA) e "detalhe": FORNO | GELADEIRA | MICROONDAS | CUBA | NICHO.
"medidasEstimadas": boolean no projeto → a página avisa "Medidas aproximadas, tiradas da foto".
Peças cobrem no máximo 60 itens por projeto. `cor` pinta as faces que a foto não enxerga.

## Cozinha em L
Projeto pode ter "dobra": {"x","z"} e peças com "perna": true. Essas peças giram 90° em torno do eixo
vertical da dobra (e deslizam para o lado, sem cobrir o resto) para aparecerem de frente na folha.

## Motor 3D — js/cena3d/cena.js
export function criarCena(canvas, projeto, opcoes = {}) → Promise<Cena>
 opcoes: { aoSelecionar(peca|null), aoMudarRotulos }
 Cena: definirProgresso(p) — roteiro "da foto para a folha de projeto":
   0.00 foto real, em tela cheia no palco
   0.20 a foto vira uma impressão em 3D (plano com borda) e o móvel começa a SAIR dela, em relevo
   0.40 o móvel já solto gira até ficar DE FRENTE; a perna do L abre na `dobra` e também fica de frente
   0.60 uma folha de projeto técnica surge atrás dele; as linhas são traçadas e as cotas aparecem
   0.80 vista de frente completa sobre a folha: tudo visível, cotas gerais, legenda com nome e escala
   1.00 as peças se destacam da folha em direção a quem olha, ainda de frente, mostrando o interior
       selecionar(pecaId|null), redimensionar(), destruir()
       permitirGiro(bool)   // arrastar para girar, sem bloquear rolagem vertical no toque
Sem WebGL a Promise rejeita e a página mostra a foto normal + tabela de peças.
Outro módulo puro: js/cena3d/calibracao.js export calcularCamera({cantos, medidas, foto}) (sem DOM).

## Abertura — js/cena3d/sala.js
Móvel de sala modelado por código, sem foto. Abre e fecha sozinho; para fora da tela e com
"reduzir movimento". Sem WebGL aparece imagens/sala.webp.

## Vistas — js/site/vistas.js
A foto fica parada até o clique em "Visualizar projeto", que anima até 1.00. Depois, os botões
Foto (0), Medidas (0.80) e Peças (1.00) trocam a vista. A rolagem da página não mexe no 3D.

## Divisão de arquivos (cada agente só edita os seus)
- Motor 3D: sitejs/cena3d/**
- Vitrine: site/index.html, site/projeto.html, site/css/site.css, site/js/site/**
- Coordenação: docs/, css/base.css, site/imagens/, README, git (ninguém mais faz commit)

## Design
Tokens em css/base.css (ler antes). Paleta 60-30-10: beges, marrons e caramelo (--caramelo só para ação, medidas e foco). O palco 3D é o único
momento ousado; o resto fica quieto. Proibido: rótulo em CAIXA ALTA acima de títulos, uma palavra
do título em outra cor, seta "→" em botões, grade de cartões idênticos com sombra, "A · B · C",
fade-up em toda seção, creme+terracota, fonte mono. Sem depoimentos, números ou prêmios inventados.
Textos em português do Brasil, frases simples. Funciona de 360px a 1920px; respeitar reduced-motion.

## Código
Legível, sem abstração sobrando. Comentários em português explicando O QUE e POR QUÊ em cada bloco
importante (o dono estuda pelo código). Texto vindo da API entra no DOM por textContent, nunca innerHTML.
