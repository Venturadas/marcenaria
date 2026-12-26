/* ==========================================================================
   MÓVEIS DAS IDEIAS — quatro ambientes de exemplo, modelados chapa por chapa.

   Cada função recebe o "marceneiro" (ferramentas abaixo) e monta um ambiente.
   São ilustrações nossas, não projetos entregues.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";
import { CHAPA, chapa, grupo, livros, planta, vaso } from "./oficina.js";

const VAO = 0.003; // folga entre uma frente e outra

/* Ferramentas de quem monta: cada uma põe uma parte do móvel no ambiente.
   O que abre entra na lista "partes", com uma função que recebe de 0 (fechado) a 1. */
function criarMarceneiro(m) {
  const raiz = new THREE.Group(), partes = [];
  const por = (...objetos) => { raiz.add(...objetos); return objetos[0]; };

  function abre(objeto, aplicar) {
    const parte = { objeto, aplicar };
    objeto.userData.parte = parte; // o toque na tela acha a parte por aqui
    partes.push(parte);
    return por(objeto);
  }

  /* Caixa aberta na frente */
  const caixa = (x, y, z, l, a, p, material = m.madeira) => por(
    chapa(material, x, y, z, CHAPA, a, p), chapa(material, x + l - CHAPA, y, z, CHAPA, a, p),
    chapa(material, x + CHAPA, y, z, l - 2 * CHAPA, CHAPA, p), chapa(material, x + CHAPA, y + a - CHAPA, z, l - 2 * CHAPA, CHAPA, p),
    chapa(m.interior, x + CHAPA, y + CHAPA, z + 0.004, l - 2 * CHAPA, a - 2 * CHAPA, 0.008));

  /* Porta de giro. lado: -1 = dobradiça à esquerda, 1 = à direita. z: frente da caixa. */
  function porta(x, y, z, l, a, lado, alturaPuxador = y + a / 2) {
    const largo = l - 2 * VAO, alto = a - 2 * VAO, dedo = Math.min(0.34, a * 0.4);
    const xPuxador = lado < 0 ? x + l - 0.045 : x + 0.033;
    abre(grupo(lado < 0 ? x : x + l, 0, z,
      chapa(m.frente, x + VAO, y + VAO, z + 0.002, largo, alto, CHAPA),
      chapa(m.metal, xPuxador, alturaPuxador - dedo / 2, z + CHAPA, 0.012, dedo, 0.02)),
    (objeto, e) => { objeto.rotation.y = lado * e * 1.5; }); // menos de 90 graus: não bate na gaveta ao lado
  }

  /* Gaveta com caixa de verdade atrás da frente */
  function gaveta(x, y, z, l, a, p, ...dentro) {
    const fundo = z - p + 0.04, f = p - 0.05, h = a * 0.62;
    abre(grupo(0, 0, 0,
      chapa(m.frente, x + VAO, y + VAO, z + 0.002, l - 2 * VAO, a - 2 * VAO, CHAPA),
      chapa(m.metal, x + l / 2 - Math.min(0.13, l * 0.25), y + a - 0.055, z + CHAPA, Math.min(0.26, l * 0.5), 0.012, 0.02),
      chapa(m.interior, x + 0.035, y + 0.03, fundo, 0.014, h, f), chapa(m.interior, x + l - 0.049, y + 0.03, fundo, 0.014, h, f),
      chapa(m.interior, x + 0.035, y + 0.03, fundo, l - 0.07, 0.012, f), chapa(m.interior, x + 0.035, y + 0.03, fundo, l - 0.07, h, 0.014),
      ...dentro),
    (objeto, e) => { objeto.position.z = e * p * 0.66; });
  }

  /* Ripas na vertical, com fundo escuro */
  function ripado(x, y, z, l, a) {
    por(chapa(m.escuro, x, y, z, l, a, 0.01));
    const passo = 0.05, n = Math.floor(l / passo), sobra = (l - n * passo + 0.02) / 2;
    const ripas = new THREE.InstancedMesh(chapa(m.madeira, 0, 0, 0, 0.03, a, 0.024).geometry, m.madeira, n);
    const lugar = new THREE.Matrix4();
    for (let i = 0; i < n; i++) ripas.setMatrixAt(i, lugar.makeTranslation(x + sobra + i * passo + 0.015, y + a / 2, z + 0.022));
    ripas.castShadow = ripas.receiveShadow = true;
    por(ripas);
  }

  /* Cilindro ou cone em pé: pernas, hastes, cúpulas */
  function torno(material, x, y, z, raioBaixo, raioCima, altura) {
    const malha = new THREE.Mesh(new THREE.CylinderGeometry(raioCima, raioBaixo, altura, 56), material);
    malha.position.set(x, y + altura / 2, z);
    malha.castShadow = malha.receiveShadow = true;
    return malha;
  }

  /* Fita de LED: o filete aceso e a mancha de luz que ele joga na parede.
     sentido: -1 ilumina para baixo, 1 para cima. */
  function led(x, y, z, l, alcance = 0.5, sentido = -1) {
    const filete = new THREE.Mesh(new THREE.BoxGeometry(l, 0.006, 0.012), m.aceso);
    filete.position.set(x + l / 2, y, z + 0.02);
    const brilho = new THREE.Mesh(new THREE.PlaneGeometry(l, alcance), m.brilho);
    brilho.position.set(x + l / 2, y + sentido * alcance / 2, z);
    if (sentido > 0) brilho.rotation.z = Math.PI;
    por(filete, brilho);
  }

  return { m, raiz, partes, por, caixa, porta, gaveta, ripado, torno, led };
}

