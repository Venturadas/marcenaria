/* Prancha técnica: elevação, planta, plano de corte e encaixe, desenhados em SVG
   com os números do projeto. Trocou o projeto em projetos.json, o desenho muda. */
import { criar, criarSvg, porId } from "./dom.js";
import { contarPecas, inteiro, pecasDeCorte } from "./formato.js";

const LETRA_PX = 13; // tamanho das cotas na tela, igual no celular e no monitor

/* Todo desenho usa milímetros como unidade. `u` diz quantos milímetros valem
   1 pixel na tela: com ele, letra e folgas não encolhem junto com o móvel. */
function cota(x1, y1, x2, y2, texto, u) {
  const vertical = x1 === x2;
  const t = 5 * u; // tracinhos das pontas, a 45 graus como no desenho técnico
  const ponta = (x, y) => criarSvg("line", { x1: x - t, y1: y + t, x2: x + t, y2: y - t });
  const meioX = (x1 + x2) / 2 - (vertical ? 6 * u : 0);
  const meioY = (y1 + y2) / 2 - (vertical ? 0 : 6 * u);
  const letra = criarSvg("text", {
    x: meioX, y: meioY, "font-size": LETRA_PX * u, "text-anchor": "middle",
    ...(vertical && { transform: `rotate(-90 ${meioX} ${meioY})` }),
  });
  letra.textContent = texto;
  return criarSvg("g", { class: "cota" }, [criarSvg("line", { x1, y1, x2, y2 }), ponta(x1, y1), ponta(x2, y2), letra]);
}

const retangulo = (x, y, l, a, classe) => criarSvg("rect", { x, y, width: l, height: a, class: classe });

/* Vista de frente: x para a direita, y para cima (no SVG o y cresce para baixo). */
function elevacao(projeto, larguraPx) {
  const { pecas, medidas } = projeto;
  const direita = Math.max(medidas.largura, ...pecas.map((p) => p.x + p.largura));
  const topo = Math.max(medidas.altura, ...pecas.map((p) => p.y + p.altura));
  const u = direita / (larguraPx - 56 - 8);
  const y = (mm) => topo - mm;

  // De trás para a frente: cada peça é preenchida, então a da frente cobre a de trás
  const formas = [...pecas]
    .sort((a, b) => b.z - a.z)
    .map((p) => retangulo(p.x, y(p.y + p.altura), p.largura, p.altura, p.tipo === "ELETRO" ? "eletro" : "peca"));

  // Corrente de cotas: portas de cima no alto, portas e gavetas de baixo no pé
  const frentes = pecas.filter((p) => p.tipo === "PORTA" || p.tipo === "GAVETA");
  const cotaDe = (p, linha) => cota(p.x, linha, p.x + p.largura, linha, inteiro(p.largura), u);
  const cabe = (p) => p.largura / u >= 26; // porta estreita demais na tela fica sem número
  const altas = frentes.filter((p) => p.y + p.altura > topo - 60 && cabe(p));
  const base = Math.min(...frentes.map((p) => p.y));
  const baixas = frentes.filter((p) => p.y === base && p.y < topo / 3 && cabe(p));

  const cotas = [
    ...altas.map((p) => cotaDe(p, -16 * u)),
    ...baixas.map((p) => cotaDe(p, topo + 26 * u)),
    cota(0, topo + 54 * u, medidas.largura, topo + 54 * u, inteiro(medidas.largura), u),
    cota(-26 * u, 0, -26 * u, topo, inteiro(topo), u),
  ];
  const alto = (altas.length ? 40 : 6) * u; // só reserva espaço no alto se houver cotas ali
  const piso = criarSvg("line", { class: "piso", x1: -10 * u, x2: direita + 6 * u, y1: topo, y2: topo });
  return criarSvg("svg", {
    viewBox: `${-48 * u} ${-alto} ${direita + 56 * u} ${topo + alto + 62 * u}`, role: "img",
    "aria-label": `Elevação do projeto ${projeto.titulo}, com ${inteiro(medidas.largura)} milímetros de largura e ${inteiro(topo)} de altura`,
  }, [...formas, piso, ...cotas]);
}

