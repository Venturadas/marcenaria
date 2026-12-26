/* ==========================================================================
   SALA — o móvel 3D da abertura do site, que se move sozinho.

   Um painel ripado com TV, rack, armário e estante. O móvel abre, mostra as peças
   e as medidas, fecha e recomeça. Não usa foto: tudo é modelado aqui, em metros
   (x para a direita, y para cima, z para quem olha; a parede fica em z = 0).

   O fundo do canvas é transparente: o título da página aparece atrás do móvel.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";
import { RoundedBoxGeometry } from "../../vendor/three/addons/geometries/RoundedBoxGeometry.js";
import { criarAmbiente } from "./materiais.js";

const CHAPA = 0.022;
const ALTURA = 2.5;       // topo do móvel
const BASE = 0.1;         // vão até o piso: o móvel parece flutuar
const ABERTURA_LENTE = 22; // lente longa: pouca distorção, como em desenho técnico
const RESOLUCOES = [1.5, 1.2, 1]; // pixels por ponto da tela; cai se o aparelho engasgar

/* Um ciclo, em segundos: abre, fica aberto, fecha e descansa. */
const CICLO = { espera: 0.7, abre: 3.4, aberto: 4.6, fecha: 3, descanso: 1.6 };

const limitar = (v) => Math.min(1, Math.max(0, v));
const suave = (t) => { const x = limitar(t); return x * x * x * (x * (x * 6 - 15) + 10); };

/* Quanto o móvel está aberto (0 a 1) em cada instante. */
function quantoAbriu(segundos) {
  const { espera, abre, aberto, fecha, descanso } = CICLO;
  const t = (segundos - espera) % (abre + aberto + fecha + descanso);
  if (segundos < espera) return 0;
  if (t < abre) return t / abre;
  if (t < abre + aberto) return 1;
  return 1 - limitar((t - abre - aberto) / fecha);
}

/* ---------- Materiais ---------- */

/* Madeira desenhada por conta: veios compridos, levemente ondulados, com poros. */
function texturaDeMadeira() {
  const n = 512, tela = document.createElement("canvas");
  tela.width = tela.height = n;
  const c = tela.getContext("2d"), imagem = c.createImageData(n, n);
  const sorte = Array.from({ length: n }, (_, i) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); });
  const ruido = (v) => { // valor suave entre sorteios; repete a cada 512
    const i = Math.floor(v), f = v - i, u = f * f * (3 - 2 * f);
    return sorte[((i % n) + n) % n] * (1 - u) + sorte[(((i + 1) % n) + n) % n] * u;
  };
  const claro = [168, 116, 76], escuro = [92, 57, 36];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const volta = x / n * Math.PI * 2;
    const linha = y + Math.sin(volta) * 7 + Math.sin(volta * 2 + y * 0.02) * 3;
    const veio = ruido(linha * 0.045 + 90) * 0.5 + ruido(linha * 0.16) * 0.32 + ruido(linha * 0.7) * 0.18;
    const poro = ruido(y * 1.9 + 7) > 0.8 && ruido(x * 0.09 + y * 13) > 0.62 ? 0.16 : 0;
    const t = limitar((veio - 0.2) * 1.55 - poro);
    for (let k = 0; k < 3; k++) imagem.data[(y * n + x) * 4 + k] = escuro[k] + (claro[k] - escuro[k]) * t;
    imagem.data[(y * n + x) * 4 + 3] = 255;
  }
  c.putImageData(imagem, 0, 0);
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.anisotropy = 8;
  return textura;
}

