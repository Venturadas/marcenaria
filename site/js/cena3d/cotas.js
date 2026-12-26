/* ==========================================================================
   COTAS — as linhas caramelo de medida, com marcas nas pontas como uma trena.

   As pontas são pontos do espaço 3D, mas o desenho é feito numa segunda camada,
   em pixels da tela. Assim a linha tem sempre a mesma espessura e o texto fica
   nítido, perto ou longe.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";

const CARAMELO = "#d9a066", GRAFITE = "#241a14";
const ALTURA_ROTULO = 26, AFASTAMENTO = 24, MARCA = 13;

/** Afasta a linha de medida do objeto. Recebe as pontas na borda dele, em pixels, e
    devolve as pontas da cota e a direção que aponta para fora. */
export function tracarCota(a, b, centro) {
  const comp = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let fora = { x: -(b.y - a.y) / comp, y: (b.x - a.x) / comp };
  if (((a.x + b.x) / 2 - centro.x) * fora.x + ((a.y + b.y) / 2 - centro.y) * fora.y < 0) fora = { x: -fora.x, y: -fora.y };
  // Linha em pé afasta mais, porque a etiqueta é larga e encostaria no móvel.
  const longe = AFASTAMENTO + Math.abs(fora.x) * (comp > 110 ? 20 : 0);
  const levar = (p) => ({ x: p.x + fora.x * longe, y: p.y + fora.y * longe });
  return { a: levar(a), b: levar(b), fora };
}

/** 1200 → "1.200 mm" */
export const formatarMm = (v) => `${String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ".")} mm`;

export class Cotas {
  constructor() {
    this.cena = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 1, 0, 1, -1, 1); // y para baixo, como na tela
    this.quadrado = new THREE.PlaneGeometry(1, 1);
    this.itens = new Map(); // chave → { grupo, linhas, rotulo, textura, texto }
  }

  redimensionar(largura, altura, densidade) {
    this.largura = largura; this.altura = altura;
    Object.assign(this.camera, { left: 0, right: largura, top: 0, bottom: altura });
    this.camera.updateProjectionMatrix();
    if (densidade !== this.densidade) { this.densidade = densidade; this.#limpar(); }
  }

  /** medidas: [{ chave, a, b, fora, mm, forca }], com a, b e fora vindos de tracarCota. */
  atualizar(medidas) {
    const usados = new Set(), ocupados = [];
    for (const m of medidas) {
      if (m.forca < 0.01) continue;
      const item = this.#item(m.chave, formatarMm(m.mm));
      usados.add(m.chave);
      this.#desenhar(item, m, ocupados);
    }
    for (const [chave, item] of this.itens) item.grupo.visible = usados.has(chave);
    this.vazio = usados.size === 0;
  }

  #desenhar(item, { a, b, fora, forca }, ocupados) {
    const comprimento = Math.hypot(b.x - a.x, b.y - a.y);
    const dir = comprimento > 0.5 ? { x: (b.x - a.x) / comprimento, y: (b.y - a.y) / comprimento } : { x: 1, y: 0 };
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const angulo = Math.atan2(dir.y, dir.x);

    const [sombra, linha, marcaA, marcaB] = item.linhas;
    const por = (o, x, y, l, h) => { o.position.set(x, y, 0); o.rotation.z = angulo; o.scale.set(l, h, 1); };
    por(sombra, m.x, m.y, comprimento + 4, 4.5);
    por(linha, m.x, m.y, comprimento, 1.75);
    for (const [marca, s] of [[marcaA, -1], [marcaB, 1]]) {
      por(marca, m.x + dir.x * s * comprimento / 2, m.y + dir.y * s * comprimento / 2, 1.75, MARCA);
    }

    // Rótulo no meio da linha. Numa medida curta ele sai para fora, e se bater em
    // outro rótulo é empurrado mais um pouco até achar lugar livre.
    const { l, h } = item, curta = comprimento < l + 26;
    let x, y;
    for (let tentativa = 0; tentativa < 14; tentativa++) {
      const d = (curta ? 12 + Math.abs(fora.x) * l / 2 + Math.abs(fora.y) * h / 2 : 0) + tentativa * 9;
      x = Math.min(Math.max(m.x + fora.x * d, l / 2 + 6), this.largura - l / 2 - 6);
      y = Math.min(Math.max(m.y + fora.y * d, h / 2 + 6), this.altura - h / 2 - 6);
      if (!ocupados.some((o) => Math.abs(o.x - x) < (o.l + l) / 2 + 5 && Math.abs(o.y - y) < (o.h + h) / 2 + 5)) break;
    }
    ocupados.push({ x, y, l, h });
    // Encaixa o canto do rótulo em pixel inteiro: é o que mantém a letra nítida.
    const d = this.densidade, inteiro = (v, t) => (Math.round((v - t / 2) * d) + t * d / 2) / d;
    item.rotulo.position.set(inteiro(x, l), inteiro(y, h), 0.1);
    for (const o of item.grupo.children) o.material.opacity = forca * (o === sombra ? 0.45 : 1);
  }

  #item(chave, texto) {
    let item = this.itens.get(chave);
    if (!item) {
      const parte = (cor) => new THREE.Mesh(this.quadrado, new THREE.MeshBasicMaterial({
        color: cor, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
      }));
      const linhas = [parte("#24150c"), parte(CARAMELO), parte(CARAMELO), parte(CARAMELO)];
      const rotulo = parte("#ffffff");
      linhas.concat(rotulo).forEach((o, i) => { o.renderOrder = o === rotulo ? 10 : i; });
      const grupo = new THREE.Group().add(...linhas, rotulo);
      this.cena.add(grupo);
      item = { grupo, linhas, rotulo, texto: null };
      this.itens.set(chave, item);
    }
    if (item.texto !== texto) {
      const { textura, l, h } = pintarRotulo(texto, this.densidade);
      item.rotulo.material.map?.dispose();
      item.rotulo.material.map = textura;
      item.rotulo.material.needsUpdate = true;
      item.rotulo.scale.set(l, -h, 1); // a camada tem y para baixo; a textura, para cima
      Object.assign(item, { texto, l, h });
    }
    item.grupo.visible = true;
    return item;
  }

  #limpar() {
    for (const { grupo, rotulo } of this.itens.values()) {
      rotulo.material.map?.dispose();
      grupo.children.forEach((o) => o.material.dispose());
      this.cena.remove(grupo);
    }
    this.itens.clear();
  }

  destruir() { this.#limpar(); this.quadrado.dispose(); }
}

/* Etiqueta caramelo com o número, desenhada na densidade da tela. */
function pintarRotulo(texto, densidade) {
  const tela = document.createElement("canvas"), c = tela.getContext("2d");
  const fonte = '640 14px "Archivo", system-ui, sans-serif';
  c.font = fonte;
  const l = Math.ceil(c.measureText(texto).width) + 18, h = ALTURA_ROTULO;
  tela.width = Math.round(l * densidade); tela.height = Math.round(h * densidade);
  c.scale(tela.width / l, tela.height / h);
  c.fillStyle = CARAMELO;
  c.beginPath(); c.roundRect(0, 0, l, h, 4); c.fill();
  c.fillStyle = GRAFITE;
  c.font = fonte; c.textAlign = "center"; c.textBaseline = "alphabetic";
  c.fillText(texto, l / 2, h / 2 + 5);
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.generateMipmaps = false;
  textura.minFilter = textura.magFilter = THREE.LinearFilter;
  return { textura, l: tela.width / densidade, h: tela.height / densidade };
}
