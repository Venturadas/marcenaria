/* ==========================================================================
   CENA — da foto para a folha de projeto.

   Roteiro (progresso p, de 0 a 1):
     0.0  a foto real          0.2  vira papel e o móvel estufa para fora dele
     0.4  gira até ficar de frente, a perna do L abre     0.6  a folha é traçada
     0.8  o móvel pousa na folha com as cotas     1.0  as peças abrem e se destacam

   Como ler esta pasta:
     calibracao.js      de onde a foto foi tirada
     prototipo.js       desenho de cada tipo de peça (usa formas.js)
     materiais.js       laca, pedra, metal, a foto projetada e o ambiente de luz
     separacao.js       quanto e quando cada peça anda no final
     enquadramento.js   movimento da câmera
     palco.js           fundo marrom e a foto impressa
     leiaute.js         onde cada coisa fica na folha
     folha.js           o papel, o traço, as cotas gerais e a legenda
     cotas.js           cotas da peça selecionada
     acabamento.js      qualidade da imagem conforme o aparelho e o momento

   A mesma posição da rolagem dá sempre a mesma imagem, indo ou voltando.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";
import { calcularCamera } from "./calibracao.js";
import { modelarPeca, donaDaCor } from "./prototipo.js";
import { criarUniformesComuns, criarMaterial, criarMaterialDeArestas, criarAmbiente } from "./materiais.js";
import { planejarSeparacao, suave } from "./separacao.js";
import { Enquadramento, limitar, paraCena } from "./enquadramento.js";
import { criarFundo, FotoImpressa } from "./palco.js";
import { diagramar } from "./leiaute.js";
import { Folha, juntar, plantaDoProjeto } from "./folha.js";
import { Acabamento } from "./acabamento.js";
import { Cotas, formatarMm, tracarCota } from "./cotas.js";

const PAPEL_APAGADO = new THREE.Color().setRGB(0.84, 0.88, 0.86, THREE.LinearSRGBColorSpace);
const FOTO_MAX = 3072;         // lado maior da textura
const LIMIAR_ARRASTO = 7;      // px: menos que isso é clique
const LIMITE_GIRO = { x: 0.95, y: 0.42 }; // radianos; mais que isso mostraria as costas da folha
const EMBALO = 260;            // ms de movimento que o giro ainda anda depois de solto
const RESPIRO = 1.1;           // metros entre a folha e o móvel antes de ele pousar

/** opcoes: aoSelecionar(peca|null), aoMudarRotulos([{chave, texto}]). */
export async function criarCena(canvas, projeto, opcoes = {}) {
  const renderizador = criarRenderizador(canvas); // sem WebGL, falha aqui
  try {
    const imagem = await carregarImagem(enderecoNoSite(projeto.foto.url), renderizador.capabilities.maxTextureSize);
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
  r.toneMapping = THREE.NoToneMapping;      // o ajuste de tons é feito em materiais.js
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.shadowMap.autoUpdate = false;           // só refazemos quando uma peça se move
  r.autoClear = false;                      // o fundo cobre a tela inteira
  return r;
}

/* "/imagens/nome-da-foto" no cadastro quer dizer "a partir da raiz do SITE", que pode estar
   numa subpasta do servidor. Este arquivo mora em js/cena3d/, dois níveis abaixo dela. */
const RAIZ_DO_SITE = new URL("../../", import.meta.url);
const enderecoNoSite = (url) => new URL(url.replace(/^\/+/, ""), RAIZ_DO_SITE).href;

async function carregarImagem(url, limiteDaPlaca) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const maior = Math.max(img.naturalWidth, img.naturalHeight);
  const teto = Math.min(FOTO_MAX, limiteDaPlaca);
  if (maior <= teto) return img;
  const tela = document.createElement("canvas"); // foto enorme: reduz para caber na memória
  tela.width = Math.round(img.naturalWidth * teto / maior);
  tela.height = Math.round(img.naturalHeight * teto / maior);
  tela.getContext("2d").drawImage(img, 0, 0, tela.width, tela.height);
  return tela;
}