/* ---------- Cozinha com ilha ---------- */
function cozinha({ m, por, caixa, porta, gaveta, ripado, torno, led }) {
  const x0 = -1.85, lTorre = 0.72, xPia = x0 + lTorre, lPia = 2.98, p = 0.6;

  // Torre: porta em cima, forno e micro-ondas no meio, gavetão embaixo
  caixa(x0, 0.08, 0, lTorre, 2.42, p);
  por(chapa(m.escuro, x0 + 0.03, 0, 0, lTorre + lPia - 0.06, 0.08, p - 0.06));
  gaveta(x0, 0.08, p, lTorre, 0.5, p);
  for (const [y, a] of [[0.6, 0.6], [1.22, 0.4]]) {
    por(chapa(m.vidro, x0 + 0.03, y, p - 0.4, lTorre - 0.06, a, 0.42), chapa(m.metal, x0 + 0.1, y + a - 0.09, p + 0.02, lTorre - 0.2, 0.014, 0.03));
  }
  porta(x0, 1.64, p, lTorre, 0.86, -1, 1.85);

  // Bancada da pia: gavetas, portas, tampo e parede de pedra
  caixa(xPia, 0.08, 0, lPia, 0.79, p, m.interior);
  for (let i = 0; i < 3; i++) gaveta(xPia, 0.08 + i * 0.263, p, 0.8, 0.263, p);
  for (let i = 0; i < 4; i++) porta(xPia + 0.8 + i * 0.545, 0.08, p, 0.545, 0.79, i % 2 ? 1 : -1, 0.66);
  por(chapa(m.pedra, xPia, 0.87, 0, lPia, 0.03, p + 0.03), chapa(m.pedra, xPia, 0.9, 0.002, lPia, 0.6, 0.014));
  por(torno(m.metal, 0.5, 0.9, 0.12, 0.014, 0.014, 0.32), chapa(m.metal, 0.488, 1.2, 0.12, 0.024, 0.02, 0.2));
  por(vaso(m.ceramica, -0.8, 0.9, 0.24, 0.07, 0.22), vaso(m.argila, -0.62, 0.9, 0.2, 0.055, 0.15), ...livros(m, 1.45, 0.9, 0.1, [0.24, 0.27, 0.22]));

  // Aéreos com luz embaixo e um nicho de madeira no canto
  caixa(xPia, 1.5, 0, 2.28, 0.98, 0.36, m.interior);
  por(chapa(m.interior, xPia + CHAPA, 1.98, 0.02, 2.24, 0.018, 0.32), ...livros(m, xPia + 0.1, 2, 0.1, [0.2, 0.24, 0.22]),
    vaso(m.ceramica, xPia + 0.85, 2, 0.2, 0.09, 0.2), vaso(m.argila, xPia + 1.4, 1.53, 0.2, 0.09, 0.24), vaso(m.ceramica, xPia + 1.95, 1.53, 0.2, 0.1, 0.18));
  for (let i = 0; i < 4; i++) porta(xPia + i * 0.57, 1.5, 0.36, 0.57, 0.98, i % 2 ? 1 : -1, 1.7);
  caixa(xPia + 2.28, 1.5, 0, 0.7, 0.98, 0.36);
  por(chapa(m.madeira, xPia + 2.3, 1.98, 0.014, 0.66, CHAPA, 0.33), vaso(m.argila, xPia + 2.5, 2.002, 0.18, 0.08, 0.22), ...livros(m, xPia + 2.62, 2.002, 0.1, [0.24, 0.27, 0.22, 0.26]),
    vaso(m.ceramica, xPia + 2.62, 1.525, 0.18, 0.08, 0.16), ...planta(m, xPia + 2.62, 1.66, 0.18, 0.2));
  led(xPia, 1.494, 0.02, lPia, 0.55);

  // Ilha: tampo que desce nas laterais, gavetões à esquerda e lugar para duas banquetas
  const z = 1.45, xi = -1.15, l = 2.3, prof = 0.78, f = z + prof;
  por(chapa(m.pedra, xi, 0.88, z, l, 0.045, prof), chapa(m.pedra, xi, 0, z, 0.045, 0.88, prof), chapa(m.pedra, xi + l - 0.045, 0, z, 0.045, 0.88, prof));
  caixa(xi + 0.045, 0.06, z, 1.05, 0.82, prof - 0.03, m.interior);
  for (let i = 0; i < 2; i++) gaveta(xi + 0.045, 0.06 + i * 0.41, f - 0.03, 1.05, 0.41, prof - 0.1);
  ripado(xi + 1.1, 0.04, f - 0.42, 1.15, 0.84);
  for (const x of [xi + 1.38, xi + 1.94]) {
    por(torno(m.escuro, x, 0.62, f + 0.02, 0.17, 0.18, 0.05));
    for (let i = 0; i < 4; i++) {
      const giro = Math.PI / 4 + i * Math.PI / 2, perna = torno(m.madeira, x + Math.cos(giro) * 0.145, 0, f + 0.02 + Math.sin(giro) * 0.145, 0.012, 0.018, 0.63);
      perna.rotation.set(-Math.sin(giro) * 0.1, 0, Math.cos(giro) * 0.1);
      por(perna);
    }
  }
  por(vaso(m.argila, xi + 0.4, 0.925, z + 0.4, 0.09, 0.2), ...planta(m, xi + 0.4, 1.09, z + 0.4, 0.34), torno(m.madeira, xi + 1.55, 0.925, z + 0.36, 0.17, 0.18, 0.025));
  for (const x of [-0.55, 0.55]) por(torno(m.metal, x, 1.95, z + 0.38, 0.13, 0.03, 0.17), torno(m.escuro, x, 2.12, z + 0.38, 0.004, 0.004, 1.3), torno(m.aceso, x, 1.945, z + 0.38, 0.1, 0.1, 0.012));
}

