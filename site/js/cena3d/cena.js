/* ==========================================================================
   CENA — junta tudo: foto → protótipo 3D → peças separadas com medidas.

   Como ler esta pasta:
     calibracao.js      de onde a foto foi tirada
     prototipo.js       desenho de cada tipo de peça (usa formas.js)
     materiais.js       laca, pedra, metal, a foto projetada e o ambiente de luz
     separacao.js       para onde e quando cada peça anda
     enquadramento.js   movimento da câmera
     palco.js           fundo e sombra no chão
     cotas.js           linhas amarelas de medida
     cena.js            este arquivo: monta, anima, responde ao toque

   Tudo depende de um único número, o progresso `p` (0 a 1). A mesma posição da
   rolagem dá sempre a mesma imagem, indo ou voltando.
   ========================================================================== */
import * as THREE from "/vendor/three/three.module.js";
import { calcularCamera } from "./calibracao.js";
import { modelarPeca } from "./prototipo.js";
import { criarUniformesComuns, criarMaterial, criarMaterialDeArestas, criarAmbiente } from "./materiais.js";
import { planejarSeparacao, suave } from "./separacao.js";
import { Enquadramento, paraCena } from "./enquadramento.js";
import { criarFundo, Chao } from "./palco.js";
import { Cotas, formatarMm } from "./cotas.js";

const DENSIDADE_MAX = 2;       // acima disso o olho não nota, mas o celular esquenta
const FOTO_MAX = 2560;         // lado maior da textura
const LIMIAR_ARRASTO = 7;      // px: menos que isso é clique
const LIMITE_GIRO = { x: 0.85, y: 0.3 };

export async function criarCena(canvas, projeto, opcoes = {}) {
  const renderizador = criarRenderizador(canvas); // sem WebGL, falha aqui
  try {
    const imagem = await carregarImagem(projeto.foto.url);
    // A fonte do site precisa estar pronta antes de virar textura nos rótulos.
    await document.fonts?.load('640 14px "Archivo"', "0123456789 mm").catch(() => {});
    const cena = new Cena(canvas, renderizador, projeto, imagem, opcoes);
    // Compila os shaders antes de mostrar, para a primeira rolagem não engasgar.
    await renderizador.compileAsync(cena.cena, cena.quadro.camera);
    cena.iniciar();
    return cena;
  } catch (erro) {
    renderizador.dispose();
    throw erro;
  }
}

function criarRenderizador(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  r.toneMapping = THREE.NeutralToneMapping; // segura o brilho sem mudar a cor da laca
  r.toneMappingExposure = 1;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.shadowMap.autoUpdate = false;           // só refazemos quando uma peça se move
  r.autoClear = false;                      // o fundo cobre a tela inteira
  return r;
}

async function carregarImagem(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const maior = Math.max(img.naturalWidth, img.naturalHeight);
  if (maior <= FOTO_MAX) return img;
  const tela = document.createElement("canvas"); // foto enorme: reduz para caber na memória
  tela.width = Math.round(img.naturalWidth * FOTO_MAX / maior);
  tela.height = Math.round(img.naturalHeight * FOTO_MAX / maior);
  tela.getContext("2d").drawImage(img, 0, 0, tela.width, tela.height);
  return tela;
}

class Cena {
  #alvo = 0; #p = 0;                         // para onde a rolagem pediu / onde estamos
  #arrastoAlvo = { x: 0, y: 0 }; #arrasto = { x: 0, y: 0 };
  #selecionada = null; #ultimaSelecionada = null; #destaque = 0;
  #quadroPedido = 0; #ultimoTempo = 0; #pronta = false; #separacaoDesenhada = -1;
  #giroPermitido = false; #rotulosAntes = "";
  #ouvintes = new AbortController();