class Cena {
  #alvo = 0; #p = 0;                         // para onde a rolagem pediu / onde estamos
  #arrastoAlvo = { x: 0, y: 0 }; #arrasto = { x: 0, y: 0 };
  #selecionada = null; #ultimaSelecionada = null; #destaque = 0;
  #quadroPedido = 0; #ultimoTempo = 0; #emMovimento = false; #pronta = false; 
  #giroPermitido = false; #rotulosAntes = "";
  #lugarDasPecas = "";
  #naMao = false; #visivel = true; #folego = 0; #relogio = 0; // balanço quando ninguém mexe
  #ouvintes = new AbortController();

  constructor(canvas, renderizador, projeto, imagem, opcoes) {
    Object.assign(this, { canvas, renderizador, projeto, opcoes });
    this.cena = new THREE.Scene();
    this.comuns = criarUniformesComuns();
    this.cotas = new Cotas();

    // O tamanho que vale é o da imagem carregada: já considera a foto girada do celular.
    const foto = { largura: imagem.naturalWidth || imagem.width, altura: imagem.naturalHeight || imagem.height };
    this.calibrada = calcularCamera({ cantos: projeto.cantos, medidas: projeto.medidas, foto });
    const { largura, altura, profundidade } = projeto.medidas;
    this.quadro = new Enquadramento(this.calibrada, foto, new THREE.Vector3(...paraCena([largura / 2, altura / 2, profundidade / 2])));
    this.foto = foto;

    this.#prepararFoto(imagem);
    this.#montarPecas();
    this.#iluminar();

    this.acabamento = new Acabamento(renderizador);
    this.sol.shadow.mapSize.setScalar(this.acabamento.sombra);
    this.fundo = criarFundo(this.comuns.uCorPalco.value);

    // O papel da foto fica logo atrás do ponto mais distante do móvel.
    const frente = new THREE.Vector3(0, 0, -1).applyEuler(this.quadro.giroFoto);
    const distancias = cantosDaCaixa(this.montado).map((c) => c.sub(this.quadro.olho).dot(frente));
    this.comuns.uPapel.value = Math.max(...distancias) + 0.12;
    this.impressa = new FotoImpressa(this.comuns, this.quadro, this.comuns.uPapel.value);
    this.cena.add(this.fundo, this.impressa.grupo);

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

    const cor = new THREE.Color(getComputedStyle(this.canvas).getPropertyValue("--cafe").trim() || "#2f211a");
    const puro = cor.getRGB({}, THREE.SRGBColorSpace);
    this.comuns.uCorPalco.value.setRGB(puro.r, puro.g, puro.b, THREE.LinearSRGBColorSpace); // guarda como está
  }

  #montarPecas() {
    const { pecas, medidas } = this.projeto;
    // Eixo em que a perna do L abre. O lado depende de para onde ela olha hoje.
    const perna = pecas.filter((q) => q.perna);
    if (perna.length) {
      const meio = media(perna.map((q) => q.x + q.largura / 2));
      this.dobra = {
        lado: meio > medidas.largura / 2 ? 1 : -1,
        eixo: new THREE.Vector3(...paraCena([this.projeto.dobra?.x ?? Math.min(...perna.map((q) => q.x)), 0, this.projeto.dobra?.z ?? 0])),
      };
    }

    const plano = planejarSeparacao(pecas);
    const arestas = { corpo: [], perna: [] };

