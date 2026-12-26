/* ==========================================================================
   FOLHA — o projeto técnico em papel: elevação, planta, cotas e legenda.

   O papel é uma malha que pode curvar. As linhas são tiras finas de geometria, e
   não uma imagem, por dois motivos: ficam nítidas em qualquer zoom e cada ponto
   guarda sua "ordem", o que permite traçar o desenho aos poucos.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";
import { formatarMm } from "./cotas.js";
import { dobradicaNaDireita } from "./separacao.js";
import { ANTES_DAS_PECAS, criarSombraDePapel } from "./palco.js";

const GRAFITE = [0.13, 0.2, 0.18], CINZA = [0.5, 0.58, 0.55], AMARELO = [0.965, 0.776, 0.106];

export class Folha {
  /** d: resultado de diagramar. vistas: peças já projetadas de frente. */
  constructor({ d, vistas, projeto, densidadeTexto }) {
    this.d = d;
    this.uniformes = {
      uCurva: { value: 1 }, uTraco: { value: 0 }, uTexto: { value: 0 }, uEtiqueta: { value: 0 },
    };
    this.grupo = new THREE.Group();
    this.linhas = []; this.textos = [];

    this.#papel();
    this.#elevacoes(vistas);
    if (d.planta) this.#planta(projeto);
    this.#cotas(vistas, projeto);
    this.#legenda(projeto);
    this.#gerarLinhas();
    this.textos.forEach((t) => this.#gerarTexto(t, densidadeTexto));
  }

  /* ---------- Papel ---------- */
  #papel() {
    const { x0, x1, y0, y1 } = this.d.papel, l = (x1 - x0) / 1000, a = (y1 - y0) / 1000;
    this.largura = l; this.altura = a;
    const centro = new THREE.Vector3((x0 + x1) / 2000, (y0 + y1) / 2000, 0);
    const uniforms = {
      ...this.uniformes,
      uTam: { value: new THREE.Vector2(l, a) },
      uCentro: { value: new THREE.Vector2(centro.x, centro.y) },
      uMoldura: { value: this.d.moldura / 1000 },
    };
    const curvar = /* glsl */`
      uniform float uCurva, uMoldura; uniform vec2 uTam; varying vec2 vUv; varying vec3 vPos;
      void main() {
        vUv = uv; vec3 p = position;
        // Ao entrar, o alto da folha vem enrolado para trás e vai se assentando.
        p.z -= uCurva * uTam.y * 0.55 * uv.y * uv.y;
        // Um canto fica sempre um pouco levantado, como papel que saiu do rolo.
        float canto = max(0.0, 1.0 - length((vec2(1.0, 0.0) - uv) * uTam) / (uMoldura * 2.6));
        p.z += canto * canto * uMoldura * 0.9;
        vPos = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
      }`;
    const papel = new THREE.Mesh(new THREE.PlaneGeometry(l, a, 40, 40), new THREE.ShaderMaterial({
      uniforms, side: THREE.DoubleSide, vertexShader: curvar,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying vec3 vPos; uniform vec2 uTam, uCentro; uniform float uMoldura;
        float malha(vec2 p, float passo) { // linhas finas a cada "passo", sem serrilhar
          vec2 d = abs(fract(p / passo - 0.5) - 0.5) * passo, w = fwidth(p);
          vec2 linha = 1.0 - smoothstep(vec2(0.0), w * 1.2, d);
          return max(linha.x, linha.y) * (1.0 - smoothstep(passo * 0.12, passo * 0.4, max(w.x, w.y)));
        }
        void main() {
          vec2 p = (vUv - 0.5) * uTam, mm = p + uCentro;
          vec3 cor = vec3(0.945, 0.957, 0.945);
          vec2 borda = uTam * 0.5 - abs(p) - uMoldura;
          float dentro = step(0.0, min(borda.x, borda.y));
          cor = mix(cor, vec3(0.70, 0.79, 0.75), dentro * (malha(mm, 0.1) * 0.16 + malha(mm, 0.5) * 0.26));
          float w = fwidth(p.x) * 0.9 + 0.0015;
          float moldura = (1.0 - smoothstep(w * 0.5, w, abs(min(borda.x, borda.y))));
          cor = mix(cor, vec3(0.3, 0.38, 0.35), moldura * 0.75);
          // Luz pela inclinação do papel: a curva aparece no claro e escuro.
          vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
          cor *= 0.70 + 0.30 * abs(dot(n, normalize(vec3(-0.25, 0.4, 1.0)))) / 0.905;
          gl_FragColor = vec4(cor, 1.0);
        }`,
    }));
    // A espessura: o mesmo papel, mais escuro, um fio atrás e para baixo.
    const verso = new THREE.Mesh(papel.geometry, new THREE.ShaderMaterial({
      uniforms, side: THREE.DoubleSide, vertexShader: curvar,
      fragmentShader: "void main() { gl_FragColor = vec4(0.60, 0.67, 0.63, 1.0); }",
    }));
    verso.position.copy(centro).add(new THREE.Vector3(0.005, -0.007, -0.006));
    papel.position.copy(centro);
    papel.renderOrder = -13; verso.renderOrder = -14;

    this.sombraPapel = criarSombraDePapel(l, a, a * 0.05);
    this.sombraPapel.position.copy(centro).add(new THREE.Vector3(0.03, -a * 0.02, -0.05));

    // Recebe a sombra que o móvel projeta no papel.
    this.sombraPecas = new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.ShadowMaterial({ color: "#0b211c", opacity: 0, ...ANTES_DAS_PECAS }));
    this.sombraPecas.receiveShadow = true;
    this.sombraPecas.position.copy(centro).setZ(0.001);
    this.sombraPecas.renderOrder = -12;
    this.grupo.add(this.sombraPapel, verso, papel, this.sombraPecas);
  }

  /* ---------- Desenho ---------- */

  /* Uma linha em mm. `ordem` = [início, fim] do trecho dentro do traçado (0 a 1). */
  #linha(x0, y0, x1, y1, { esp = 5, cor = GRAFITE, traco = 0, ordem }) {
    this.linhas.push({ x0, y0, x1, y1, esp: esp * this.d.texto / 60, cor, traco, ordem });
  }

  #retangulo({ x0, x1, y0, y1 }, o) {
    const [a, b] = o.ordem, q = (b - a) / 4;
    [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]
      .forEach((l, i) => this.#linha(...l, { ...o, ordem: [a + q * i, a + q * (i + 1)] }));
  }

  /* O desenho anda da esquerda para a direita, como uma mão. */
  #elevacoes(vistas) {
    const { corpo, perna } = this.d, fim = vistas.reduce((m, v) => Math.max(m, v.x1), 0) || 1;
    for (const v of vistas) {
      if (v.peca.detalhe === "CUBA") continue; // fica escondida atrás da pedra
      const inicio = 0.55 * Math.max(0, v.x0 - corpo.x0) / (fim - corpo.x0);
      const ordem = [inicio, inicio + 0.16];
      const caixa = v.peca.tipo === "CAIXA" && v.peca.detalhe !== "NICHO";
      this.#retangulo(v, { esp: caixa ? 3 : 5.5, cor: caixa ? CINZA : GRAFITE, ordem });
      if (v.peca.tipo === "PORTA") { // símbolo de abertura: o vértice aponta a dobradiça
        const direita = dobradicaNaDireita(v.peca, vistas.map((o) => o.peca));
        const [de, para] = direita ? [v.x0, v.x1] : [v.x1, v.x0], meio = (v.y0 + v.y1) / 2;
        const depois = [ordem[1], ordem[1] + 0.08];
        this.#linha(de, v.y0, para, meio, { esp: 2.5, cor: CINZA, traco: 45, ordem: depois });
        this.#linha(de, v.y1, para, meio, { esp: 2.5, cor: CINZA, traco: 45, ordem: depois });
      }
    }
    // Linha de dobra: liga a parede principal à perna que foi aberta.
    if (!perna) return;
    const p = this.pernaVista = juntar(vistas.filter((v) => v.peca.perna));
    const o = { esp: 4, cor: CINZA, traco: 60, ordem: [0.6, 0.72] };
    if (this.d.emPe) {
      const y = (corpo.y0 - this.d.faixaCotas + p.y1) / 2;
      this.#linha(this.d.papel.x0 + this.d.moldura, y, this.d.papel.x1 - this.d.moldura, y, o);
    } else {
      const x = (corpo.x1 + p.x0) / 2;
      this.#linha(x, p.y0 - 120, x, p.y1 + 160, o);
      for (const y of [p.y0, p.y1]) this.#linha(corpo.x1 + 20, y, p.x0 - 20, y, { ...o, esp: 3 });
    }
  }

  /* Planta: o móvel visto de cima, com a parede em cima. */
  #planta(projeto) {
    const { x, y, escala } = this.d.planta, area = plantaDoProjeto(projeto.pecas);
    const vista = (q) => ({
      x0: x + (q.x - area.x0) * escala, x1: x + (q.x + q.largura - area.x0) * escala,
      y0: y + (q.z - area.z0) * escala, y1: y + (q.z + q.profundidade - area.z0) * escala,
    });
    for (const q of projeto.pecas) {
      if (q.tipo === "TAMPO" && q.altura > q.profundidade) continue;
      if (q.tipo === "TAMPO" || ["GELADEIRA", "CUBA"].includes(q.detalhe)) this.#retangulo(vista(q), { esp: 4, ordem: [0.62, 0.8] });
      else if (q.tipo === "CAIXA" && q.y > 1200) this.#retangulo(vista(q), { esp: 2.5, cor: CINZA, traco: 40, ordem: [0.66, 0.84] });
    }
    const topo = y + (area.z1 - area.z0) * escala + 12;
    this.#linha(x - 30, topo, x + (area.x1 - area.x0) * escala + 30, topo, { esp: 14, ordem: [0.6, 0.7] });
  }

  /* Só o essencial: módulos de baixo em cadeia, totais e alturas. */
  #cotas(vistas, { medidas }) {
    const { texto: t, corpo, emPe, faixaCotas } = this.d, ordem = [0.74, 0.92];
    const y1 = corpo.y0 - t * 2.9, y2 = corpo.y0 - (emPe ? t * 2.9 : t * 5.3);
    if (!emPe) {
      const modulos = vistas.filter((v) => !v.peca.perna && v.y0 < 300 && (v.peca.tipo === "CAIXA" || v.peca.detalhe === "GELADEIRA"));
      for (const v of modulos) this.#cota([v.x0, y1], [v.x1, y1], ordem);
    }
    this.#cota([0, y2], [medidas.largura, y2], ordem);
    const xe = corpo.x0 - t * 2.8;
    this.#cota([xe, 0], [xe, medidas.altura], ordem);
    if (this.pernaVista) {
      // A largura que interessa é a do módulo; o rodapé e a pedra passam um pouco.
      const p = this.pernaVista, y = p.y0 - t * 2.9;
      const m = vistas.filter((v) => v.peca.perna && ["CAIXA", "PAINEL"].includes(v.peca.tipo) && v.peca.altura > 300)
        .sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0))[0] || p;
      this.#cota([m.x0, y], [m.x1, y], ordem);
      if (!emPe && p.y1 < medidas.altura * 0.8) this.#cota([p.x1 + t * 2.8, p.y0], [p.x1 + t * 2.8, p.y1], ordem);
    }
  }

  #cota([x0, y0], [x1, y1], ordem) {
    const emPe = x0 === x1, t = this.d.texto, comp = Math.abs(emPe ? y1 - y0 : x1 - x0), m = t * 0.42;
    this.#linha(x0, y0, x1, y1, { esp: 4, ordem });
    for (const [x, y] of [[x0, y0], [x1, y1]]) { // marcas amarelas nas pontas, como trena
      const o = { esp: 15, cor: AMARELO, ordem: [ordem[0], ordem[0] + 0.05] };
      if (emPe) this.#linha(x - m, y, x + m, y, o); else this.#linha(x, y - m, x, y + m, o);
    }
    const texto = formatarMm(comp);
    if (comp > texto.length * t * 0.62) {
      this.textos.push({ texto, x: (x0 + x1) / 2, y: (y0 + y1) / 2, giro: emPe ? Math.PI / 2 : 0, etiqueta: true });
    }
  }

  #legenda({ titulo, medidasEstimadas }) {
    const { x, y } = this.d.legenda, { texto: t, escala } = this.d;
    this.textos.push({ texto: titulo, x, y: y + t * 1.55, tamanho: 1.35, direita: true });
    this.textos.push({ texto: `Escala 1:${escala}${medidasEstimadas ? ", medidas aproximadas" : ""}`, x, y: y + t * 0.1, tamanho: 0.95, direita: true, suave: true });
  }

  /* ---------- Geometria ---------- */

  #gerarLinhas() {
    const pos = [], cor = [], dado = [], indices = [];
    for (const { x0, y0, x1, y1, esp, cor: c, traco, ordem } of this.linhas) {
      const comp = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / comp * esp / 2, ny = (x1 - x0) / comp * esp / 2;
      const n = pos.length / 3;
      for (const [x, y, s, i] of [[x0, y0, 1, 0], [x0, y0, -1, 0], [x1, y1, 1, 1], [x1, y1, -1, 1]]) {
        pos.push((x + nx * s) / 1000, (y + ny * s) / 1000, 0.002);
        cor.push(...c);
        dado.push(ordem[i], i * comp, traco); // quando aparece, distância andada, tracejado
      }
      indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("cor", new THREE.Float32BufferAttribute(cor, 3));
    g.setAttribute("dado", new THREE.Float32BufferAttribute(dado, 3));
    g.setIndex(indices);
    const malha = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...ANTES_DAS_PECAS, side: THREE.DoubleSide, uniforms: this.uniformes,
      vertexShader: "attribute vec3 cor, dado; varying vec3 vCor, vDado; void main() { vCor = cor; vDado = dado; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */`
        varying vec3 vCor, vDado; uniform float uTraco;
        void main() {
          if (vDado.x > uTraco) discard;
          if (vDado.z > 0.0 && fract(vDado.y / vDado.z) > 0.6) discard;
          gl_FragColor = vec4(vCor, 1.0);
        }`,
    }));
    malha.renderOrder = -11;
    this.grupo.add(malha);
  }

  #gerarTexto({ texto, x, y, giro = 0, tamanho = 1, etiqueta, direita, suave }, densidade) {
    const letra = 48, altura = etiqueta ? 1.75 : 1.4; // px no canvas; altura em letras
    const tela = document.createElement("canvas"), c = tela.getContext("2d");
    const fonte = `${etiqueta ? 640 : suave ? 450 : 620} ${letra}px "Archivo", system-ui, sans-serif`;
    c.font = fonte;
    const l = c.measureText(texto).width + (etiqueta ? letra * 0.9 : 4);
    // Desenha perto do tamanho em que será visto: reduzir demais deixaria a letra fraca.
    const k = Math.max(0.35, this.d.texto * tamanho * densidade / letra);
    tela.width = Math.ceil(l * k); tela.height = Math.ceil(letra * altura * k);
    c.scale(tela.width / l, tela.height / (letra * altura));
    if (etiqueta) { c.fillStyle = "#f6c61b"; c.beginPath(); c.roundRect(0, 0, l, letra * altura, letra * 0.18); c.fill(); }
    c.font = fonte; c.textAlign = "center"; c.fillStyle = suave ? "#53625e" : "#1c2624";
    c.fillText(texto, l / 2, letra * (altura / 2 + 0.35));

    const textura = new THREE.CanvasTexture(tela);
    textura.anisotropy = 4;
    const mm = this.d.texto * tamanho / letra; // mm por pixel do canvas
    const malha = new THREE.Mesh(new THREE.PlaneGeometry(l * mm / 1000, letra * altura * mm / 1000), new THREE.ShaderMaterial({
      ...ANTES_DAS_PECAS, uniforms: { uTexto: etiqueta ? this.uniformes.uEtiqueta : this.uniformes.uTexto, uMapa: { value: textura } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 vUv; uniform sampler2D uMapa; uniform float uTexto; void main() { gl_FragColor = texture2D(uMapa, vUv); gl_FragColor.a *= uTexto; }",
    }));
    malha.position.set((direita ? x - l * mm / 2 : x) / 1000, y / 1000 + (direita ? letra * altura * mm / 2000 : 0), 0.004);
    malha.rotation.z = giro;
    malha.renderOrder = -10;
    this.grupo.add(malha);
  }

  /** Cantos do papel no plano z (metros), para a câmera enquadrar. */
  cantos(z) {
    const { x0, x1, y0, y1 } = this.d.papel;
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => new THREE.Vector3(x / 1000, y / 1000, z));
  }

  /** subir: 0 = fora de cena, 1 = no lugar. traco, texto, etiquetas (as cotas): 0 a 1. */
  atualizar({ subir, z, traco, texto, etiquetas, sombra }) {
    this.grupo.visible = subir > 0;
    this.grupo.position.set(0, -(1 - subir) * this.altura * 1.5, z);
    this.uniformes.uCurva.value = 1 - subir;
    this.uniformes.uTraco.value = traco;
    this.uniformes.uTexto.value = texto;
    this.uniformes.uEtiqueta.value = etiquetas;
    this.sombraPapel.material.uniforms.uForca.value = 0.55 * subir;
    this.sombraPecas.material.opacity = sombra * 0.2;
  }

  destruir() {
    for (const m of this.grupo.children) {
      m.material.uniforms?.uMapa?.value.dispose();
      m.geometry.dispose(); m.material.dispose();
    }
  }
}

/** Retângulo que contém todas as peças vistas de cima, em mm. */
export function plantaDoProjeto(pecas) {
  return {
    x0: Math.min(...pecas.map((p) => p.x)), x1: Math.max(...pecas.map((p) => p.x + p.largura)),
    z0: Math.min(...pecas.map((p) => p.z)), z1: Math.max(...pecas.map((p) => p.z + p.profundidade)),
  };
}

/** Retângulo que contém várias vistas. */
export const juntar = (v) => ({
  x0: Math.min(...v.map((r) => r.x0)), x1: Math.max(...v.map((r) => r.x1)),
  y0: Math.min(...v.map((r) => r.y0)), y1: Math.max(...v.map((r) => r.y1)),
});
