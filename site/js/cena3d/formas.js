/* ==========================================================================
   FORMAS — os blocos de construção do protótipo: chapa, cilindro, tubo e
   chapa com furo.

   Tudo é desenhado em milímetros no sistema da própria peça, como quem olha
   para ela de frente: x direita, y cima, z para DENTRO do móvel, com a origem
   no canto inferior esquerdo da frente. No fim, o Montador gira a peça para o
   lado certo e entrega UMA geometria por material. Juntar tudo reduz muito o
   número de desenhos por quadro, que é o que pesa no celular.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";

export class Montador {
  #partes = new Map(); // nome do material → lista de geometrias

  /* Para peças ocas: { l, a, p, abertura: "frente" | "cima" }. As faces de dentro
     escurecem quanto mais longe da abertura, como a luz se comporta num armário. */
  interior = null;

  #guardar(material, geometria) {
    const solta = geometria.index ? geometria.toNonIndexed() : geometria;
    if (solta !== geometria) geometria.dispose();
    if (!this.#partes.has(material)) this.#partes.set(material, []);
    this.#partes.get(material).push(solta);
  }

  /* Chapa ou bloco com as arestas quebradas: é o filete de luz na quina que faz
     um bloco parecer objeto de verdade. */
  chapa(material, x, y, z, l, a, p, quina = 1.2) {
    if (l <= 0 || a <= 0 || p <= 0) return;
    const g = blocoChanfrado(l, a, p, Math.min(quina, l / 3, a / 3, p / 3));
    g.translate(x + l / 2, y + a / 2, -(z + p / 2)); // no three.js a frente é +z
    this.#guardar(material, g);
  }

  /* Cilindro entre dois pontos. */
  cilindro(material, de, ate, raio, lados = 24) {
    const a = ponto(de), b = ponto(ate), eixo = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(raio, raio, eixo.length(), lados);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), eixo.clone().normalize()));
    g.translate(...a.add(b).multiplyScalar(0.5));
    this.#guardar(material, g);
  }

  /* Tubo que passa por uma lista de pontos (o arco da torneira). */
  tubo(material, pontos, raio, passos = 40) {
    const curva = new THREE.CatmullRomCurve3(pontos.map(ponto), false, "centripetal");
    this.#guardar(material, new THREE.TubeGeometry(curva, passos, raio, 14));
  }

  /* Chapa com furos retangulares: tampo com cuba, painel com forno.
     deitada=true: o furo atravessa a altura (tampo); false: atravessa a espessura. */
  chapaComFuros(material, l, a, p, furos, deitada) {
    const [larg, alt, esp] = deitada ? [l, p, a] : [l, a, p];
    const q = Math.min(1.5, esp / 4);
    const forma = new THREE.Shape(retangulo(q, q, larg - q, alt - q));
    for (const f of furos) forma.holes.push(new THREE.Path(retangulo(f.x - q, f.y - q, f.x + f.l + q, f.y + f.a + q).reverse()));
    const g = new THREE.ExtrudeGeometry(forma, {
      depth: esp - 2 * q, bevelEnabled: true, bevelSize: q, bevelThickness: q, bevelSegments: 1, curveSegments: 1,
    });
    g.translate(0, 0, q);
    if (deitada) g.rotateX(-Math.PI / 2); // a espessura vira altura
    else g.translate(0, 0, -esp);
    this.#guardar(material, g);
  }

  /* Junta por material, gira para a face certa, leva para a posição da peça e
     converte para metros (a cena usa metros: luz e sombra ficam em escala normal).
     Resultado: Map material → BufferGeometry já na posição do móvel MONTADO. */
  finalizar(peca, face) {
    const giro = { FRENTE: 0, ESQUERDA: -Math.PI / 2, DIREITA: Math.PI / 2, FUNDO: Math.PI }[face];
    const { x, y, z, largura: l, profundidade: p } = peca;
    // Onde fica, no móvel, o canto inferior esquerdo da frente da peça.
    const origem = {
      FRENTE: [x, y, -z], ESQUERDA: [x, y, -(z + p)], DIREITA: [x + l, y, -z], FUNDO: [x + l, y, -(z + p)],
    }[face];
    const matriz = new THREE.Matrix4().makeScale(0.001, 0.001, 0.001)
      .multiply(new THREE.Matrix4().makeTranslation(...origem))
      .multiply(new THREE.Matrix4().makeRotationY(giro));

    const prontas = new Map();
    for (const [material, partes] of this.#partes) {
      const g = juntar(partes);
      if (this.interior) escurecerInterior(g, this.interior);
      g.applyMatrix4(matriz);
      g.normalizeNormals();
      prontas.set(material, g);
    }
    return prontas;
  }
}

const ponto = ([x, y, z]) => new THREE.Vector3(x, y, -z);
const retangulo = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => new THREE.Vector2(...p));

/* Cubo com 3 divisões por lado. A divisão do meio é a face plana; as das pontas
   são puxadas para dentro e formam a quina arredondada. */
function blocoChanfrado(l, a, p, r) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
  const pos = g.attributes.position, nor = g.attributes.normal;
  const meia = [l / 2, a / 2, p / 2], v = [0, 0, 0], d = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    for (let e = 0; e < 3; e++) {
      const c = pos.getComponent(i, e), sinal = Math.sign(c);
      v[e] = sinal * (meia[e] - r);                  // cantos da face plana
      d[e] = Math.abs(c) > 0.4 ? sinal : 0;          // vértice na borda do cubo?
    }
    const n = Math.hypot(...d);
    for (let e = 0; e < 3; e++) {
      pos.setComponent(i, e, v[e] + d[e] / n * r);
      nor.setComponent(i, e, d[e] / n);
    }
  }
  return g;
}

function juntar(partes) {
  const total = partes.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  let inicio = 0;
  for (const g of partes) {
    pos.set(g.attributes.position.array, inicio);
    nor.set(g.attributes.normal.array, inicio);
    inicio += g.attributes.position.array.length;
    g.dispose();
  }
  const junta = new THREE.BufferGeometry();
  junta.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  junta.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return junta;
}

/* Grava em cada vértice quanto ele escurece (0 = nada). Uma face é "de dentro"
   quando aponta para o miolo da peça. */
function escurecerInterior(g, { l, a, p, abertura }) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  const escuro = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = -pos.getZ(i);
    const paraDentro = (l / 2 - x) * nor.getX(i) + (a / 2 - y) * nor.getY(i) - (p / 2 - z) * nor.getZ(i);
    const longe = abertura === "cima" ? 1 - y / a : z / p;
    if (paraDentro > 0) escuro[i] = 0.12 + 0.5 * Math.min(Math.max(longe, 0), 1);
  }
  g.setAttribute("escuro", new THREE.BufferAttribute(escuro, 1));
}
