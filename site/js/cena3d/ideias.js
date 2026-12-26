/* ==========================================================================
   IDEIAS — a cena onde os ambientes de exemplo aparecem.

   - Arrastar gira; soltar deixa o giro seguir no embalo.
   - Tocar numa porta ou gaveta abre só ela.
   - As frentes trocam de cor sem remontar o móvel.
   Tudo que se move usa mola: passa um pouco do ponto e volta, como peça de verdade.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";
import { Acabamento } from "./acabamento.js";
import { criarAmbiente } from "./materiais.js";
import { criarMateriais } from "./oficina.js";
import { montarAmbiente } from "./moveis-ideias.js";

const LENTE = 26;
const GIRO = 1.05, ALTO = [0.05, 0.62]; // limites da câmera, em radianos
const TOPO = 56; // pixels que o nome e o menu ocupam por cima do canvas
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

/* Mancha de luz em degradê, desenhada uma vez e reaproveitada nos LEDs */
function texturaDeLuz(redonda) {
  const tela = document.createElement("canvas"), c = tela.getContext("2d");
  tela.width = tela.height = 128;
  const g = redonda ? c.createRadialGradient(64, 64, 40, 64, 64, 64) : c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "rgb(255 255 255 / 0.95)"); g.addColorStop(0.4, "rgb(255 255 255 / 0.32)"); g.addColorStop(1, "rgb(255 255 255 / 0)");
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(tela);
}

/* Piso de tábuas largas, cada uma num tom, com a junta escura entre elas */
function texturaDePiso() {
  const tela = document.createElement("canvas"), c = tela.getContext("2d");
  tela.width = tela.height = 1024;
  for (let i = 0; i < 8; i++) for (let j = -1; j < 2; j++) {
    const x = j * 640 + (i * 271) % 640, sorte = Math.abs(Math.sin(i * 12.9 + (j + 2) % 2 * 7.7));
    c.fillStyle = `hsl(29 26% ${56 + sorte * 7}%)`;
    c.fillRect(x, i * 128, 640, 128);
    c.fillStyle = "rgb(70 45 28 / 0.4)";
    c.fillRect(x, i * 128, 3, 128); c.fillRect(x, i * 128, 640, 3);
  }
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.repeat.set(60 / 1.5, 40 / 1.5); // a imagem cobre 1,5 m
  textura.anisotropy = 8;
  return textura;
}