    this.pecas = pecas.map((peca, i) => {
      const uniformes = { uRecuo: { value: 0 }, uRealce: { value: 0 } };
      const grupo = new THREE.Group();
      grupo.matrixAutoUpdate = false; // a posição vem pronta de #moverPecas
      const caixa = new THREE.Box3();
      for (const [nome, geometria] of modelarPeca(peca, pecas)) {
        const malha = new THREE.Mesh(geometria, criarMaterial(nome, donaDaCor(nome, peca, pecas), this.comuns, uniformes));
        malha.castShadow = malha.receiveShadow = true;
        malha.userData.item = i;
        malha.frustumCulled = false; // o relevo muda a forma no shader, fora desta conta
        geometria.computeBoundingBox();
        caixa.union(geometria.boundingBox);
        grupo.add(malha);
      }
      // Peça escolhida: limpa a profundidade antes dela, para aparecer inteira mesmo
      // que outra (já apagada) esteja na frente.
      grupo.children[0].onBeforeRender = () => { if (this.#selecionada === peca) this.renderizador.clearDepth(); };
      this.cena.add(grupo);
      arestas[peca.perna ? "perna" : "corpo"].push(...arestasDoBloco(peca));
      return { peca, grupo, uniformes, caixa, ...plano[i], ...eixosDaPeca(peca, plano[i].giro, this.dobra?.lado) };
    });

    this.montado = this.pecas.reduce((v, i) => v.union(i.caixa), new THREE.Box3());
    this.comuns.uFaixa.value.set(this.montado.min.x, this.montado.max.x - this.montado.min.x);

    this.arestas = new THREE.Group();
    for (const [nome, pontos] of Object.entries(arestas)) {
      const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pontos, 3));
      const linhas = new THREE.LineSegments(g, criarMaterialDeArestas(this.comuns));
      linhas.frustumCulled = false; linhas.matrixAutoUpdate = false; linhas.name = nome;
      this.arestas.add(linhas);
    }
    this.cena.add(this.arestas);
  }

  #iluminar() {
    this.ambiente = criarAmbiente(this.renderizador);
    this.cena.environment = this.ambiente.texture;
    this.cena.environmentIntensity = 0.56;

    const sol = new THREE.DirectionalLight("#fff8ee", 1.75);
    sol.castShadow = true;
    sol.shadow.radius = 9;
    sol.shadow.normalBias = 0.012;
    this.sol = sol;
    this.cena.add(sol, sol.target);
  }

  /* A luz cobre exatamente a cena final, para a sombra não gastar resolução à toa. */
  #apontarLuz(pontos) {
    const { center, radius } = new THREE.Box3().setFromPoints(pontos).getBoundingSphere(new THREE.Sphere());
    const { sol } = this;
    sol.position.copy(center).add(new THREE.Vector3(-0.3, 0.5, 1).normalize().multiplyScalar(radius * 2));
    sol.target.position.copy(center);
    Object.assign(sol.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.1, far: radius * 4 });
    sol.shadow.camera.updateProjectionMatrix();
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
    const visiveis = [this.fundo, this.impressa.grupo, this.arestas, this.folha.grupo,
      ...this.pecas.flatMap((i) => i.grupo.children.filter((m) => m.material.defines.SEM_FOTO !== undefined))];
    const antes = visiveis.map((o) => o.visible);
    visiveis.forEach((o) => { o.visible = false; });
    this.pecas.forEach((i) => { i.grupo.matrix.identity(); i.grupo.matrixWorldNeedsUpdate = true; });
    this.#lugarDasPecas = ""; // as peças saíram do lugar: recoloca no próximo quadro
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
    this.#pedirQuadro();
  }

  /* ---------- API pública ---------- */

  /** Volta o móvel de frente, macio. Usado ao trocar de vista. */
  endireitar() { this.#arrastoAlvo = { x: 0, y: 0 }; this.#pedirQuadro(); }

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
    this.largura = l; this.altura = a;
    this.acabamento.aplicarTamanho(l, a);
    this.quadro.redimensionar(l, a);
    this.cotas.redimensionar(l, a, 2); // rótulos sempre nítidos
    this.#montarFolha();
    // Desenha já: mudar o tamanho apaga o canvas e esperar um quadro piscaria.
    if (this.#pronta) this.#desenhar();
  }

  /* A folha depende do formato da tela (deitada ou em pé) e do tamanho da letra, então
     é refeita quando a tela muda. As poses da câmera vêm em seguida. */
  #montarFolha() {
    const { projeto, impressa, foto } = this;
    this.destinoPerna = { x: 0, y: 0 };
    this.#lugarDasPecas = ""; // o lugar da perna muda junto com a folha
    const vista = (i) => {
      const c = blocoDaPeca(i.peca).applyMatrix4(this.#matrizDaPeca(i, 1, 0));
      return { peca: i.peca, x0: c.min.x * 1000, x1: c.max.x * 1000, y0: c.min.y * 1000, y1: c.max.y * 1000 };
    };
    const vistas = this.pecas.map(vista);
    const corpo = juntar(vistas.filter((v) => !v.peca.perna));
    const torneira = this.pecas.find((i) => i.peca.detalhe === "CUBA");
    if (torneira) corpo.y1 = Math.max(corpo.y1, torneira.caixa.max.y * 1000);
    const perna = this.dobra ? juntar(vistas.filter((v) => v.peca.perna)) : null;
    const planta = plantaDoProjeto(projeto.pecas);
    const d = diagramar({
      corpo, perna, planta: { l: planta.x1 - planta.x0, a: planta.z1 - planta.z0 },
      proporcaoFoto: foto.largura / foto.altura, tela: this,
    });
    if (perna) this.destinoPerna = { x: (d.perna.x - perna.x0) / 1000, y: (d.perna.y - perna.y0) / 1000 };

    if (this.folha) { this.cena.remove(this.folha.grupo); this.folha.destruir(); }
    const pixelsPorMm = Math.min(this.largura / (d.papel.x1 - d.papel.x0), this.altura / (d.papel.y1 - d.papel.y0));
    this.folha = new Folha({
      d, projeto, vistas: this.pecas.map(vista),
      densidadeTexto: pixelsPorMm * 2,
    });
    this.cena.add(this.folha.grupo);
    this.zFolha = this.montado.min.z - 0.012;
    this.lugarDaFoto = { posicao: new THREE.Vector3(d.foto.x / 1000, d.foto.y / 1000, 0.012), altura: d.foto.altura / 1000 };

    const pontos = (abrir, separar) => this.pecas.flatMap((i) =>
      cantosDaCaixa(i.caixa).map((c) => c.applyMatrix4(this.#matrizDaPeca(i, abrir, separar))));
    const montado = pontos(0, 0), aberto = pontos(1, 0), separado = pontos(1, 1);
    const papel = this.folha.cantos(this.zFolha);
    this.quadro.definirPoses([
      { quando: 0.2, daFoto: 0.72, emVolta: 0, deCima: 6, lente: 40, cantos: impressa.cantos(), folga: 0.07 },
      { quando: 0.33, daFoto: 0.38, emVolta: -10, deCima: 7, lente: 30, cantos: [...impressa.cantos(), ...montado], folga: 0.04 },
      { quando: 0.47, emVolta: -9, deCima: 5, lente: 24, cantos: aberto, folga: 0.09 },
      { quando: 0.63, emVolta: -19, deCima: 9, lente: 21, cantos: [...this.folha.cantos(this.zFolha - RESPIRO), ...aberto], folga: 0.02 },
      { quando: 0.8, emVolta: -4, deCima: 2.5, lente: 13, cantos: papel, folga: 0.02 },
      { quando: 1, emVolta: -12, deCima: 3, lente: 15, cantos: [...papel, ...separado], folga: 0.045 },
    ]);
    this.#apontarLuz([...papel, ...separado]);
  }

  destruir() {
    this.#pronta = false;
    cancelAnimationFrame(this.#quadroPedido);
    this.#ouvintes.abort();
    this.observador.disconnect();
    this.vigia.disconnect();
    for (const { grupo } of this.pecas) {
      for (const m of grupo.children) { m.geometry.dispose(); m.material.dispose(); }
    }
    for (const m of [...this.arestas.children, this.fundo]) { m.geometry.dispose(); m.material.dispose(); }
    this.impressa.destruir();
    this.folha.destruir();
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
     Só há quadro novo quando algo está se movendo e à vista. Na foto ou fora da tela,
     custo zero. */

  #pedirQuadro() {
    if (!this.#pronta || this.#quadroPedido) return;
    this.#quadroPedido = requestAnimationFrame((agora) => this.#passo(agora));
  }

  #passo(agora) {
    this.#quadroPedido = 0;
    const intervalo = agora - this.#ultimoTempo;
    const dt = Math.min(intervalo / 1000, 0.05);
    this.#ultimoTempo = agora;
    // Aproxima uma fração da distância que falta; o resultado independe da
    // velocidade da tela (30, 60 ou 120 quadros por segundo).
    const direto = this.movimentoReduzido.matches;
    const seguir = (atual, alvo, tempo) => {
      const v = direto ? alvo : alvo + (atual - alvo) * Math.exp(-dt / tempo);
      return Math.abs(v - alvo) < 0.0002 ? alvo : v;
    };
    const alvoDestaque = this.#selecionada ? 1 : 0;
    this.#p = seguir(this.#p, this.#alvo, 0.11);
    const giroAlvo = this.#arrastoAlvo;
    // Solto, o giro continua e para macio; na mão, acompanha o dedo de perto
    const peso = this.#naMao ? 0.05 : 0.28;
    this.#arrasto.x = seguir(this.#arrasto.x, giroAlvo.x, peso);
    this.#arrasto.y = seguir(this.#arrasto.y, giroAlvo.y, peso);
    this.#destaque = seguir(this.#destaque, alvoDestaque, 0.09);

    // Balanço: fora da foto, o móvel nunca fica duro. Some enquanto a mão está nele.
    const balanca = !direto && this.#visivel && this.#alvo > 0.4;
    this.#folego = seguir(this.#folego, balanca && !this.#naMao && !this.#selecionada ? 1 : 0, 0.6);
    this.#relogio += dt;

    if (this.#emMovimento && this.acabamento.medir(intervalo)) this.acabamento.aplicarTamanho(this.largura, this.altura);
    this.#desenhar();
    this.#emMovimento = balanca || this.#folego > 0 || this.#p !== this.#alvo || this.#destaque !== alvoDestaque ||
      this.#arrasto.x !== giroAlvo.x || this.#arrasto.y !== giroAlvo.y;
    if (this.#emMovimento) this.#pedirQuadro();
  }

  /* Linha do tempo: cada efeito é uma curva de p, com início e fim próprios. */
  #desenhar() {
    const p = this.#p, u = this.comuns;
    // Da foto ao papel, e do papel ao volume.
    this.fundo.material.uniforms.uLuz.value = suave(0.02, 0.2, p);
    u.uSolta.value = suave(0.02, 0.16, p);
    u.uRelevo.value = 0.02 + 0.98 * suave(0.1, 0.31, p);
    u.uCresce.value = 3 * suave(0.12, 0.26, p);
    u.uVarredura.value = p <= 0.26 ? -1 : -0.06 + 1.12 * suave(0.26, 0.47, p);
    this.arestas.visible = p > 0.26 && p < 0.55;
    this.impressa.atualizar({
      margem: suave(0.005, 0.1, p),
      esmaecer: suave(0.12, 0.3, p) * (1 - suave(0.46, 0.58, p)),
      voo: suave(0.42, 0.62, p),
      destino: this.#fotoNaFolha(p),
    });

    // Folha: sobe, é traçada, recebe o móvel.
    this.folha.atualizar({
      subir: suave(0.45, 0.62, p), z: this.#zDaFolha(p),
      traco: suave(0.54, 0.79, p), texto: suave(0.7, 0.8, p),
      etiquetas: suave(0.7, 0.8, p) * (1 - this.#destaque), // saem para as da peça escolhida
      sombra: suave(0.56, 0.72, p),
    });
    this.#moverPecas(suave(0.31, 0.47, p), limitar(Math.max(0, (p - 0.82) / 0.17), 1));
    const solto = suave(0.35, 0.5, p);
    const balanco = this.#folego * 0.075;
    this.quadro.posicionar(p, {
      x: (elastico(this.#arrasto.x, LIMITE_GIRO.x) + Math.sin(this.#relogio * 0.8) * balanco) * solto,
      y: (elastico(this.#arrasto.y, LIMITE_GIRO.y) + Math.sin(this.#relogio * 0.55) * balanco * 0.4) * solto,
    });

    // Seleção: as outras peças clareiam até quase sumir no papel, ou no palco escuro.
    u.uCorRecuo.value.copy(u.uCorPalco.value).lerp(PAPEL_APAGADO, suave(0.5, 0.62, p));
    for (const i of this.pecas) {
      const escolhida = i.peca === (this.#selecionada || this.#ultimaSelecionada);
      const forca = this.#destaque * u.uSolta.value;
      i.uniformes.uRecuo.value = escolhida ? 0 : forca;
      i.uniformes.uRealce.value = escolhida ? forca : 0;
    }

    this.renderizador.clear();
    this.renderizador.render(this.cena, this.quadro.camera);
    this.#medir(p);
    if (!this.cotas.vazio) this.renderizador.render(this.cotas.cena, this.cotas.camera);
  }

  /* A folha nasce afastada, para se ver o traço, e encosta no móvel quando ele "pousa". */
  #zDaFolha(p) { return this.zFolha - RESPIRO * (1 - suave(0.64, 0.79, p)); }

  /* Lugar da foto presa, acompanhando a folha. */
  #fotoNaFolha(p) {
    const { posicao, altura } = this.lugarDaFoto;
    return { altura, posicao: posicao.clone().add(new THREE.Vector3(0, 0, this.#zDaFolha(p))) };
  }

  /* Posição de uma peça: abrir = quanto a perna do L já girou; separar = quanto ela já
     se destacou. Primeiro o movimento próprio, depois o da perna inteira. */
  #matrizDaPeca(i, abrir, separar) {
    const s = suave(i.inicio, i.fim, separar);
    const t = s + 1.8 * s * s * (1 - s); // passa um pouquinho do ponto e volta, como peça solta na mão
    const m = new THREE.Matrix4();
    if (i.peca.perna) m.copy(this.#matrizDaPerna(abrir));
    if (t === 0) return m;
    const andar = i.frente.clone().multiplyScalar(i.avanco / 1000 * t).setY(i.sobe / 1000 * t);
    m.multiply(new THREE.Matrix4().makeTranslation(andar));
    if (i.giro) {
      m.multiply(new THREE.Matrix4().makeTranslation(i.dobradica))
        .multiply(new THREE.Matrix4().makeRotationY(i.giro * t))
        .multiply(new THREE.Matrix4().makeTranslation(i.dobradica.clone().negate()));
    }
    return m;
  }

  #matrizDaPerna(abrir) {
    const { eixo, lado } = this.dobra, { x, y } = this.destinoPerna;
    return new THREE.Matrix4().makeTranslation(x * abrir, y * abrir, 0)
      .multiply(new THREE.Matrix4().makeTranslation(eixo))
      .multiply(new THREE.Matrix4().makeRotationY(lado * Math.PI / 2 * abrir))
      .multiply(new THREE.Matrix4().makeTranslation(eixo.clone().negate()));
  }

  #moverPecas(abrir, separar) {
    // Refazer a sombra custa caro: só quando alguma peça saiu do lugar.
    const chave = `${abrir}|${separar}`;
    if (chave === this.#lugarDasPecas) return;
    this.#lugarDasPecas = chave;
    for (const i of this.pecas) {
      i.grupo.matrix.copy(this.#matrizDaPeca(i, abrir, separar));
      i.grupo.matrixWorldNeedsUpdate = true;
    }
    for (const a of this.arestas.children) {
      if (a.name === "perna" && this.dobra) { a.matrix.copy(this.#matrizDaPerna(abrir)); a.matrixWorldNeedsUpdate = true; }
    }
    this.renderizador.shadowMap.needsUpdate = true;
  }

  /* ---------- Medidas ---------- */

  /* As cotas gerais são da folha. Aqui ficam só as da peça escolhida: L, A e P nela mesma. */
  #medir(p) {
    const lista = [];
    const item = this.pecas.find((i) => i.peca === (this.#selecionada || this.#ultimaSelecionada));
    const forca = this.#destaque * suave(0.4, 0.5, p);
    if (item && forca > 0.01) {
      const naTela = (v) => {
        const q = v.applyMatrix4(item.grupo.matrix).project(this.quadro.camera);
        return { x: (q.x + 1) / 2 * this.largura, y: (1 - q.y) / 2 * this.altura };
      };
      const { peca } = item, valores = [peca.largura, peca.altura, peca.profundidade];
      for (const e of escolherArestas(blocoDaPeca(peca), naTela)) {
        lista.push({ chave: `peca-${e.eixo}`, ...e, mm: valores[e.eixo], forca });
      }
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
      inicio = { x: e.clientX, y: e.clientY, giro: { ...this.#arrasto }, arrastou: false, rastro: [] };
    }, { signal });

    canvas.addEventListener("pointermove", (e) => {
      if (!inicio) { if (e.pointerType === "mouse") this.#mostrarCursor(e); return; }
      const dx = e.clientX - inicio.x, dy = e.clientY - inicio.y;
      if (!inicio.arrastou && Math.hypot(dx, dy) > LIMIAR_ARRASTO) {
        inicio.arrastou = true;
        this.#naMao = this.#giroPermitido;
        if (this.#giroPermitido) { canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; }
      }
      if (!inicio.arrastou || !this.#giroPermitido) return;
      // No toque, começar para cima ou para baixo rola a página (o navegador nem nos
      // avisa). Começou de lado, o dedo gira o móvel para qualquer direção.
      this.#arrastoAlvo = { x: inicio.giro.x - dx * 0.0075, y: inicio.giro.y - dy * 0.005 };
      inicio.rastro = [...inicio.rastro.slice(-4), { ...this.#arrastoAlvo, hora: e.timeStamp }];
      this.#pedirQuadro();
    }, { signal });

    canvas.addEventListener("pointerup", (e) => {
      const clicou = inicio && !inicio.arrastou;
      if (inicio?.arrastou) this.#soltar(inicio.rastro, e.timeStamp);
      inicio = null;
      canvas.style.cursor = this.#giroPermitido ? "grab" : "";
      // Antes de o protótipo existir na tela não há peça para escolher.
      if (clicou && this.#p > 0.4) this.selecionar(this.#pecaEm(e)?.id ?? null);
    }, { signal });
    canvas.addEventListener("pointercancel", (e) => {
      if (inicio?.arrastou) this.#soltar([], e.timeStamp);
      inicio = null;
    }, { signal });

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
    this.vigia = new IntersectionObserver(([e]) => { this.#visivel = e.isIntersecting; this.#pedirQuadro(); });
    this.vigia.observe(canvas);
  }

  /* Soltou: o giro segue no embalo que a mão deu, sem passar do limite. */
  #soltar(rastro, hora) {
    this.#naMao = false;
    const a = rastro[0], b = rastro.at(-1);
    const embalo = a && b.hora > a.hora && hora - b.hora < 80 ? EMBALO / (b.hora - a.hora) : 0;
    for (const eixo of ["x", "y"]) {
      const destino = this.#arrastoAlvo[eixo] + (embalo ? (b[eixo] - a[eixo]) * embalo : 0);
      this.#arrastoAlvo[eixo] = limitar(destino, LIMITE_GIRO[eixo]);
    }
    this.#pedirQuadro();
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

/* A peça como bloco simples, nas medidas do cadastro, em metros. */
const blocoDaPeca = (q) => new THREE.Box3(
  new THREE.Vector3(...paraCena([q.x, q.y, q.z + q.profundidade])),
  new THREE.Vector3(...paraCena([q.x + q.largura, q.y + q.altura, q.z])));

/* Direção para onde a peça olha e a linha da dobradiça, no móvel montado. `lado` diz
   de que lado do corpo está a perna do L: 1 = direita, e então ela olha para a esquerda. */
function eixosDaPeca(q, giro, lado) {
  if (!q.perna) {
    const x = giro > 0 ? q.x + q.largura : q.x;
    return { frente: new THREE.Vector3(0, 0, 1), dobradica: new THREE.Vector3(...paraCena([x, 0, q.z + q.profundidade])) };
  }
  const x = lado > 0 ? q.x + q.largura : q.x, z = (giro > 0) === (lado > 0) ? q.z : q.z + q.profundidade;
  return { frente: new THREE.Vector3(-lado, 0, 0), dobradica: new THREE.Vector3(...paraCena([x, 0, z])) };
}

/* As 12 arestas de uma peça montada, em pares de pontos. */
function arestasDoBloco(q) {
  const c = cantosDaCaixa(blocoDaPeca(q));
  // O índice do canto tem um bit por eixo; aresta = dois cantos que diferem em um bit.
  const pontos = [];
  for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) pontos.push(...c[i], ...c[i | bit]);
  return pontos;
}

/* Escolhe, para cada eixo, em qual das 4 arestas paralelas do bloco a cota fica melhor:
   onde a linha não passe por cima da peça nem de outra cota, de preferência embaixo. */
function escolherArestas(bloco, naTela) {
  const cantos = cantosDaCaixa(bloco).map(naTela), silhueta = contorno(cantos);
  const centro = { x: media(cantos.map((c) => c.x)), y: media(cantos.map((c) => c.y)) };
  const tracadas = [];
  return [0, 1, 2].map((eixo) => {
    const [u, v] = [0, 1, 2].filter((e) => e !== eixo);
    let melhor = null;
    for (const lu of ["min", "max"]) for (const lv of ["min", "max"]) {
      const ponta = (lado) => {
        const q = new THREE.Vector3();
        q.setComponent(eixo, bloco[lado].getComponent(eixo));
        q.setComponent(u, bloco[lu].getComponent(u));
        q.setComponent(v, bloco[lv].getComponent(v));
        return naTela(q);
      };
      const linha = tracarCota(ponta("min"), ponta("max"), centro);
      const pontos = Array.from({ length: 9 }, (_, i) => (
        { x: linha.a.x + (linha.b.x - linha.a.x) * i / 8, y: linha.a.y + (linha.b.y - linha.a.y) * i / 8 }));
      const ruins = pontos.filter((q) => estaDentro(q, silhueta) || tracadas.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 24)).length;
      const lado = eixo === 1 ? (centro.x - linha.a.x) * 0.2 : linha.a.y + linha.b.y - 2 * centro.y;
      const nota = lado - ruins * 600;
      if (!melhor || nota > melhor.nota) melhor = { nota, eixo, pontos, ...linha };
    }
    tracadas.push(...melhor.pontos);
    return melhor;
  });
}

/* Vai firme no começo e endurece perto do limite, como um elástico. */
const elastico = (v, max) => max * Math.tanh(v / max);

const media = (v) => v.reduce((s, n) => s + n, 0) / v.length;

/* Contorno convexo de um grupo de pontos (algoritmo da cadeia monótona). */
function contorno(pontos) {
  const p = [...pontos].sort((a, b) => a.x - b.x || a.y - b.y);
  const metade = (lista) => {
    const c = [];
    for (const q of lista) {
      while (c.length > 1 && vira(c[c.length - 2], c[c.length - 1], q) <= 0) c.pop();
      c.push(q);
    }
    c.pop();
    return c;
  };
  return [...metade(p), ...metade(p.reverse())];
}
const vira = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const estaDentro = (q, c) => c.every((a, i) => vira(a, c[(i + 1) % c.length], q) >= 0);