  constructor(canvas, renderizador, projeto, imagem, opcoes) {
    Object.assign(this, { canvas, renderizador, projeto, opcoes });
    this.cena = new THREE.Scene();
    this.comuns = criarUniformesComuns();
    this.cotas = new Cotas();

    // O tamanho que vale é o da imagem carregada: já considera a foto girada do celular.
    const foto = { largura: imagem.naturalWidth || imagem.width, altura: imagem.naturalHeight || imagem.height };
    this.calibrada = calcularCamera({ cantos: projeto.cantos, medidas: projeto.medidas, foto });
    this.quadro = new Enquadramento(this.calibrada, foto, projeto.pecas, projeto.medidas);
    this.foto = foto;

    this.#prepararFoto(imagem);
    this.#montarPecas();
    this.#iluminar();

    this.fundo = criarFundo(this.comuns);
    this.chao = new Chao(this.pecas.length);
    this.cena.add(this.fundo, this.chao.grupo);

    this.movimentoReduzido = matchMedia("(prefers-reduced-motion: reduce)");
    this.#ouvir();
    this.redimensionar();
  }

  /* ---------- Montagem ---------- */

  #prepararFoto(imagem) {
    const t = new THREE.Texture(imagem);
    // NoColorSpace: o shader recebe os valores do arquivo sem conversão nenhuma.
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = Math.min(8, this.renderizador.capabilities.getMaxAnisotropy());
    t.needsUpdate = true;
    this.comuns.uFoto.value = t;