/* O que passa na TV: um fim de tarde em tons da marca. */
function texturaDaTv() {
  const tela = document.createElement("canvas"), c = tela.getContext("2d");
  tela.width = 512; tela.height = 288;
  const ceu = c.createLinearGradient(0, 0, 0, 288);
  [[0, "#3b2a22"], [0.45, "#a4663b"], [0.68, "#eab876"], [1, "#f4dcb0"]].forEach(([p, cor]) => ceu.addColorStop(p, cor));
  c.fillStyle = ceu; c.fillRect(0, 0, 512, 288);
  c.fillStyle = "#fbe9c8"; c.beginPath(); c.arc(330, 172, 26, 0, 7); c.fill();
  [["#8d5a3a", 200, 26, 0.011], ["#5d3c2a", 228, 20, 0.017], ["#2f211a", 254, 14, 0.026]].forEach(([cor, y, alto, passo], i) => {
    c.fillStyle = cor; c.beginPath(); c.moveTo(0, 288);
    for (let x = 0; x <= 512; x += 8) c.lineTo(x, y + Math.sin(x * passo + i * 2) * alto);
    c.lineTo(512, 288); c.fill();
  });
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

function criarMateriais() {
  const fisico = (o) => new THREE.MeshPhysicalMaterial(o);
  return {
    madeira: fisico({ map: texturaDeMadeira(), roughness: 0.52, clearcoat: 0.15, clearcoatRoughness: 0.5 }),
    laca: fisico({ color: "#e2d0b4", roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    interior: fisico({ color: "#f3e8d6", roughness: 0.7 }),
    escuro: fisico({ color: "#2b1d16", roughness: 0.6 }),
    metal: fisico({ color: "#b98a55", roughness: 0.3, metalness: 1 }),
    vidro: fisico({ color: "#0c0a09", roughness: 0.18, clearcoat: 1 }),
    ceramica: fisico({ color: "#f6efe3", roughness: 0.55 }),
    argila: fisico({ color: "#b3754a", roughness: 0.8 }),
    folha: fisico({ color: "#6f7350", roughness: 0.8, side: THREE.DoubleSide }),
    imagem: new THREE.MeshBasicMaterial({ map: texturaDaTv(), toneMapped: false }),
  };
}

/* ---------- Peças ---------- */

/* Chapa com o canto levemente quebrado, que pega um fio de luz.
   x, y, z: canto de baixo, à esquerda, atrás. */
function chapa(material, x, y, z, l, a, p) {
  const g = new RoundedBoxGeometry(l, a, p, 2, Math.min(0.005, l / 3, a / 3, p / 3));
  if (material.map) aplicarVeio(g, [l, a, p], x * 3.7 + y * 1.3);
  const malha = new THREE.Mesh(g, material);
  malha.position.set(x + l / 2, y + a / 2, z + p / 2);
  malha.castShadow = malha.receiveShadow = true;
  return malha;
}

/* O veio corre no comprimento da chapa e tem o mesmo tamanho em todas elas. */
function aplicarVeio(g, medidas, desvio) {
  const longo = medidas.indexOf(Math.max(...medidas));
  const { position, normal, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) {
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)].map(Math.abs);
    const face = n.indexOf(Math.max(...n));
    const ponto = [position.getX(i), position.getY(i), position.getZ(i)];
    const eixos = [0, 1, 2].filter((e) => e !== face);
    const ao = eixos.includes(longo) ? longo : eixos[0];
    uv.setXY(i, ponto[ao] * 0.8 + desvio, ponto[eixos.find((e) => e !== ao)] * 1.6 + desvio * 0.37);
  }
}

/* Junta objetos que andam juntos, com o eixo do movimento em (x, y, z). */
function grupo(x, y, z, ...filhos) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const f of filhos) { f.position.x -= x; f.position.y -= y; f.position.z -= z; g.add(f); }
  return g;
}

function vaso(material, x, y, z, raio, altura) {
  const perfil = [[0.55, 0], [0.95, 0.25], [1, 0.45], [0.6, 0.8], [0.42, 0.9], [0.5, 1]].map(([r, h]) => new THREE.Vector2(r * raio, h * altura));
  const curva = new THREE.SplineCurve(perfil).getPoints(24);
  const malha = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...curva], 32), material);
  malha.position.set(x, y, z);
  malha.castShadow = malha.receiveShadow = true;
  return malha;
}

function livros(m, x, y, z, alturas) {
  const cores = [m.argila, m.ceramica, m.escuro, m.laca];
  let onde = x;
  return alturas.map((a, i) => {
    const l = 0.028 + (i * 7 % 3) * 0.008;
    const livro = chapa(cores[i % 4], onde, y, z, l, a, 0.17);
    onde += l + 0.003;
    return livro;
  });
}

function planta(m, x, y, z, altura) {
  const folhas = [];
  for (let i = 0; i < 11; i++) {
    const g = new THREE.SphereGeometry(1, 10, 6);
    g.scale(0.024, altura * (0.34 + (i % 3) * 0.08), 0.006);
    g.translate(0, altura * 0.36, 0);
    const folha = new THREE.Mesh(g, m.folha);
    folha.position.set(x, y, z);
    folha.rotation.set(0.25 * Math.sin(i * 2.1) + 0.12, i * 2.4, 0.5 * Math.sin(i * 1.7));
    folha.castShadow = true;
    folhas.push(folha);
  }
  return folhas;
}

