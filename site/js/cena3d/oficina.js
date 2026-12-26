/* ==========================================================================
   OFICINA — madeiras, chapas e objetos usados para montar os móveis 3D do site
   (a sala da abertura e as ideias). Tudo em metros: x para a direita, y para cima,
   z para quem olha.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";
import { RoundedBoxGeometry } from "../../vendor/three/addons/geometries/RoundedBoxGeometry.js";

export const CHAPA = 0.022; // espessura das chapas
const limitar = (v) => Math.min(1, Math.max(0, v));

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

export function criarMateriais() {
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
export function chapa(material, x, y, z, l, a, p) {
  const g = new RoundedBoxGeometry(l, a, p, 2, Math.min(0.005, l / 3, a / 3, p / 3));
  if (material.map || material.userData.veio) aplicarVeio(g, [l, a, p], x * 3.7 + y * 1.3);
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
export function grupo(x, y, z, ...filhos) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (const f of filhos) { f.position.x -= x; f.position.y -= y; f.position.z -= z; g.add(f); }
  return g;
}

export function vaso(material, x, y, z, raio, altura) {
  const perfil = [[0.55, 0], [0.95, 0.25], [1, 0.45], [0.6, 0.8], [0.42, 0.9], [0.5, 1]].map(([r, h]) => new THREE.Vector2(r * raio, h * altura));
  const curva = new THREE.SplineCurve(perfil).getPoints(24);
  const malha = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...curva], 32), material);
  malha.position.set(x, y, z);
  malha.castShadow = malha.receiveShadow = true;
  return malha;
}

export function livros(m, x, y, z, alturas) {
  const cores = [m.argila, m.ceramica, m.escuro, m.laca];
  let onde = x;
  return alturas.map((a, i) => {
    const l = 0.028 + (i * 7 % 3) * 0.008;
    const livro = chapa(cores[i % 4], onde, y, z, l, a, 0.17);
    onde += l + 0.003;
    return livro;
  });
}

export function planta(m, x, y, z, altura) {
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
