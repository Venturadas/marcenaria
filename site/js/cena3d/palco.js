/* ==========================================================================
   PALCO — o fundo marrom e a foto impressa em papel, de onde o móvel sai.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";

/* O three.js desenha o que é "transparent" depois de tudo. Papéis e sombras precisam
   vir ANTES das peças, então se declaram opacos e pedem a mistura por conta própria. */
export const ANTES_DAS_PECAS = { transparent: false, depthWrite: false, blending: THREE.CustomBlending };

/* Fundo: a cor da página com um foco de luz suave atrás do móvel. */
export function criarFundo(corPalco) {
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uCor: { value: corPalco }, uLuz: { value: 0 } },
    depthTest: false, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec2 vTela;
      void main() { vTela = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: /* glsl */`
      varying vec2 vTela; uniform vec3 uCor; uniform float uLuz;
      void main() {
        vec2 q = vTela * vec2(1.25, 1.45);
        float foco = exp(-dot(q, q) * 1.6) * smoothstep(1.0, 0.7, max(abs(vTela.x), abs(vTela.y)));
        // Grão mínimo: sem ele o degradê escuro mostra faixas.
        float grao = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        gl_FragColor = vec4(uCor + (vec3(0.135, 0.100, 0.072) * foco + grao / 255.0) * uLuz, 1.0);
      }`,
  }));
  malha.frustumCulled = false;
  malha.renderOrder = -20;
  return malha;
}

/* Sombra macia de um papel retangular, um pouco maior que ele. */
export function criarSombraDePapel(largura, altura, espalha) {
  const l = largura + espalha * 2, a = altura + espalha * 2;
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.ShaderMaterial({
    ...ANTES_DAS_PECAS,
    uniforms: { uTam: { value: new THREE.Vector3(l, a, espalha) }, uForca: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform vec3 uTam; uniform float uForca;
      void main() {
        vec2 borda = min(vUv, 1.0 - vUv) * uTam.xy;
        vec2 s = smoothstep(vec2(0.0), vec2(uTam.z * 2.0), borda);
        gl_FragColor = vec4(0.0, 0.03, 0.02, s.x * s.y * uForca);
      }`,
  }));
  malha.renderOrder = -15;
  return malha;
}

/* A foto como objeto: um retângulo que, visto da câmera calibrada, coincide ponto a
   ponto com a foto. Por isso em p=0 ninguém vê diferença. Depois ganha a margem
   branca, e o móvel que saiu deixa no lugar só a silhueta clara. */
export class FotoImpressa {
  /** distancia: metros entre a câmera da foto e o papel, logo atrás do móvel. */
  constructor(comuns, enquadramento, distancia) {
    const { foto, focal, olho, giroFoto } = enquadramento;
    this.altura = distancia * foto.altura / focal;
    this.largura = distancia * foto.largura / focal;
    this.margem = this.altura * 0.045;
    const l = this.largura + 2 * this.margem, a = this.altura + 2 * this.margem;

    this.papel = new THREE.Mesh(new THREE.PlaneGeometry(l, a), new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uFoto: comuns.uFoto, uProfundidade: comuns.uProfundidade,
        uProporcao: { value: new THREE.Vector2(l / this.largura, a / this.altura) },
        uMargem: { value: 0 },     // 0 = sem borda; 1 = borda inteira
        uEsmaecer: { value: 0 },   // quanto o móvel sumiu da impressão
      },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform sampler2D uFoto, uProfundidade; uniform vec2 uProporcao; uniform float uMargem, uEsmaecer;
        void main() {
          vec2 uv = (vUv - 0.5) * uProporcao + 0.5;
          vec2 fora = max(-uv, uv - 1.0) / (uProporcao - 1.0) * 2.0; // 0 na foto, 1 no fim da borda
          float d = max(fora.x, fora.y);
          if (d > uMargem) discard;
          vec3 cor = vec3(0.980, 0.965, 0.937);
          if (d <= 0.0) {
            cor = texture2D(uFoto, uv).rgb;
            if (uEsmaecer > 0.0) {
              // O mapa de profundidade só tem valor onde havia móvel: é a silhueta dele.
              float movel = 0.0;
              for (int i = 0; i < 9; i++) {
                vec2 q = uv + vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * 0.0018;
                movel += step(texture2D(uProfundidade, q).r, 0.99999) / 9.0;
              }
              float cinza = dot(cor, vec3(0.3, 0.59, 0.11));
              cor = mix(cor, mix(vec3(0.93, 0.90, 0.85), vec3(cinza), 0.16), movel * uEsmaecer);
            }
          }
          gl_FragColor = vec4(cor, 1.0);
        }`,
    }));
    this.papel.renderOrder = -9;
    this.sombra = criarSombraDePapel(l, a, this.altura * 0.05);
    this.sombra.position.set(this.altura * 0.012, -this.altura * 0.022, -0.03);
    this.grupo = new THREE.Group().add(this.sombra, this.papel);

    this.origem = {
      posicao: new THREE.Vector3(0, 0, -distancia).applyEuler(giroFoto).add(olho),
      giro: new THREE.Quaternion().setFromEuler(giroFoto),
    };
  }

  /** Cantos do papel com a margem, no lugar original (para a câmera enquadrar). */
  cantos() {
    const x = this.largura / 2 + this.margem, y = this.altura / 2 + this.margem;
    return [[-x, -y], [x, -y], [x, y], [-x, y]].map(([a, b]) =>
      new THREE.Vector3(a, b, 0).applyQuaternion(this.origem.giro).add(this.origem.posicao));
  }

  /** voo 0 = lugar original; 1 = presa na folha, em `destino` {posicao, altura} ou sumida. */
  atualizar({ margem, esmaecer, voo, destino }) {
    const u = this.papel.material.uniforms;
    u.uMargem.value = margem; u.uEsmaecer.value = esmaecer;
    this.sombra.material.uniforms.uForca.value = margem * 0.5;
    this.grupo.visible = voo < 1 || Boolean(destino);
    const fim = destino?.posicao || this.origem.posicao.clone().add(new THREE.Vector3(0, -this.altura * 1.6, -1));
    const escala = destino ? destino.altura / (this.altura + 2 * this.margem) : 0.3;
    this.grupo.position.lerpVectors(this.origem.posicao, fim, voo);
    this.grupo.quaternion.slerpQuaternions(this.origem.giro, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.02)), voo);
    this.grupo.scale.setScalar(Math.exp(Math.log(escala) * voo));
  }

  destruir() { for (const m of this.grupo.children) { m.geometry.dispose(); m.material.dispose(); } }
}