/* ---------- O móvel ---------- */

/* Monta tudo e devolve a lista de movimentos. Cada movimento recebe de 0 a 1 e
   começa no seu "quando", para as peças saírem uma depois da outra.
   estreito: versão para celular em pé, sem o armário da esquerda. */
function montarMovel(m, estreito) {
  const raiz = new THREE.Group(), movimentos = [], cotas = [];
  const mover = (quando, aplicar) => movimentos.push({ quando, aplicar });
  const por = (...objetos) => { raiz.add(...objetos); return objetos[0]; };

  const lPainel = estreito ? 1.75 : 2.6, lArmario = estreito ? 0 : 0.9, lEstante = estreito ? 0.75 : 0.9;
  const folga = 0.04;
  const largura = lArmario + (lArmario && folga) + lPainel + folga + lEstante;
  const x0 = -largura / 2, xPainel = x0 + lArmario + (lArmario && folga), xEstante = xPainel + lPainel + folga;
  const p = 0.36, util = ALTURA - BASE;

  /* Caixa alta aberta na frente: serve ao armário e à estante. */
  function caixa(x, l, material) {
    por(chapa(material, x, BASE, 0, CHAPA, util, p), chapa(material, x + l - CHAPA, BASE, 0, CHAPA, util, p),
      chapa(m.interior, x + CHAPA, BASE, 0.004, l - 2 * CHAPA, util, 0.008), chapa(material, x + CHAPA, BASE, 0, l - 2 * CHAPA, CHAPA, p));
    const tampo = por(chapa(material, x, ALTURA, 0, l, CHAPA, p));
    mover(0.3, (e) => { tampo.position.y = ALTURA + CHAPA / 2 + e * 0.1; });
  }

  /* Armário: duas portas de laca que abrem e mostram as prateleiras */
  if (lArmario) {
    caixa(x0, lArmario, m.madeira);
    const dentro = [
      livros(m, x0 + 0.08, 0.62, 0.08, [0.26, 0.3, 0.24, 0.28, 0.31, 0.25, 0.29]),
      [vaso(m.argila, x0 + 0.28, 1.12, 0.18, 0.1, 0.28), vaso(m.ceramica, x0 + 0.6, 1.12, 0.18, 0.12, 0.2)],
      livros(m, x0 + 0.42, 1.62, 0.08, [0.29, 0.25, 0.3, 0.27, 0.24, 0.3, 0.26]),
      [vaso(m.ceramica, x0 + 0.45, 2.1, 0.18, 0.11, 0.24)],
    ];
    dentro.forEach((objetos, i) => {
      const y = [0.6, 1.1, 1.6, 2.08][i];
      const prateleira = por(grupo(0, 0, 0, chapa(m.madeira, x0 + CHAPA, y - 0.001, 0.02, lArmario - 2 * CHAPA, 0.02, p - 0.05), ...objetos));
      mover(0.3 + i * 0.05, (e) => { prateleira.position.z = e * 0.07; });
    });
    for (const lado of [0, 1]) {
      const l = lArmario / 2 - 0.003, x = x0 + lado * (lArmario / 2 + 0.003), dobradica = x + lado * l;
      const puxador = chapa(m.metal, lado ? x + 0.03 : x + l - 0.042, 1.05, p + CHAPA, 0.012, 0.5, 0.018);
      const porta = por(grupo(dobradica, 0, p, chapa(m.laca, x, BASE, p + 0.002, l, util, CHAPA), puxador));
      mover(0.05 + lado * 0.1, (e) => { porta.rotation.y = (lado ? 1 : -1) * e * 1.75; });
    }
    cotas.push({ de: [x0, 0, p + 0.1], ate: [x0 + lArmario, 0, p + 0.1] });
  }

  /* Painel ripado: as ripas saem em onda. São muitas e iguais, então vão num único
     InstancedMesh: a placa de vídeo desenha todas de uma vez. */
  const yPainel = 0.74, aPainel = ALTURA - yPainel;
  por(chapa(m.escuro, xPainel, yPainel, 0.03, lPainel, aPainel, 0.016));
  const passo = 0.052, quantas = Math.floor(lPainel / passo), sobra = (lPainel - quantas * passo + 0.018) / 2;
  const modelo = chapa(m.madeira, 0, 0, 0, 0.034, aPainel, 0.026);
  const ripas = new THREE.InstancedMesh(modelo.geometry, m.madeira, quantas);
  ripas.castShadow = ripas.receiveShadow = true;
  ripas.frustumCulled = false;
  const matriz = new THREE.Matrix4(), tom = new THREE.Color();
  for (let i = 0; i < quantas; i++) ripas.setColorAt(i, tom.setScalar(0.86 + 0.14 * Math.abs(Math.sin(i * 12.9)))); // cada ripa num tom
  por(ripas);
  mover(0.15, (e, tempo) => {
    for (let i = 0; i < quantas; i++) {
      const onda = 0.5 + 0.5 * Math.sin(i / quantas * Math.PI * 3 - tempo * 1.5);
      matriz.makeTranslation(xPainel + sobra + i * passo + 0.017, yPainel + aPainel / 2, 0.06 + e * (0.02 + onda * 0.13));
      ripas.setMatrixAt(i, matriz);
    }
    ripas.instanceMatrix.needsUpdate = true;
  });

  /* TV */
  const lTv = estreito ? 1.2 : 1.45, aTv = lTv * 0.572, xTv = xPainel + (lPainel - lTv) / 2, yTv = 1.2;
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(lTv - 0.03, aTv - 0.03), m.imagem);
  tela.position.set(xTv + lTv / 2, yTv + aTv / 2, 0.1265);
  const tv = por(grupo(0, 0, 0, chapa(m.vidro, xTv, yTv, 0.09, lTv, aTv, 0.036), tela));
  mover(0.1, (e) => { tv.position.z = e * 0.24; });

  /* Rack com gavetas de verdade: caixa por dentro e frente de laca */
  const yRack = 0.16, aRack = 0.36, pRack = 0.42, nGavetas = estreito ? 2 : 3, lGaveta = (lPainel - 2 * CHAPA) / nGavetas;
  por(chapa(m.madeira, xPainel, yRack, 0, CHAPA, aRack, pRack), chapa(m.madeira, xPainel + lPainel - CHAPA, yRack, 0, CHAPA, aRack, pRack),
    chapa(m.madeira, xPainel + CHAPA, yRack, 0, lPainel - 2 * CHAPA, CHAPA, pRack), chapa(m.interior, xPainel + CHAPA, yRack + CHAPA, 0.004, lPainel - 2 * CHAPA, aRack - CHAPA, 0.008));
  const tampoRack = por(grupo(0, 0, 0, chapa(m.madeira, xPainel, yRack + aRack, 0, lPainel, 0.03, pRack + 0.01),
    vaso(m.ceramica, xPainel + 0.17, yRack + aRack + 0.03, 0.24, 0.075, 0.2), ...planta(m, xPainel + 0.17, yRack + aRack + 0.2, 0.24, 0.34),
    chapa(m.argila, xPainel + lPainel - 0.42, yRack + aRack + 0.03, 0.14, 0.28, 0.03, 0.2), chapa(m.ceramica, xPainel + lPainel - 0.4, yRack + aRack + 0.06, 0.15, 0.24, 0.025, 0.17)));
  mover(0.35, (e) => { tampoRack.position.y = e * 0.09; });
  for (let i = 0; i < nGavetas; i++) {
    const x = xPainel + CHAPA + i * lGaveta + 0.003, l = lGaveta - 0.006, y = yRack + CHAPA + 0.004, a = aRack - CHAPA - 0.008, f = pRack - 0.03;
    const gaveta = por(grupo(0, 0, 0, chapa(m.laca, x, y, pRack - CHAPA, l, a, CHAPA), chapa(m.metal, x + l / 2 - 0.12, y + a - 0.05, pRack, 0.24, 0.012, 0.016),
      chapa(m.interior, x + 0.015, y + 0.03, 0.03, 0.014, a - 0.1, f), chapa(m.interior, x + l - 0.029, y + 0.03, 0.03, 0.014, a - 0.1, f),
      chapa(m.interior, x + 0.015, y + 0.03, 0.03, l - 0.03, 0.012, f), chapa(m.interior, x + 0.015, y + 0.03, 0.03, l - 0.03, a - 0.1, 0.014)));
    const saida = [0.34, 0.2, 0.28][i];
    mover(i * 0.12, (e) => { gaveta.position.z = e * saida; });
  }
  cotas.push({ de: [xPainel, 0, 0.8], ate: [xPainel + lPainel, 0, 0.8] }); // à frente das gavetas abertas

  /* Estante aberta: as prateleiras avançam com o que está em cima delas */
  caixa(xEstante, lEstante, m.madeira);
  const meio = xEstante + lEstante / 2;
  const nichos = [
    [vaso(m.argila, meio, 0.12 + CHAPA, 0.19, 0.17, 0.36)],
    livros(m, xEstante + 0.07, 0.66, 0.1, [0.3, 0.26, 0.31, 0.28, 0.24, 0.3]),
    [vaso(m.ceramica, meio - 0.12, 1.14, 0.19, 0.1, 0.2), ...planta(m, meio - 0.12, 1.31, 0.19, 0.24)],
    livros(m, meio - 0.04, 1.62, 0.1, [0.25, 0.3, 0.27, 0.31, 0.26, 0.29]),
    [vaso(m.argila, meio + 0.1, 2.1, 0.19, 0.09, 0.26)],
  ];
  nichos.forEach((objetos, i) => {
    const conjunto = por(grupo(0, 0, 0, ...objetos));
    if (i) {
      const placa = chapa(m.madeira, xEstante + CHAPA, [0, 0.64, 1.12, 1.6, 2.08][i] - 0.002, 0.014, lEstante - 2 * CHAPA, CHAPA, p - 0.02);
      conjunto.add(placa);
    }
    mover(0.1 + i * 0.08, (e) => { conjunto.position.z = e * (i ? 0.08 + (i % 2) * 0.12 : 0.05); });
  });
  cotas.push({ de: [xEstante, 0, p + 0.1], ate: [xEstante + lEstante, 0, p + 0.1] },
    { de: [x0 - 0.16, BASE, 0.02], ate: [x0 - 0.16, ALTURA, 0.02], sempre: true });

  return { raiz, movimentos, cotas, largura, xPainel, lPainel, yPainel };
}