/* ---------- Guarda-roupa ---------- */
function quarto({ m, por, caixa, porta, gaveta, torno, led }) {
  const h = 2.5, p = 0.6, l = 1, x0 = -1.5;
  const tecidos = [m.ceramica, m.argila, m.escuro, m.folha, m.laca];

  por(chapa(m.escuro, x0 + 0.03, 0, 0, 2.94, 0.07, p - 0.05));
  for (const x of [x0, x0 + 1, x0 + 2]) caixa(x, 0.07, 0, l, h - 0.07, p, x === x0 + 1 ? m.madeira : m.interior);

  // Esquerda: cabideiro com roupas e gavetas internas baixas
  const cano = torno(m.metal, 0, 0, 0, 0.012, 0.012, l - 0.05);
  cano.rotation.z = Math.PI / 2;
  cano.position.set(x0 + l / 2, 2.02, 0.3);
  por(cano, chapa(m.interior, x0 + CHAPA, 2.12, 0.02, l - 2 * CHAPA, 0.02, p - 0.06));
  for (let i = 0; i < 13; i++) {
    const a = 0.82 + (i * 5 % 4) * 0.1;
    por(chapa(tecidos[i * 3 % 5], x0 + 0.1 + i * 0.062, 1.96 - a, 0.09, 0.026, a, 0.42), chapa(m.metal, x0 + 0.11 + i * 0.062, 1.955, 0.297, 0.005, 0.07, 0.006));
  }
  por(chapa(m.argila, x0 + 0.12, 2.14, 0.1, 0.34, 0.2, 0.36), chapa(m.ceramica, x0 + 0.52, 2.14, 0.1, 0.34, 0.16, 0.36), chapa(m.madeira, x0 + 0.1, 0.1, 0.14, 0.5, 0.22, 0.36));

  // Meio: nichos abertos com luz e quatro gavetas
  const xm = x0 + 1;
  for (let i = 0; i < 3; i++) gaveta(xm, 0.07 + i * 0.27, p, l, 0.27, p);
  por(chapa(m.madeira, xm + CHAPA, 0.88, 0.014, l - 2 * CHAPA, CHAPA, p - 0.014));
  [1.42, 1.96].forEach((y) => { por(chapa(m.madeira, xm + CHAPA, y, 0.014, l - 2 * CHAPA, CHAPA, p - 0.06)); led(xm + 0.03, y - 0.006, 0.016, l - 0.06, 0.42); });
  led(xm + 0.03, h - 0.03, 0.016, l - 0.06, 0.42);
  por(vaso(m.ceramica, xm + 0.25, 0.902, 0.32, 0.09, 0.22), ...planta(m, xm + 0.25, 1.08, 0.32, 0.26), chapa(m.argila, xm + 0.55, 0.902, 0.2, 0.3, 0.05, 0.22), chapa(m.ceramica, xm + 0.57, 0.952, 0.21, 0.26, 0.04, 0.2),
    ...livros(m, xm + 0.1, 1.442, 0.2, [0.26, 0.3, 0.24, 0.28, 0.31, 0.25]), vaso(m.argila, xm + 0.68, 1.442, 0.3, 0.1, 0.28), vaso(m.ceramica, xm + 0.3, 1.982, 0.3, 0.12, 0.26), vaso(m.argila, xm + 0.66, 1.982, 0.3, 0.09, 0.18));

  // Direita: prateleiras com roupa dobrada
  const xd = x0 + 2;
  [0.5, 0.94, 1.38, 1.82].forEach((y, i) => {
    por(chapa(m.interior, xd + CHAPA, y, 0.02, l - 2 * CHAPA, 0.02, p - 0.06));
    for (let j = 0; j < 3; j++) for (let k = 0; k < 3 + (i + j) % 2; k++) por(chapa(tecidos[(i + j * 2 + k) % 5], xd + 0.08 + j * 0.29, y + 0.022 + k * 0.05, 0.12, 0.25, 0.045, 0.36));
  });
  for (const x of [x0, xd]) for (const lado of [-1, 1]) porta(x + (lado > 0 ? l / 2 : 0), 0.07, p, l / 2, h - 0.07, lado, 1.2);

  // Puff na frente, para dar escala
  por(torno(m.argila, 0.95, 0.05, 1.35, 0.27, 0.28, 0.36), torno(m.madeira, 0.95, 0, 1.35, 0.24, 0.24, 0.05));
  por(torno(m.ceramica, 0.4, 0, 1.4, 1.1, 1.1, 0.012));
}