    const cor = new THREE.Color(getComputedStyle(this.canvas).getPropertyValue("--verde-fundo").trim() || "#12332c");
    const puro = cor.getRGB({}, THREE.SRGBColorSpace);
    this.comuns.uCorPalco.value.setRGB(puro.r, puro.g, puro.b, THREE.LinearSRGBColorSpace); // guarda como está
  }

  #montarPecas() {
    const { pecas, medidas } = this.projeto;
    const plano = planejarSeparacao(pecas, medidas);
    const arestas = [];

    this.pecas = pecas.map((peca, i) => {
      const uniformes = { uRecuo: { value: 0 }, uRealce: { value: 0 } };
      const grupo = new THREE.Group();
      const caixa = new THREE.Box3();
      for (const [nome, geometria] of modelarPeca(peca, pecas)) {
        const malha = new THREE.Mesh(geometria, criarMaterial(nome, peca, this.comuns, uniformes));
        malha.castShadow = malha.receiveShadow = true;
        malha.userData.item = i;
        geometria.computeBoundingBox();
        caixa.union(geometria.boundingBox);
        grupo.add(malha);
      }
      // Peça escolhida: limpa a profundidade antes dela, para aparecer inteira mesmo
      // que outra (já apagada) esteja na frente.
      grupo.children[0].onBeforeRender = () => { if (this.#selecionada === peca) this.renderizador.clearDepth(); };
      this.cena.add(grupo);
      arestas.push(...arestasDoBloco(peca));
      return {
        peca, grupo, uniformes, caixa,
        deslocamento: new THREE.Vector3(...paraCena(plano[i].deslocamento)),
        inicio: plano[i].inicio, fim: plano[i].fim,
        caixaAtual: caixa.clone(),
      };
    });

    this.montado = this.pecas.reduce((v, i) => v.union(i.caixa), new THREE.Box3());
    this.volume = this.montado.clone();
    this.comuns.uFaixa.value.set(this.montado.min.x, this.montado.max.x - this.montado.min.x);

    const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(arestas, 3));
    this.arestas = new THREE.LineSegments(g, criarMaterialDeArestas(this.comuns));
    this.arestas.frustumCulled = false;
    this.cena.add(this.arestas);
  }

  #iluminar() {
    this.ambiente = criarAmbiente(this.renderizador);
    this.cena.environment = this.ambiente.texture;
    this.cena.environmentIntensity = 0.62;

    const fim = this.pecas.reduce((v, i) => v.union(i.caixa.clone().translate(i.deslocamento)), this.montado.clone());
    const esfera = fim.getBoundingSphere(new THREE.Sphere());
    const sol = new THREE.DirectionalLight("#fff3e0", 2.1);
    sol.position.copy(esfera.center).add(new THREE.Vector3(-0.55, 0.95, 0.9).normalize().multiplyScalar(esfera.radius * 2));
    sol.target.position.copy(esfera.center);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.radius = 5;
    sol.shadow.normalBias = 0.012;
    Object.assign(sol.shadow.camera, {
      left: -esfera.radius, right: esfera.radius, top: esfera.radius, bottom: -esfera.radius,
      near: 0.1, far: esfera.radius * 4,
    });
    this.sol = sol;
    this.cena.add(sol, sol.target);
  }

  /* Mapa de profundidade visto de onde a foto foi tirada, com o móvel montado.
     É ele que diz "aqui a geladeira tapava o armário". Feito uma vez só. */
  #medirProfundidade() {
    const { foto, calibrada: c, comuns, renderizador: r } = this;
    const escala = 1280 / Math.max(foto.largura, foto.altura);
    const l = Math.round(foto.largura * escala), a = Math.round(foto.altura * escala);
    const tangente = foto.altura / 2 / c.focal;
    const [perto, longe] = comuns.uPertoLonge.value.toArray();
    const camera = new THREE.PerspectiveCamera(2 * Math.atan(tangente) * 180 / Math.PI, foto.largura / foto.altura, perto, longe);
    camera.position.copy(this.quadro.olho);
    camera.rotation.copy(this.quadro.giroFoto);
    camera.updateMatrixWorld();

    comuns.uFotoMatriz.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    comuns.uFotoOlho.value.copy(camera.position);
    camera.matrixWorld.extractBasis(comuns.uFotoX.value, comuns.uFotoY.value, comuns.uFotoZ.value);
    comuns.uFotoX.value.multiplyScalar(tangente * camera.aspect);
    comuns.uFotoY.value.multiplyScalar(tangente);
    comuns.uFotoZ.value.negate();

    this.alvoProfundidade?.dispose();
    const alvo = new THREE.WebGLRenderTarget(l, a, { depthTexture: new THREE.DepthTexture(l, a, THREE.UnsignedIntType) });
    const material = new THREE.MeshBasicMaterial();
    const visiveis = [this.fundo, this.chao.grupo, this.arestas];
    const antes = visiveis.map((o) => o.visible);
    visiveis.forEach((o) => { o.visible = false; });
    this.pecas.forEach((i) => i.grupo.position.set(0, 0, 0));
    this.cena.overrideMaterial = material;
    r.setRenderTarget(alvo);
    r.clear();
    r.render(this.cena, camera);
    r.setRenderTarget(null);
    this.cena.overrideMaterial = null;
    visiveis.forEach((o, i) => { o.visible = antes[i]; });
    material.dispose();
    comuns.uProfundidade.value = alvo.depthTexture;
    this.alvoProfundidade = alvo;
  }

  iniciar() {
    this.#medirProfundidade();
    this.#pronta = true;
    this.#separacaoDesenhada = -1;
    this.#pedirQuadro();
  }

  /* ---------- API pública ---------- */

  definirProgresso(p) {
    this.#alvo = Math.min(Math.max(Number(p) || 0, 0), 1);
    this.#pedirQuadro();
  }

  /** Aceita o id da peça ou null. Eletros não são peça de corte: viram null. */
  selecionar(pecaId) {
    const item = this.pecas.find((i) => i.peca.id === pecaId && i.peca.tipo !== "ELETRO");
    const nova = item ? item.peca : null;
    if (nova === this.#selecionada) return;
    this.#selecionada = nova;
    if (nova) this.#ultimaSelecionada = nova;
    this.pecas.forEach((i) => i.grupo.children.forEach((m, k) => {
      m.renderOrder = i.peca !== nova ? 0 : k ? 6 : 5;
    }));
    this.#pedirQuadro();
    this.opcoes.aoSelecionar?.(nova);
  }

  permitirGiro(permitido) {
    this.#giroPermitido = Boolean(permitido);
    // pan-y: o navegador continua dono da rolagem vertical; o arrasto lateral é nosso.
    this.canvas.style.touchAction = permitido ? "pan-y" : "";
    this.canvas.style.cursor = permitido ? "grab" : "";
    if (!permitido) this.#arrastoAlvo = { x: 0, y: 0 };
    this.#pedirQuadro();
  }

  redimensionar() {
    const l = this.canvas.clientWidth, a = this.canvas.clientHeight;
    if (!l || !a) return;
    const densidade = Math.min(devicePixelRatio || 1, DENSIDADE_MAX);
    this.largura = l; this.altura = a;
    this.renderizador.setPixelRatio(densidade);
    this.renderizador.setSize(l, a, false);
    this.quadro.redimensionar(l, a);
    this.cotas.redimensionar(l, a, densidade);
    this.fundo.material.uniforms.uEscala.value.copy(this.quadro.escalaFoto);
    // Desenha já: mudar o tamanho apaga o canvas e esperar um quadro piscaria.
    if (this.#pronta) this.#desenhar();
  }

  destruir() {
    this.#pronta = false;
    cancelAnimationFrame(this.#quadroPedido);
    this.#ouvintes.abort();
    this.observador.disconnect();
    for (const { grupo } of this.pecas) {
      for (const m of grupo.children) { m.geometry.dispose(); m.material.dispose(); }
    }
    for (const m of [this.arestas, this.fundo]) { m.geometry.dispose(); m.material.dispose(); }
    this.chao.destruir();
    this.cotas.destruir();
    this.comuns.uFoto.value.dispose();
    this.alvoProfundidade?.depthTexture.dispose();
    this.alvoProfundidade?.dispose();
    this.ambiente.dispose();
    this.sol.dispose();
    this.renderizador.dispose();
    this.canvas.style.touchAction = this.canvas.style.cursor = "";
  }

  /* ---------- Animação ----------
     Só há quadro novo quando algo ainda está se movendo. Parado, custo zero. */

  #pedirQuadro() {
    if (!this.#pronta || this.#quadroPedido) return;
    this.#quadroPedido = requestAnimationFrame((agora) => this.#passo(agora));
  }

  #passo(agora) {
    this.#quadroPedido = 0;
    const dt = Math.min((agora - this.#ultimoTempo) / 1000, 0.05);
    this.#ultimoTempo = agora;
    // Aproxima uma fração da distância que falta; o resultado independe da
    // velocidade da tela (60 ou 120 quadros por segundo).
    const direto = this.movimentoReduzido.matches;
    const seguir = (atual, alvo, tempo) => {
      const v = direto ? alvo : alvo + (atual - alvo) * Math.exp(-dt / tempo);
      return Math.abs(v - alvo) < 0.0002 ? alvo : v;
    };
    const alvoDestaque = this.#selecionada ? 1 : 0;
    this.#p = seguir(this.#p, this.#alvo, 0.11);
    this.#arrasto.x = seguir(this.#arrasto.x, this.#arrastoAlvo.x, 0.08);
    this.#arrasto.y = seguir(this.#arrasto.y, this.#arrastoAlvo.y, 0.08);
    this.#destaque = seguir(this.#destaque, alvoDestaque, 0.09);
    this.#desenhar();

    if (this.#p !== this.#alvo || this.#destaque !== alvoDestaque ||
      this.#arrasto.x !== this.#arrastoAlvo.x || this.#arrasto.y !== this.#arrastoAlvo.y) this.#pedirQuadro();
  }

  /* Linha do tempo: cada efeito é uma curva de p, com início e fim próprios. */
  #desenhar() {
    const p = this.#p, r = this.renderizador;
    this.comuns.uSolta.value = suave(0.08, 0.2, p);
    this.comuns.uVarredura.value = p <= 0.2 ? -1 : -0.06 + 1.12 * suave(0.2, 0.5, p);
    this.fundo.material.uniforms.uEscurecer.value = suave(0.02, 0.17, p);
    this.arestas.visible = p > 0.08 && p < 0.58;

    this.#moverPecas(Math.min(Math.max((p - 0.6) / 0.37, 0), 1));
    this.quadro.posicionar(p, this.pontosDoVolume, this.#arrasto);

    for (const i of this.pecas) {
      const escolhida = i.peca === (this.#selecionada || this.#ultimaSelecionada);
      const forca = this.#destaque * this.comuns.uSolta.value;
      i.uniformes.uRecuo.value = escolhida ? 0 : forca;
      i.uniformes.uRealce.value = escolhida ? forca : 0;
    }

    const montadoY = Math.min(0, this.montado.min.y);
    this.chao.atualizar(r, this.pecas.map((i) => i.caixaAtual), this.volume,
      Math.min(montadoY, this.volume.min.y), suave(0.1, 0.3, p));
    r.clear();
    r.render(this.cena, this.quadro.camera);

    this.#medir(p);
    if (!this.cotas.vazio) r.render(this.cotas.cena, this.cotas.camera);
  }

  #moverPecas(fase) {
    if (fase === this.#separacaoDesenhada) return;
    this.#separacaoDesenhada = fase;
    this.volume.makeEmpty();
    this.pontosDoVolume = [];
    for (const i of this.pecas) {
      i.grupo.position.copy(i.deslocamento).multiplyScalar(suave(i.inicio, i.fim, fase));
      i.caixaAtual.copy(i.caixa).translate(i.grupo.position);
      this.volume.union(i.caixaAtual);
      this.pontosDoVolume.push(...cantosDaCaixa(i.caixaAtual));
    }
    this.renderizador.shadowMap.needsUpdate = true;
  }

  /* ---------- Medidas ---------- */

  #medir(p) {
    const aparece = suave(0.44, 0.56, p), lista = [];
    const { largura, altura, profundidade } = this.projeto.medidas;
    const naTela = (v) => {
      const q = v.clone().project(this.quadro.camera);
      return { x: (q.x + 1) / 2 * this.largura, y: (1 - q.y) / 2 * this.altura };
    };
    const cotar = (prefixo, volume, base, valores, forca) => {
      if (forca < 0.01) return;
      for (const e of escolherArestas(volume, base, naTela)) {
        lista.push({ chave: `${prefixo}-${e.eixo}`, ...e, mm: valores[e.eixo], forca });
      }
    };

    // Do móvel inteiro: tamanho de referência, encostado no volume atual.
    const ref = new THREE.Box3(new THREE.Vector3(...paraCena([0, 0, profundidade])), new THREE.Vector3(...paraCena([largura, altura, 0])));
    cotar("geral", this.volume, ref, [largura, altura, profundidade], aparece * (1 - this.#destaque));

    // Da peça escolhida: na própria peça, onde ela estiver.
    const item = this.pecas.find((i) => i.peca === (this.#selecionada || this.#ultimaSelecionada));
    if (item && this.#destaque > 0.01) {
      const q = item.peca, d = item.grupo.position;
      const caixa = new THREE.Box3(new THREE.Vector3(...paraCena([q.x, q.y, q.z + q.profundidade])),
        new THREE.Vector3(...paraCena([q.x + q.largura, q.y + q.altura, q.z]))).translate(d);
      cotar("peca", caixa, caixa, [q.largura, q.altura, q.profundidade], this.#destaque * suave(0.2, 0.4, p));
    }
    this.cotas.atualizar(lista);

    if (this.opcoes.aoMudarRotulos) {
      const visiveis = lista.filter((m) => m.forca > 0.5).map(({ chave, mm }) => ({ chave, texto: formatarMm(mm) }));
      const resumo = JSON.stringify(visiveis);
      if (resumo !== this.#rotulosAntes) { this.#rotulosAntes = resumo; this.opcoes.aoMudarRotulos(visiveis); }
    }
  }

  /* ---------- Toque e mouse ---------- */

  #ouvir() {
    const { canvas } = this, { signal } = this.#ouvintes;
    let inicio = null;

    canvas.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      inicio = { x: e.clientX, y: e.clientY, giro: { ...this.#arrastoAlvo }, arrastou: false };
    }, { signal });

    canvas.addEventListener("pointermove", (e) => {
      if (!inicio) { if (e.pointerType === "mouse") this.#mostrarCursor(e); return; }
      const dx = e.clientX - inicio.x, dy = e.clientY - inicio.y;
      if (!inicio.arrastou && Math.hypot(dx, dy) > LIMIAR_ARRASTO) {
        inicio.arrastou = true;
        if (this.#giroPermitido) { canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; }
      }
      if (!inicio.arrastou || !this.#giroPermitido) return;
      const limitar = (v, max) => Math.min(Math.max(v, -max), max);
      this.#arrastoAlvo = {
        x: limitar(inicio.giro.x - dx * 0.006, LIMITE_GIRO.x),
        // No toque o vertical pertence à rolagem da página.
        y: e.pointerType === "touch" ? inicio.giro.y : limitar(inicio.giro.y - dy * 0.004, LIMITE_GIRO.y),
      };
      this.#pedirQuadro();
    }, { signal });

    canvas.addEventListener("pointerup", (e) => {
      const clicou = inicio && !inicio.arrastou;
      inicio = null;
      canvas.style.cursor = this.#giroPermitido ? "grab" : "";
      // Antes de o protótipo existir na tela não há peça para escolher.
      if (clicou && this.#p > 0.4) this.selecionar(this.#pecaEm(e)?.id ?? null);
    }, { signal });
    canvas.addEventListener("pointercancel", () => { inicio = null; }, { signal });

    // Perda de contexto: o navegador pode tomar a placa de vídeo de volta (celular em
    // segundo plano). O three.js reenvia texturas e peças; nós refazemos os mapas.
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.#pronta = false; }, { signal });
    canvas.addEventListener("webglcontextrestored", () => {
      this.ambiente.dispose();
      this.ambiente = criarAmbiente(this.renderizador);
      this.cena.environment = this.ambiente.texture;
      this.iniciar();
    }, { signal });

    this.observador = new ResizeObserver(() => {
      if (canvas.clientWidth !== this.largura || canvas.clientHeight !== this.altura) this.redimensionar();
    });
    this.observador.observe(canvas);
  }

  #mostrarCursor(e) {
    const peca = this.#p > 0.4 ? this.#pecaEm(e) : null;
    this.canvas.style.cursor = peca && peca.tipo !== "ELETRO" ? "pointer" : this.#giroPermitido ? "grab" : "";
  }

  #pecaEm(e) {
    const q = this.canvas.getBoundingClientRect();
    const raio = new THREE.Raycaster();
    raio.setFromCamera(new THREE.Vector2((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2), this.quadro.camera);
    const acerto = raio.intersectObjects(this.pecas.map((i) => i.grupo), true)[0];
    return acerto ? this.pecas[acerto.object.userData.item].peca : null;
  }
}

/* ---------- Apoio ---------- */

function cantosDaCaixa({ min, max }) {
  const c = [];
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) c.push(new THREE.Vector3(x, y, z));
  return c;
}

/* As 12 arestas de uma peça montada, em pares de pontos. */
function arestasDoBloco(q) {
  const c = cantosDaCaixa(new THREE.Box3(new THREE.Vector3(...paraCena([q.x, q.y, q.z + q.profundidade])),
    new THREE.Vector3(...paraCena([q.x + q.largura, q.y + q.altura, q.z]))));
  // O índice do canto tem um bit por eixo; aresta = dois cantos que diferem em um bit.
  const pontos = [];
  for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) pontos.push(...c[i], ...c[i | bit]);
  return pontos;
}

/* Escolhe, para cada eixo, em qual das 4 arestas paralelas do volume a cota fica
   melhor: sempre no contorno (nunca por cima do móvel), de preferência embaixo.
   Devolve pontos na tela. `base` diz onde a medida começa e termina. */
function escolherArestas(volume, base, naTela) {
  const cantos = cantosDaCaixa(volume).map(naTela);
  const centro = {
    x: cantos.reduce((s, c) => s + c.x, 0) / 8,
    y: cantos.reduce((s, c) => s + c.y, 0) / 8,
  };
  return [0, 1, 2].map((eixo) => {
    const [u, v] = [0, 1, 2].filter((e) => e !== eixo);
    let melhor = null;
    for (const lu of ["min", "max"]) for (const lv of ["min", "max"]) {
      const ponta = (lado) => {
        const q = new THREE.Vector3();
        q.setComponent(eixo, base[lado].getComponent(eixo));
        q.setComponent(u, volume[lu].getComponent(u));
        q.setComponent(v, volume[lv].getComponent(v));
        return naTela(q);
      };
      const a = ponta("min"), b = ponta("max");
      const dx = b.x - a.x, dy = b.y - a.y, comp = Math.hypot(dx, dy) || 1;
      // Está no contorno se todos os cantos ficam do mesmo lado da linha.
      const lados = cantos.map((c) => ((c.x - a.x) * dy - (c.y - a.y) * dx) / comp);
      const atravessa = Math.min(Math.max(...lados), Math.max(...lados.map((d) => -d)));
      const embaixo = (a.y + b.y) / 2 - centro.y;
      const nota = -Math.max(atravessa, 0) * 10 + (eixo === 1 ? ((a.x + b.x) / 2 - centro.x) * -0.2 : embaixo);
      if (!melhor || nota > melhor.nota) melhor = { nota, eixo, a, b, centro };
    }
    return melhor;
  });
}