/* ---------- Parede, luz e medidas ---------- */

/* Papel quadriculado de projeto, que some para as bordas, mais a linha do piso. */
function criarParede() {
  const parede = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */`
      varying vec2 vP;
      float malha(float passo) {
        vec2 g = abs(fract(vP / passo - 0.5) - 0.5) * passo / fwidth(vP);
        return 1.0 - min(min(g.x, g.y), 1.0);
      }
      void main() {
        if (vP.y < -0.01) discard;
        float tinta = malha(0.1) * 0.10 + malha(0.5) * 0.20;
        float piso = 1.0 - min(abs(vP.y) / fwidth(vP.y) / 1.5, 1.0);
        gl_FragColor = vec4(0.42, 0.29, 0.20, max(tinta, piso * 0.7));
      }`,
  }));
  parede.position.set(0, 2, 0);
  parede.renderOrder = -3;

  const recebe = () => new THREE.ShadowMaterial({ color: "#3a2415", opacity: 0.3 });
  const sombraParede = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), recebe());
  sombraParede.position.set(0, 3, 0.001);
  const sombraPiso = new THREE.Mesh(new THREE.PlaneGeometry(16, 4), recebe());
  sombraPiso.rotation.x = -Math.PI / 2;
  sombraPiso.position.set(0, 0, 2);
  for (const s of [sombraParede, sombraPiso]) { s.receiveShadow = true; s.renderOrder = -1; }
  return [parede, sombraParede, sombraPiso];
}