/* Vista de cima: a parede fica no alto da folha e a frente do móvel, embaixo. */
function planta(projeto, larguraPx) {
  const { pecas } = projeto;
  const x0 = Math.min(...pecas.map((p) => p.x));
  const x1 = Math.max(...pecas.map((p) => p.x + p.largura));
  const z0 = Math.min(...pecas.map((p) => p.z));
  const z1 = Math.max(...pecas.map((p) => p.z + p.profundidade));
  const u = (x1 - x0) / (larguraPx - 56 - 8);
  const y = (z) => z1 - z;

  const suspensas = pecas.filter((p) => p.tipo === "CAIXA" && p.y > 1200);
  const noPiso = pecas.filter((p) => p.y < 1200).sort((a, b) => a.y + a.altura - (b.y + b.altura));
  const forma = (p, classe) => retangulo(p.x, y(p.z + p.profundidade), p.largura, p.profundidade, classe);
  const parede = criarSvg("line", { class: "piso", x1: x0 - 10 * u, x2: x1 + 6 * u, y1: 0, y2: 0 });

  return criarSvg("svg", {
    viewBox: `${x0 - 48 * u} ${-6 * u} ${x1 - x0 + 56 * u} ${z1 - z0 + 44 * u}`, role: "img",
    "aria-label": `Planta do projeto ${projeto.titulo}: ${inteiro(x1 - x0)} por ${inteiro(z1 - z0)} milímetros`,
  }, [
    ...noPiso.map((p) => forma(p, p.tipo === "ELETRO" ? "eletro" : "peca")),
    ...suspensas.map((p) => forma(p, "suspensa")),
    parede,
    cota(x0, z1 - z0 + 28 * u, x1, z1 - z0 + 28 * u, inteiro(x1 - x0), u),
    cota(x0 - 26 * u, 0, x0 - 26 * u, z1 - z0, inteiro(z1 - z0), u),
  ]);
}

/* Distribui as frentes (portas, gavetas e painéis) nas chapas. A ideia é a da
   serra, que só corta de ponta a ponta: cada peça entra no canto de um espaço
   livre e o que resta vira dois espaços menores. Das maiores para as menores,
   escolhendo sempre o espaço mais justo. As peças podem girar, o que só vale
   para chapa lisa: num padrão madeirado, o veio manda na direção. */
const CHAPA = { largura: 2750, altura: 1850, serra: 4, refilo: 10 };

function encaixarNaChapa(livres, lado1, lado2) {
  let melhor = null;
  livres.forEach((livre, indice) => {
    for (const [l, a] of [[lado1, lado2], [lado2, lado1]]) {
      const sobra = Math.min(livre.l - l, livre.a - a);
      if (sobra >= 0 && (!melhor || sobra < melhor.sobra)) melhor = { indice, l, a, sobra };
    }
  });
  if (!melhor) return null;

  const { indice, l, a } = melhor;
  const [livre] = livres.splice(indice, 1);
  const restoL = livre.l - l - CHAPA.serra;
  const restoA = livre.a - a - CHAPA.serra;
  // O corte maior fica com a sobra maior, para ela ainda servir para algo
  const direitaInteira = restoL > restoA;
  livres.push(
    { x: livre.x + l + CHAPA.serra, y: livre.y, l: restoL, a: direitaInteira ? livre.a : a },
    { x: livre.x, y: livre.y + a + CHAPA.serra, l: direitaInteira ? l : livre.l, a: restoA },
  );
  return { x: livre.x, y: livre.y, l, a };
}

function distribuir(pecas) {
  const chapas = [];
  const novaChapa = () => {
    const { largura, altura, refilo } = CHAPA;
    const chapa = { pecas: [], livres: [{ x: refilo, y: refilo, l: largura - 2 * refilo, a: altura - 2 * refilo }] };
    chapas.push(chapa);
    return chapa;
  };
  // Usa as duas maiores medidas de cada peça: a menor é a espessura da chapa
  const lados = pecas
    .map((p) => [p.largura, p.altura, p.profundidade].sort((a, b) => b - a).slice(0, 2))
    .filter(([maior]) => maior <= CHAPA.largura - 2 * CHAPA.refilo)
    .sort((p, q) => q[0] * q[1] - p[0] * p[1]);

  for (const [maior, menor] of lados) {
    let posta = null;
    for (const chapa of chapas) {
      posta = encaixarNaChapa(chapa.livres, maior, menor);
      if (posta) { chapa.pecas.push(posta); break; }
    }
    if (!posta) {
      const chapa = novaChapa();
      posta = encaixarNaChapa(chapa.livres, maior, menor);
      if (posta) chapa.pecas.push(posta);
    }
  }
  return chapas;
}

const ehFrente = (p) => ["PORTA", "GAVETA", "PAINEL"].includes(p.tipo);