/* ---------- Escritório ---------- */
function escritorio({ m, por, caixa, porta, gaveta, ripado, torno, led }) {
  const x0 = -1.3, l = 2.6, p = 0.62, lGav = 0.52;

  // Mesa com gaveteiro à direita
  por(chapa(m.madeira, x0, 0.73, 0, l, 0.035, p), chapa(m.madeira, x0, 0, 0, 0.035, 0.73, p - 0.03));
  caixa(x0 + l - lGav, 0.04, 0, lGav, 0.69, p - 0.04);
  for (const [y, a] of [[0.04, 0.33], [0.37, 0.18], [0.55, 0.18]]) gaveta(x0 + l - lGav, y, p - 0.04, lGav, a, p - 0.1);

  // Painel ripado e o que fica preso nele
  ripado(x0, 0.765, 0, 1.55, 1.68);
  const xn = x0 + 1.55, ln = l - 1.55;
  caixa(xn, 1.35, 0, ln, 1.095, 0.32);
  por(chapa(m.madeira, xn + CHAPA, 1.88, 0.014, ln - 2 * CHAPA, CHAPA, 0.29));
  por(...livros(m, xn + 0.08, 1.372, 0.08, [0.3, 0.26, 0.31, 0.28, 0.24, 0.3, 0.27]), vaso(m.argila, xn + 0.68, 1.372, 0.16, 0.09, 0.26));
  por(...livros(m, xn + 0.12, 1.902, 0.06, [0.3, 0.27, 0.29, 0.25]), vaso(m.ceramica, xn + 0.75, 1.902, 0.16, 0.1, 0.24));
  for (const lado of [-1, 1]) porta(xn + (lado > 0 ? ln / 2 : 0), 1.88, 0.32, ln / 2, 0.565, lado, 2.02);
  led(xn, 1.344, 0.016, ln, 0.5);
  por(chapa(m.madeira, x0 + 0.12, 1.86, 0.03, 1.2, 0.03, 0.24), vaso(m.ceramica, x0 + 0.32, 1.89, 0.15, 0.08, 0.17), ...planta(m, x0 + 0.32, 2.03, 0.15, 0.26), ...livros(m, x0 + 0.7, 1.89, 0.06, [0.24, 0.27, 0.22, 0.26, 0.25]));
  led(x0 + 0.12, 1.855, 0.048, 1.2, 0.5);

  // Em cima da mesa: tela, teclado e luminária
  const xt = x0 + 0.38, tela = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.42), m.imagem);
  tela.position.set(xt + 0.4, 1.19, 0.2465);
  por(chapa(m.vidro, xt, 0.96, 0.22, 0.8, 0.46, 0.026), tela, chapa(m.escuro, xt + 0.37, 0.765, 0.19, 0.06, 0.25, 0.03), chapa(m.escuro, xt + 0.26, 0.765, 0.13, 0.28, 0.012, 0.18));
  por(chapa(m.ceramica, xt + 0.2, 0.765, 0.42, 0.4, 0.014, 0.13), chapa(m.argila, xt + 0.92, 0.765, 0.36, 0.17, 0.02, 0.22));
  por(torno(m.metal, x0 + 2.2, 0.765, 0.26, 0.09, 0.09, 0.015), torno(m.metal, x0 + 2.2, 0.78, 0.26, 0.007, 0.007, 0.3), torno(m.laca, x0 + 2.2, 1.05, 0.26, 0.12, 0.08, 0.15));

  // Cadeira
  const xc = x0 + 0.78, zc = 1;
  const encosto = chapa(m.argila, xc - 0.23, 0.6, zc + 0.2, 0.46, 0.42, 0.05);
  encosto.rotation.x = 0.12;
  por(chapa(m.argila, xc - 0.25, 0.43, zc - 0.25, 0.5, 0.07, 0.5), encosto, torno(m.escuro, xc, 0.05, zc, 0.03, 0.03, 0.38), chapa(m.escuro, xc - 0.02, 0.42, zc + 0.2, 0.04, 0.25, 0.03));
  for (let i = 0; i < 5; i++) {
    const pe = grupo(0, 0, 0, chapa(m.escuro, -0.018, 0.03, 0, 0.036, 0.03, 0.28));
    pe.position.set(xc, 0, zc);
    pe.rotation.y = i * Math.PI * 0.4;
    por(pe);
  }
}