/* Fita de LED escondida atrás do painel: uma mancha de luz quente na parede. */
function criarLed({ xPainel, lPainel, yPainel }) {
  const luz = new THREE.Mesh(new THREE.PlaneGeometry(lPainel + 0.5, 0.7), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uForca: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform float uForca;
      void main() {
        float a = smoothstep(0.0, 0.62, vUv.y) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        gl_FragColor = vec4(1.0, 0.74, 0.40, a * uForca);
      }`,
  }));
  luz.position.set(xPainel + lPainel / 2, yPainel - 0.1, 0.02);
  luz.renderOrder = -2;
  return luz;
}

/* Linha de medida com etiqueta caramelo. porMetro: pixels que um metro ocupa na tela,
   para a letra ter sempre um tamanho confortável de ler. */
function criarCota({ de, ate, sempre }, porMetro) {
  const a = new THREE.Vector3(...de), b = new THREE.Vector3(...ate), emPe = a.x === b.x;
  const comprimento = a.distanceTo(b), traco = 2 / porMetro, altura = 22 / porMetro;
  const material = new THREE.MeshBasicMaterial({ color: "#d9a066", transparent: true, toneMapped: false });
  const barra = (l, h, x) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(l, h), material); q.position.x = x; return q; };
  const g = new THREE.Group();
  g.add(barra(comprimento, traco, 0), barra(traco, altura * 0.6, -comprimento / 2), barra(traco, altura * 0.6, comprimento / 2));

  const texto = `${Math.round(comprimento * 1000).toLocaleString("pt-BR")} mm`;
  const tela = document.createElement("canvas"), c = tela.getContext("2d");
  const fonte = '640 42px "Archivo", system-ui, sans-serif';
  c.font = fonte;
  tela.width = Math.ceil(c.measureText(texto).width + 36); tela.height = 66;
  c.fillStyle = "#d9a066"; c.beginPath(); c.roundRect(0, 0, tela.width, 66, 12); c.fill();
  c.font = fonte; c.fillStyle = "#241a14"; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(texto, tela.width / 2, 36);
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  const etiqueta = new THREE.Mesh(new THREE.PlaneGeometry(altura * tela.width / 66, altura),
    new THREE.MeshBasicMaterial({ map: textura, transparent: true, toneMapped: false }));
  etiqueta.position.z = 0.004;
  g.add(etiqueta);

  g.position.copy(a).add(b).multiplyScalar(0.5);
  if (emPe) g.rotation.z = Math.PI / 2;
  else g.position.y += altura * 0.6; // no piso, a etiqueta fica em pé, sem afundar
  g.userData = { sempre, materiais: [material, etiqueta.material], textura };
  return g;
}

/* ---------- A cena ---------- */

/** canvas cobre a abertura inteira; area é o elemento que marca onde o móvel deve ficar. */
export async function criarSala(canvas, area) {
  const renderizador = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderizador.toneMapping = THREE.NeutralToneMapping;
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = THREE.PCFShadowMap;
  renderizador.shadowMap.autoUpdate = false; // a sombra só é refeita quando uma peça se mexe

  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(ABERTURA_LENTE, 1, 1, 60);
  cena.environment = criarAmbiente(renderizador).texture;
  cena.environmentIntensity = 0.62;
  const sol = new THREE.DirectionalLight("#fff1de", 2.1);
  sol.position.set(-2.6, 4.6, 5);
  sol.target.position.set(0, 1.1, 0);
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar(matchMedia("(pointer: coarse)").matches ? 1024 : 2048);
  sol.shadow.radius = 5;
  sol.shadow.normalBias = 0.012;
  Object.assign(sol.shadow.camera, { left: -3.6, right: 3.6, top: 2.6, bottom: -2.6, near: 1, far: 12 });
  cena.add(sol, sol.target, ...criarParede());

  const materiais = criarMateriais();
  const calmo = matchMedia("(prefers-reduced-motion: reduce)");
  // Mesma condição do <picture> no index.html: a imagem de espera e o 3D têm de combinar
  const telaEstreita = matchMedia("(max-width: 859px) and (orientation: portrait), (max-width: 700px)");
  let movel = null, led = null, cotas = [], estreito = null, distancia = 10;
  let segundos = 0, antes = 0, quadro = 0, visivel = true;
  let nivel = 0, tempos = [], abertoAntes = -1, medidas = "";

  function trocarMovel(novo) {
    if (novo === estreito) return;
    estreito = novo;
    if (movel) {
      cena.remove(movel.raiz, led);
      movel.raiz.traverse((o) => o.geometry?.dispose());
      led.geometry.dispose(); led.material.dispose();
    }
    abertoAntes = -1;
    movel = montarMovel(materiais, estreito);
    led = criarLed(movel);
    cena.add(movel.raiz, led);
  }

  /* Encaixa o móvel na área livre da página, em qualquer tela. */
  function redimensionar() {
    const tela = canvas.getBoundingClientRect(), r = area.getBoundingClientRect();
    if (!tela.width || !r.height) return;
    // Voltar a esta tela também avisa "mudou de tamanho". Se está tudo igual, não refaz
    // nada: refazer no meio do deslize travava a animação.
    const agora = [tela.width, tela.height, r.width, r.height, r.left - tela.left, r.top - tela.top, nivel].map(Math.round).join();
    if (agora === medidas) return;
    medidas = agora;
    trocarMovel(telaEstreita.matches);
    const porMetro = Math.min(r.width / (movel.largura + 0.55), r.height / (ALTURA + 0.4));
    distancia = tela.height / 2 / Math.tan(ABERTURA_LENTE / 2 * Math.PI / 180) / porMetro;

    renderizador.setPixelRatio(Math.min(devicePixelRatio || 1, RESOLUCOES[nivel]));
    renderizador.setSize(tela.width, tela.height, false);
    camera.aspect = tela.width / tela.height;
    // Desloca a imagem para o centro da área, sem entortar a perspectiva
    camera.setViewOffset(tela.width, tela.height,
      tela.left + tela.width / 2 - (r.left + r.width / 2), tela.top + tela.height / 2 - (r.top + r.height / 2), tela.width, tela.height);

    for (const c of cotas) { cena.remove(c); c.userData.textura.dispose(); c.userData.materiais.forEach((m) => m.dispose()); }
    cotas = movel.cotas.map((c) => criarCota(c, porMetro));
    cena.add(...cotas);
    if (quadro) desenhar(); // mudar o tamanho apaga o canvas: redesenha já
  }

  function desenhar() {
    const abriu = calmo.matches ? 1 : quantoAbriu(segundos);
    // Cada peça usa 55% do tempo total e parte no seu momento
    // Fechado e parado, só a câmera anda. Aberto, as ripas seguem ondulando.
    if (abriu > 0 || abriu !== abertoAntes) {
      for (const { quando, aplicar } of movel.movimentos) aplicar(suave((abriu - quando * 0.9) / 0.55), segundos);
      renderizador.shadowMap.needsUpdate = true;
      abertoAntes = abriu;
    }
    led.material.uniforms.uForca.value = 0.25 + 0.6 * suave(abriu);
    for (const { userData } of cotas) for (const m of userData.materiais) m.opacity = userData.sempre ? 1 : suave((abriu - 0.5) / 0.5);

    // A câmera passeia devagar em volta do móvel: é o que revela a profundidade
    const giro = calmo.matches ? 0.26 : Math.sin(segundos * 0.34 + 0.5) * 0.36;
    const alto = 0.13 + Math.sin(segundos * 0.23) * 0.035;
    const centro = new THREE.Vector3(0, (ALTURA + 0.1) / 2, 0.2);
    camera.position.set(Math.sin(giro) * Math.cos(alto), Math.sin(alto), Math.cos(giro) * Math.cos(alto)).multiplyScalar(distancia).add(centro);
    camera.lookAt(centro);
    renderizador.render(cena, camera);
  }

  function animar(agora) {
    quadro = requestAnimationFrame(animar);
    const passou = agora - antes;
    antes = agora;
    // Telas deslizando: o aparelho cuida só disso, e a cena espera parada
    if (document.documentElement.classList.contains("trocando")) return;
    segundos += Math.min(passou, 50) / 1000; // depois de uma pausa, continua de onde parou
    desenhar();
    aliviar(passou);
  }

  /* Se o aparelho não acompanha, desenha menos pixels em vez de engasgar. */
  function aliviar(ms) {
    if (nivel === RESOLUCOES.length - 1 || ms > 250) return;
    tempos.push(ms);
    if (tempos.length < 24) return;
    const mediana = tempos.sort((a, b) => a - b)[12];
    tempos = [];
    if (mediana > 22) { nivel++; redimensionar(); }
  }

  /* Só trabalha quando está à vista: fora da tela, não gasta bateria. */
  function ligarOuDesligar() {
    cancelAnimationFrame(quadro);
    if (!visivel || document.hidden || calmo.matches) return;
    antes = performance.now();
    quadro = requestAnimationFrame(animar);
  }

  redimensionar();
  // Prepara os materiais em segundo plano, para a página não congelar no primeiro quadro
  await renderizador.compileAsync(cena, camera);
  desenhar();

  new ResizeObserver(redimensionar).observe(area);
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; ligarOuDesligar(); }).observe(canvas);
  document.addEventListener("visibilitychange", ligarOuDesligar);
  calmo.addEventListener("change", () => { desenhar(); ligarOuDesligar(); });
  canvas.addEventListener("webglcontextlost", () => cancelAnimationFrame(quadro));
}