function corte(projeto, larguraPx) {
  const chapas = distribuir(pecasDeCorte(projeto).filter(ehFrente));
  // No celular as chapas ficam uma embaixo da outra; em tela larga, lado a lado
  const colunas = larguraPx < 600 ? 1 : Math.max(2, Math.min(3, chapas.length));
  const larguraCada = (larguraPx - 40 * (colunas - 1)) / colunas;
  const u = CHAPA.largura / (larguraCada - 34);

  const folhas = criar("div", {
    classe: "chapas",
    filhos: chapas.map((chapa, i) => criarSvg("svg", {
      viewBox: `${-32 * u} ${-2 * u} ${CHAPA.largura + 34 * u} ${CHAPA.altura + 38 * u}`, role: "img",
      "aria-label": `Chapa ${i + 1}, de ${CHAPA.largura} por ${CHAPA.altura} milímetros, com ${contarPecas(chapa.pecas.length)}`,
    }, [
      retangulo(0, 0, CHAPA.largura, CHAPA.altura, "chapa"),
      ...chapa.pecas.map((p) => retangulo(p.x, p.y, p.l, p.a, "peca peca--corte")),
      cota(0, CHAPA.altura + 26 * u, CHAPA.largura, CHAPA.altura + 26 * u, inteiro(CHAPA.largura), u),
      cota(-14 * u, 0, -14 * u, CHAPA.altura, inteiro(CHAPA.altura), u),
    ])),
  });
  folhas.style.gridTemplateColumns = `repeat(${colunas}, minmax(0, 1fr))`;
  return folhas;
}

/* Detalhe em corte: lateral de 18 mm, porta sobreposta de 18 mm e dobradiça com
   caneco de 35 mm, medida padrão do mercado. É um desenho fixo. */
function encaixe(_projeto, larguraPx) {
  const u = 150 / (larguraPx - 8);
  const hachura = (x, y, l, a) => {
    // Traços a 45 graus: no desenho técnico, marcam o material cortado
    const tracos = [];
    for (let d = 5; d < l + a; d += 5) {
      const dentro = [Math.min(d, l), Math.max(0, d - l), Math.max(0, d - a), Math.min(d, a)];
      tracos.push(criarSvg("line", { x1: x + dentro[0], y1: y + dentro[1], x2: x + dentro[2], y2: y + dentro[3], class: "hachura" }));
    }
    return [retangulo(x, y, l, a, "peca"), ...tracos];
  };
  return criarSvg("svg", {
    viewBox: "0 0 150 114", role: "img",
    "aria-label": "Encaixe: lateral de 18 milímetros, porta de 18 milímetros e dobradiça com caneco de 35 milímetros",
  }, [
    ...hachura(30, 20, 18, 58),               // lateral do armário
    ...hachura(31, 80, 113, 18),              // porta, 2 mm à frente da lateral
    retangulo(53, 80, 35, 12.5, "ferragem"),  // caneco embutido na porta
    criarSvg("path", { class: "ferragem", d: "M48 30h8v34h-8z M56 41h8c8 0 11 5 11 13v26h-10v-22c0-4-2-6-5-6h-4z" }),
    cota(30, 13, 48, 13, "18", u),
    cota(22, 80, 22, 98, "18", u),
    cota(53, 108, 88, 108, "35", u),
  ]);
}

const DESENHOS = { elevacao, planta, corte, encaixe };

export function montarPrancha(projeto) {
  const temPecas = Boolean(projeto?.pecas?.length);
  const frentes = temPecas ? pecasDeCorte(projeto).filter(ehFrente) : [];

  for (const figura of document.querySelectorAll("[data-desenho]")) {
    const nome = figura.dataset.desenho;
    if (nome !== "encaixe" && !temPecas) continue;
    if (nome === "corte" && !frentes.length) continue;
    figura.hidden = false;

    // Redesenha quando a largura muda, para as cotas ficarem sempre legíveis
    const caixa = figura.querySelector(".desenho");
    let largura = 0;
    new ResizeObserver(() => {
      const nova = Math.round(caixa.clientWidth);
      if (!nova || nova === largura) return;
      largura = nova;
      caixa.replaceChildren(DESENHOS[nome](projeto, largura));
    }).observe(caixa);
  }

  if (frentes.length) {
    const chapas = distribuir(frentes).length;
    porId("texto-corte").textContent =
      `Exemplo com as ${frentes.length} frentes deste projeto em ${chapas === 1 ? "1 chapa" : `${chapas} chapas`} de MDF. O espaço vazio é a sobra.`;
  }
  if (temPecas) {
    const carimbo = porId("carimbo");
    carimbo.replaceChildren(
      criar("span", { texto: `Desenhos feitos com os dados do projeto ${projeto.titulo}` }),
      ...(projeto.medidasEstimadas ? [criar("span", { texto: "Medidas aproximadas, tiradas da foto" })] : []),
    );
    carimbo.hidden = false;
  }
}