/* ---------- Banheiro ---------- */
function banheiro({ m, por, caixa, porta, gaveta, ripado, torno, led }) {
  const x0 = -1.15, l = 1.65, p = 0.5, y = 0.36, a = 0.46;

  // Gabinete suspenso com luz embaixo
  caixa(x0, y, 0, l, a, p);
  gaveta(x0, y, p, l / 2, a / 2, p); gaveta(x0, y + a / 2, p, l / 2, a / 2, p);
  for (const lado of [-1, 1]) porta(x0 + l / 2 + (lado > 0 ? l / 4 : 0), y, p, l / 4, a, lado, y + 0.3);
  por(...[0, 1, 2].map((i) => chapa([m.ceramica, m.argila, m.ceramica][i], x0 + l / 2 + 0.08, y + 0.03 + i * 0.07, 0.12, 0.3, 0.062, 0.26)));
  led(x0 + 0.03, y - 0.006, 0.01, l - 0.06, 0.34);
  por(chapa(m.pedra, x0 - 0.01, y + a, 0, l + 0.02, 0.04, p + 0.03));

  // Cuba, torneira e objetos
  const topo = y + a + 0.04, xc = x0 + l / 2;
  const perfil = [[0, 0.012], [0.12, 0.012], [0.19, 0.07], [0.215, 0.13], [0.225, 0.13], [0.2, 0.06], [0.13, 0], [0, 0]].map(([r, h]) => new THREE.Vector2(r, h));
  const cuba = new THREE.Mesh(new THREE.LatheGeometry(perfil, 48), m.louca);
  cuba.position.set(xc, topo, 0.28);
  cuba.castShadow = cuba.receiveShadow = true;
  por(cuba, torno(m.metal, xc, topo, 0.055, 0.014, 0.014, 0.27), chapa(m.metal, xc - 0.011, topo + 0.255, 0.055, 0.022, 0.018, 0.17));
  por(vaso(m.argila, x0 + 0.2, topo, 0.22, 0.07, 0.18), ...planta(m, x0 + 0.2, topo + 0.15, 0.22, 0.28), torno(m.ceramica, x0 + l - 0.24, topo, 0.2, 0.035, 0.035, 0.15), torno(m.argila, x0 + l - 0.14, topo, 0.24, 0.03, 0.03, 0.11));

  // Ripado e espelho redondo com luz em volta
  ripado(x0, topo, 0, l, 2.4 - topo);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), m.halo);
  halo.position.set(xc, 1.68, 0.042);
  const espelho = torno(m.espelho, 0, 0, 0, 0.44, 0.44, 0.02);
  espelho.rotation.x = Math.PI / 2;
  espelho.position.set(xc, 1.68, 0.075);
  por(halo, espelho);

  // Torre estreita: porta e nichos para toalhas
  const xt = x0 + l + 0.04, lt = 0.5, pt = 0.38;
  caixa(xt, y, 0, lt, 2.4 - y, pt);
  for (const alto of [1.12, 1.52, 1.94]) por(chapa(m.madeira, xt + CHAPA, alto, 0.014, lt - 2 * CHAPA, CHAPA, pt - 0.02));
  porta(xt, y, pt, lt, 1.14 - y, 1, 0.85);
  por(chapa(m.ceramica, xt + 0.08, y + 0.03, 0.08, 0.34, 0.2, 0.24), vaso(m.argila, xt + 0.25, 1.96, 0.18, 0.09, 0.26));
  for (let i = 0; i < 4; i++) por(chapa(i % 2 ? m.ceramica : m.argila, xt + 0.07, 1.145 + i * 0.062, 0.06, 0.36, 0.055, 0.28));
  por(vaso(m.ceramica, xt + 0.18, 1.542, 0.18, 0.07, 0.2), torno(m.escuro, xt + 0.34, 1.542, 0.18, 0.035, 0.035, 0.13));
  led(xt + 0.03, 1.936, 0.016, lt - 0.06, 0.36); led(xt + 0.03, 1.514, 0.016, lt - 0.06, 0.34);
}

/* espaço: caixa que a câmera precisa enquadrar [largura, altura, profundidade].
   comeca: ângulo de onde o ambiente fica mais bonito. */
const AMBIENTES = {
  cozinha: { montar: cozinha, parede: "#d9cbb6", espaco: [3.75, 2.5, 2.3], comeca: 0.42 },
  quarto: { montar: quarto, parede: "#cdb9a3", espaco: [3.05, 2.5, 1.3], comeca: -0.4 },
  escritorio: { montar: escritorio, parede: "#c6c0ab", espaco: [2.7, 2.48, 1.2], comeca: 0.38 },
  banheiro: { montar: banheiro, parede: "#d3cbbd", espaco: [2.3, 2.42, 0.7], comeca: -0.36 },
};

export function montarAmbiente(nome, materiais) {
  const { montar, ...dados } = AMBIENTES[nome];
  const marceneiro = criarMarceneiro(materiais);
  montar(marceneiro);
  return { ...dados, raiz: marceneiro.raiz, partes: marceneiro.partes };
}
