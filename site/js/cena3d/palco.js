/* ==========================================================================
   PALCO — tudo que não é móvel: a foto ao fundo, o verde que toma o lugar da
   sala e a sombra de contato no chão.
   ========================================================================== */
import * as THREE from "/vendor/three/three.module.js";

const TELA_CHEIA = /* glsl */`
  varying vec2 vTela;
  void main() { vTela = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`;

/* Fundo: um retângulo que cobre a tela. Ele desenha a foto no enquadramento atual
   e, conforme uEscurecer sobe, a troca pelo palco verde. */
export function criarFundo(comuns) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uFoto: comuns.uFoto, uCorPalco: comuns.uCorPalco,
      uEscala: { value: new THREE.Vector2(1, 1) }, // tamanho da foto em relação à tela
      uEscurecer: { value: 0 },
    },
    depthTest: false, depthWrite: false,
    vertexShader: TELA_CHEIA,
    fragmentShader: /* glsl */`
      varying vec2 vTela;
      uniform sampler2D uFoto; uniform vec3 uCorPalco; uniform vec2 uEscala; uniform float uEscurecer;
      void main() {
        vec2 uv = vTela / uEscala * 0.5 + 0.5;
        // Foco de luz suave atrás do móvel; nas bordas volta à cor exata da página.
        float foco = exp(-dot(vTela * vec2(1.25, 1.45), vTela * vec2(1.25, 1.45)) * 1.6);
        foco *= smoothstep(1.0, 0.7, max(abs(vTela.x), abs(vTela.y)));
        // Grão mínimo: sem ele o degradê escuro mostra faixas.
        float grao = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        vec3 palco = uCorPalco + (vec3(0.075, 0.125, 0.105) * foco + grao / 255.0) * uEscurecer;
        vec4 foto = texture2D(uFoto, uv);
        bvec4 fora = bvec4(uv.x < 0.0, uv.y < 0.0, uv.x > 1.0, uv.y > 1.0);
        vec3 cor = any(fora) ? palco : mix(foto.rgb, palco, uEscurecer);
        gl_FragColor = vec4(cor, 1.0);
      }`,
  });
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  malha.frustumCulled = false;
  malha.renderOrder = -10;
  return malha;
}

/* Sombra de contato. Cada peça vista de cima é um retângulo; quanto mais perto do
   chão, mais escura e definida a sombra dele. A soma é calculada numa imagem
   pequena, só quando as peças se movem, e esticada no chão. */
const MAX_PECAS = 60;
/* O three.js desenha o que é "transparent" depois de tudo. O chão precisa vir ANTES
   das peças, então ele se declara opaco e pede a mistura de cores por conta própria. */
const ANTES_DAS_PECAS = { transparent: false, blending: THREE.CustomBlending };
export class Chao {
  constructor(quantidade) {
    this.quantidade = Math.min(quantidade, MAX_PECAS);
    this.alvo = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false });
    this.retangulos = Array.from({ length: MAX_PECAS }, () => new THREE.Vector4());
    this.alturas = new Float32Array(MAX_PECAS);
    this.area = new THREE.Vector4(0, 0, 1, 1); // centro x,z e tamanho x,z, em metros

    this.calculo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: {
        uRet: { value: this.retangulos }, uAlt: { value: this.alturas },
        uQtd: { value: this.quantidade }, uArea: { value: this.area },
      },
      depthTest: false,
      vertexShader: TELA_CHEIA,
      fragmentShader: /* glsl */`
        varying vec2 vTela;
        uniform vec4 uRet[${MAX_PECAS}]; uniform float uAlt[${MAX_PECAS}]; uniform int uQtd; uniform vec4 uArea;
        float faixa(float x, float meio, float metade, float borda) {
          return smoothstep(-metade - borda, -metade + borda, x - meio) - smoothstep(metade - borda, metade + borda, x - meio);
        }
        void main() {
          vec2 p = uArea.xy + vTela * uArea.zw * 0.5;
          float luz = 1.0;
          for (int i = 0; i < ${MAX_PECAS}; i++) {
            if (i >= uQtd) break;
            float borda = 0.05 + uAlt[i] * 0.55;
            float cobre = faixa(p.x, uRet[i].x, uRet[i].z, borda) * faixa(p.y, uRet[i].y, uRet[i].w, borda);
            luz *= 1.0 - clamp(cobre, 0.0, 1.0) * 0.62 / (1.0 + uAlt[i] * 5.0);
          }
          vec2 b = smoothstep(vec2(1.0), vec2(0.8), abs(vTela));
          gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - luz) * b.x * b.y);
        }`,
    }));
    this.calculo.frustumCulled = false;
    this.cenaCalculo = new THREE.Scene().add(this.calculo);

    this.contato = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: this.alvo.texture, depthWrite: false, toneMapped: false, ...ANTES_DAS_PECAS,
    }));
    // Segunda camada: a sombra projetada pela luz principal, bem leve.
    this.projetada = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0, depthWrite: false, ...ANTES_DAS_PECAS }));
    this.projetada.receiveShadow = true;
    this.grupo = new THREE.Group().add(this.contato, this.projetada);
    for (const m of this.grupo.children) { m.rotation.x = -Math.PI / 2; m.renderOrder = -5; }
  }

  /** caixas: THREE.Box3 de cada peça na posição atual, em metros. */
  atualizar(renderizador, caixas, volume, chaoY, forca) {
    this.grupo.visible = forca > 0.001;
    if (!this.grupo.visible) return;
    caixas.slice(0, MAX_PECAS).forEach((c, i) => {
      this.retangulos[i].set((c.min.x + c.max.x) / 2, (c.min.z + c.max.z) / 2, (c.max.x - c.min.x) / 2, (c.max.z - c.min.z) / 2);
      this.alturas[i] = Math.max(0, c.min.y - chaoY);
    });
    const folga = 2.4;
    this.area.set((volume.min.x + volume.max.x) / 2, (volume.min.z + volume.max.z) / 2,
      volume.max.x - volume.min.x + folga, volume.max.z - volume.min.z + folga);

    renderizador.setRenderTarget(this.alvo);
    renderizador.setClearColor(0x000000, 0);
    renderizador.clear();
    renderizador.render(this.cenaCalculo, CAMERA_NULA);
    renderizador.setRenderTarget(null);

    for (const m of this.grupo.children) {
      m.position.set(this.area.x, chaoY - 0.002, this.area.y);
      m.scale.set(this.area.z, this.area.w, 1);
    }
    // O cálculo tem +z para baixo na imagem; no chão deitado o +y dela aponta para -z.
    this.contato.scale.y *= -1;
    this.contato.material.side = THREE.DoubleSide;
    this.contato.material.opacity = forca;
    this.projetada.material.opacity = forca * 0.22;
  }

  destruir() {
    this.alvo.dispose();
    for (const m of [this.calculo, ...this.grupo.children]) { m.geometry.dispose(); m.material.dispose(); }
  }
}
const CAMERA_NULA = new THREE.Camera();
