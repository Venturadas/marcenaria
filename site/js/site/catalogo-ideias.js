/* Ideias e cores da tela "Ideias". Só dados: a página usa para montar os botões e o
   pedido, e ferramentas/gerar-ideias.mjs usa para criar as imagens de cada combinação. */

/* comodo: o mesmo texto da lista do formulário de orçamento. medidas: as do modelo 3D. */
export const IDEIAS = [
  { id: "cozinha", nome: "Cozinha com ilha", comodo: "Cozinha", medidas: "3,70 m de largura x 2,50 m de altura",
    descricao: "Torre com forno e micro-ondas, armários aéreos com luz embaixo, nicho de madeira e ilha com gavetões e lugar para duas banquetas." },
  { id: "quarto", nome: "Guarda-roupa", comodo: "Quarto", medidas: "3,00 m de largura x 2,50 m de altura",
    descricao: "Quatro portas, cabideiro, prateleiras para roupa dobrada e módulo central aberto em madeira, com luz e três gavetas." },
  { id: "escritorio", nome: "Escritório", comodo: "Escritório", medidas: "2,60 m de largura x 2,45 m de altura",
    descricao: "Mesa de madeira com três gavetas, painel ripado, prateleira com luz e armário aéreo com duas portas." },
  { id: "banheiro", nome: "Banheiro", comodo: "Banheiro", medidas: "2,20 m de largura x 2,40 m de altura",
    descricao: "Gabinete suspenso com gavetas e portas, painel ripado, espelho redondo com luz e torre com nichos." },
];

export const CORES = [
  { id: "areia", nome: "Areia", cor: "#e2d0b4" },
  { id: "verde", nome: "Verde", cor: "#6d7a5f" },
  { id: "azul", nome: "Azul", cor: "#4d6273" },
  { id: "cafe", nome: "Café", cor: "#4b362b" },
  { id: "madeira", nome: "Madeira", cor: "#8a5c3e", madeira: true },
];