function materiaisDasIdeias() {
  const fisico = (o) => new THREE.MeshPhysicalMaterial(o);
  const luz = (redonda) => new THREE.MeshBasicMaterial({ color: "#ffd6a0", map: texturaDeLuz(redonda), transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false });
  const frente = fisico({ color: "#e2d0b4", roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  frente.userData.veio = true; // já nasce pronta para receber a textura de madeira
  return {
    ...criarMateriais(), frente,
    pedra: fisico({ color: "#efe9df", roughness: 0.28, clearcoat: 0.4 }),
    louca: fisico({ color: "#fbf8f2", roughness: 0.2, clearcoat: 0.8, side: THREE.DoubleSide }),
    espelho: fisico({ color: "#dfe3e2", roughness: 0.04, metalness: 1 }),
    aceso: new THREE.MeshBasicMaterial({ color: "#fff0d2", toneMapped: false }),
    brilho: luz(false), halo: luz(true),
  };
}

/* Um passo de mola. estado = { x, v }; devolve true enquanto ainda se mexe. */
function mola(estado, alvo, dt, forca, freio) {
  estado.v += ((alvo - estado.x) * forca - estado.v * freio) * dt;
  estado.x += estado.v * dt;
  if (Math.abs(alvo - estado.x) > 0.0008 || Math.abs(estado.v) > 0.004) return true;
  estado.x = alvo; estado.v = 0;
  return false;
}

/** aoMudar(tudoAberto): avisa quando uma parte abre ou fecha. */
export async function criarIdeias(canvas, { inicial, cor, aoMudar }) {
  const renderizador = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderizador.toneMapping = THREE.NeutralToneMapping;
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.type = THREE.PCFShadowMap;
  renderizador.shadowMap.autoUpdate = false; // só refaz a sombra quando algo abre

  const acabamento = new Acabamento(renderizador);
  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(LENTE, 1, 0.5, 60);
  cena.environment = criarAmbiente(renderizador).texture;
  cena.environmentIntensity = 0.55;
  const sol = new THREE.DirectionalLight("#fff0da", 2.3);
  sol.position.set(-3, 4.8, 5.2);
  sol.target.position.set(0, 1, 0.6);
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar(acabamento.sombra);
  sol.shadow.radius = 6;
  sol.shadow.normalBias = 0.014;
  Object.assign(sol.shadow.camera, { left: -3.4, right: 3.4, top: 3, bottom: -2.6, near: 1, far: 13 });
  cena.add(sol, sol.target);

  // Parede e piso enormes: por mais que se gire, a borda não aparece
  const parede = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshStandardMaterial({ roughness: 0.95 }));
  parede.position.set(0, 15, -0.002);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ map: texturaDePiso(), roughness: 0.7 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.set(0, 0, 20);
  parede.receiveShadow = piso.receiveShadow = true;
  cena.add(parede, piso);

  const materiais = materiaisDasIdeias(), prontos = new Map();
  const calmo = matchMedia("(prefers-reduced-motion: reduce)");
  let atual = null, distancia = 8, tamanho = "";
  const giro = { x: 0, v: 0 }, alto = { x: 0.2, v: 0 }, entrada = { x: 1, v: 0 };
  const alvo = { giro: 0, alto: 0.2 };
  let naMao = false, visivel = true, quadro = 0, antes = 0, relogio = 0;

  /* ---------- Ambiente e cor ---------- */

  function escolher(nome) {
    if (!prontos.has(nome)) {
      const novo = montarAmbiente(nome, materiais);
      for (const parte of novo.partes) Object.assign(parte, { x: 0, v: 0, alvo: 0, espera: 0 });
      cena.add(novo.raiz);
      prontos.set(nome, novo);
    }
    atual = prontos.get(nome);
    for (const a of prontos.values()) a.raiz.visible = a === atual;
    parede.material.color.set(atual.parede);
    for (const parte of atual.partes) { Object.assign(parte, { x: 0, v: 0, alvo: 0, espera: 0 }); parte.aplicar(parte.objeto, 0); }

    // Entra girando de leve; a primeira porta se entreabre para mostrar que dá para mexer
    alvo.giro = atual.comeca;
    alvo.alto = 0.2;
    const imediato = calmo.matches;
    Object.assign(giro, { x: imediato ? alvo.giro : alvo.giro * 2.1, v: 0 });
    Object.assign(entrada, { x: imediato ? 1 : 0.93, v: 0 });
    if (!imediato) atual.partes.forEach((parte, i) => { if (i % 3 === 0) Object.assign(parte, { alvo: 0.3, espera: 0.5 + i * 0.05, volta: 1.5 }); });
    renderizador.shadowMap.needsUpdate = true;
    aoMudar(false);
    enquadrar();
    acordar();
  }

  function pintar({ cor: tom, madeira }) {
    const { frente } = materiais, mapa = madeira ? materiais.madeira.map : null;
    if (frente.map !== mapa) { frente.map = mapa; frente.needsUpdate = true; }
    frente.color.set(madeira ? "#ffffff" : tom);
    acordar();
  }

  /* ---------- Abrir e fechar ---------- */

  const tudoAberto = () => atual.partes.every((p) => p.alvo === 1);
  function abrirTudo(abrir) {
    atual.partes.forEach((parte, i) => Object.assign(parte, { alvo: abrir ? 1 : 0, espera: calmo.matches ? 0 : i * 0.05, volta: 0 }));
    aoMudar(abrir);
    acordar();
  }

  const raio = new THREE.Raycaster(), ponto = new THREE.Vector2();
  function parteEm(e) {
    const r = canvas.getBoundingClientRect();
    ponto.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    raio.setFromCamera(ponto, camera);
    let objeto = raio.intersectObject(atual.raiz, true).find((i) => i.object.material !== materiais.brilho)?.object;
    while (objeto && !objeto.userData.parte) objeto = objeto.parent;
    return objeto?.userData.parte;
  }

  /* ---------- Mão ---------- */

  let toque = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button) return;
    toque = { x: e.clientX, y: e.clientY, giro: giro.x, alto: alto.x, andou: false, hora: e.timeStamp, ultimoX: e.clientX, rapidez: 0 };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!toque) { if (e.pointerType === "mouse") canvas.style.cursor = parteEm(e) ? "pointer" : "grab"; return; }
    if (!e.isPrimary) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    if (!toque.andou && Math.hypot(dx, dy) < 7) return;
    if (!toque.andou) { toque.andou = naMao = true; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; }
    const tempo = e.timeStamp - toque.hora;
    if (tempo > 0) toque.rapidez = toque.rapidez * 0.4 + (e.clientX - toque.ultimoX) / tempo * 0.6;
    toque.hora = e.timeStamp; toque.ultimoX = e.clientX;
    alvo.giro = limitar(toque.giro - dx * 0.006, -GIRO, GIRO);
    alvo.alto = limitar(toque.alto + dy * 0.004, ...ALTO);
    acordar();
  });
  function soltar(e) {
    if (!toque || !e.isPrimary) return;
    const { andou, rapidez, hora } = toque;
    toque = null;
    naMao = false;
    canvas.style.cursor = "";
    if (andou) {
      if (e.timeStamp - hora < 80) alvo.giro = limitar(alvo.giro - rapidez * 0.9, -GIRO, GIRO);
    } else if (e.type === "pointerup") {
      const parte = parteEm(e);
      if (parte) {
        Object.assign(parte, { alvo: parte.alvo === 1 ? 0 : 1, espera: 0, volta: 0 });
        aoMudar(tudoAberto());
      }
    }
    acordar();
  }
  canvas.addEventListener("pointerup", soltar);
  canvas.addEventListener("pointercancel", soltar);

  /* ---------- Desenho ---------- */

  /* Distância em que o ambiente inteiro cabe, mesmo visto um pouco de lado. */
  function enquadrar() {
    if (!canvas.clientWidth || !atual) return;
    const [l, a, p] = atual.espaco, tan = Math.tan(LENTE / 2 * Math.PI / 180);
    const [tx, ty] = [tan * camera.aspect * 0.96, tan * 0.94 * (1 - TOPO / canvas.clientHeight)], g = Math.abs(atual.comeca);
    distancia = 0;
    for (const x of [-l / 2, l / 2]) for (const y of [-a / 2, a / 2]) for (const z of [-p / 2, p / 2]) {
      const lado = x * Math.cos(g) - z * Math.sin(g), frente = x * Math.sin(g) + z * Math.cos(g);
      distancia = Math.max(distancia, frente + Math.abs(lado) / tx, frente + (Math.abs(y) + Math.abs(frente) * 0.12) / ty);
    }
  }

  function redimensionar() {
    const { clientWidth: l, clientHeight: a } = canvas;
    if (!l || !a || tamanho === `${l}x${a}`) return;
    tamanho = `${l}x${a}`;
    camera.aspect = l / a;
    camera.setViewOffset(l, a, 0, -TOPO / 2, l, a); // desce a imagem para livrar o topo
    acabamento.aplicarTamanho(l, a);
    enquadrar();
    desenhar();
  }

  const centro = new THREE.Vector3();
  function desenhar() {
    // Ninguém mexendo: a câmera respira de leve, para o móvel nunca parecer foto
    const respiro = calmo.matches ? 0 : Math.sin(relogio * 0.7) * 0.05;
    const g = giro.x + respiro, h = alto.x;
    centro.set(0, atual.espaco[1] / 2, atual.espaco[2] / 2);
    camera.position.set(Math.sin(g) * Math.cos(h), Math.sin(h), Math.cos(g) * Math.cos(h)).multiplyScalar(distancia / entrada.x).add(centro);
    camera.lookAt(centro);
    renderizador.render(cena, camera);
  }

  function passo(dt) {
    let mexeu = false;
    // Mola em fatias curtas: não perde o controle nem num aparelho lento
    const fatias = Math.ceil(dt / 0.012), d = dt / fatias;
    for (const parte of atual.partes) {
      if (parte.espera > 0) { parte.espera -= dt; mexeu = true; continue; }
      if (parte.volta > 0 && (parte.volta -= dt) <= 0) parte.alvo = 0;
      if (parte.x === parte.alvo && !parte.v) { mexeu ||= parte.volta > 0; continue; }
      if (calmo.matches) Object.assign(parte, { x: parte.alvo, v: 0 }); // pediu menos movimento: vai direto
      else for (let i = 0; i < fatias; i++) mola(parte, parte.alvo, d, 70, 11);
      if (parte.x < 0) { parte.x = 0; parte.v *= -0.2; } // bateu no batente
      parte.aplicar(parte.objeto, parte.x);
      renderizador.shadowMap.needsUpdate = mexeu = true;
    }
    for (let i = 0; i < fatias; i++) {
      const camera = [mola(giro, alvo.giro, d, naMao ? 420 : 46, naMao ? 40 : 11), mola(alto, alvo.alto, d, naMao ? 420 : 46, naMao ? 40 : 12), mola(entrada, 1, d, 60, 13)];
      mexeu ||= camera.some(Boolean);
    }
    if (!naMao) relogio += dt;
    return mexeu;
  }

  function animar(agora) {
    quadro = 0;
    const intervalo = agora - antes;
    antes = agora;
    if (!document.documentElement.classList.contains("trocando")) {
      const mexeu = passo(Math.min(Math.max(intervalo, 1), 50) / 1000);
      if (acabamento.medir(intervalo)) acabamento.aplicarTamanho(canvas.clientWidth, canvas.clientHeight);
      desenhar();
      if (!mexeu && calmo.matches) return; // sem animação, parado não gasta nada
    }
    acordar();
  }
  function acordar() {
    if (quadro || !visivel || document.hidden) return;
    if (performance.now() - antes > 100) antes = performance.now();
    quadro = requestAnimationFrame(animar);
  }

  pintar(cor);
  escolher(inicial);
  await renderizador.compileAsync(cena, camera); // prepara tudo antes de mostrar, sem congelar a página
  redimensionar();

  new ResizeObserver(redimensionar).observe(canvas);
  new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (visivel) acordar(); else { cancelAnimationFrame(quadro); quadro = 0; }
  }).observe(canvas);
  document.addEventListener("visibilitychange", acordar);

  /* Cópia do que está na tela. É feita logo depois de desenhar: o navegador apaga o
     canvas 3D assim que o quadro termina. */
  function fotografar() {
    desenhar();
    const copia = document.createElement("canvas");
    copia.width = canvas.width; copia.height = canvas.height;
    copia.getContext("2d").drawImage(canvas, 0, 0);
    return copia;
  }

  return { escolher, pintar, abrirTudo, fotografar };
}
