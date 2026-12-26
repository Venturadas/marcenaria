/* ==========================================================================
   MATERIAIS — laca, pedra, metal, vidro... e a foto projetada neles.

   Cada material é um material físico comum do three.js com um trecho a mais no
   fim do shader: "neste ponto da peça, mostro a foto ou o material modelado?".
   A foto só é usada onde ela realmente enxergava aquela superfície.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";

/* Valores compartilhados por TODAS as peças: mudou aqui, mudou em todas. */
export function criarUniformesComuns() {
  return {
    uFoto: { value: null },          // a foto
    uProfundidade: { value: null },  // distância do que a foto enxerga em cada ponto
    uPertoLonge: { value: new THREE.Vector2(0.05, 60) },
    uFotoMatriz: { value: new THREE.Matrix4() }, // móvel montado → foto
    uFotoOlho: { value: new THREE.Vector3() },
    uFotoX: { value: new THREE.Vector3() },      // eixos da câmera da foto
    uFotoY: { value: new THREE.Vector3() },
    uFotoZ: { value: new THREE.Vector3() },
    uRelevo: { value: 0 },           // 0 = achatado no papel da foto; 1 = volume real
    uPapel: { value: 1 },            // distância do papel até a câmera da foto (m)
    uCresce: { value: 0 },           // quanto o móvel já passou das bordas da foto
    uSolta: { value: 0 },            // 0 = colada na foto; 1 = objeto independente
    uVarredura: { value: -1 },       // posição da linha que troca foto por protótipo
    uFaixa: { value: new THREE.Vector2(0, 1) }, // início e largura do móvel (m)
    uCorPalco: { value: new THREE.Color() },
    uCorRecuo: { value: new THREE.Color() },     // cor das peças apagadas pela seleção
  };
}

/* ---------- Trecho somado ao shader dos materiais ---------- */
const VERTEX_DECLARA = /* glsl */`
attribute float escuro;
varying vec4 vOrigemH; varying vec3 vNormalOrigem; varying vec4 vNaFoto; varying float vEscuro;
uniform mat4 uFotoMatriz; uniform float uRelevo, uPapel; uniform vec3 uFotoOlho, uFotoZ;
`;
/* RELEVO: para sair do papel, cada ponto anda pela reta que o liga à câmera da foto,
   do papel até o lugar real. Visto daquela câmera nada muda, e é isso que emenda a
   foto no 3D; visto de qualquer outro lugar, o móvel estufa para fora do papel.

   A geometria nasce na posição do móvel MONTADO e só a matriz do objeto a move
   depois. Por isso "position" é sempre o lugar original, e a foto acompanha a peça.
   vOrigemH vai dividido por "achata" para a placa de vídeo interpolar certo. */
const VERTEX_CALCULA = /* glsl */`
float achata = dot(position - uFotoOlho, uFotoZ) / uPapel * (1.0 - uRelevo) + uRelevo;
transformed = uFotoOlho + (position - uFotoOlho) / achata;
vOrigemH = vec4(position, 1.0) / achata; vNormalOrigem = normal; vEscuro = escuro;
vNaFoto = uFotoMatriz * vec4(transformed, 1.0);
`;

const FRAGMENTO_DECLARA = /* glsl */`
varying vec4 vOrigemH; varying vec3 vNormalOrigem; varying vec4 vNaFoto; varying float vEscuro;
#define vOrigem (vOrigemH.xyz / vOrigemH.w)
uniform sampler2D uFoto; uniform sampler2D uProfundidade; uniform vec2 uPertoLonge;
uniform vec3 uFotoOlho, uFotoX, uFotoY, uFotoZ, uCorRecuo;
uniform float uCresce, uSolta, uVarredura, uRecuo, uRealce; uniform vec2 uFaixa;

float acaso(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float ruido(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(acaso(i), acaso(i + vec3(1,0,0)), f.x), mix(acaso(i + vec3(0,1,0)), acaso(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(acaso(i + vec3(0,0,1)), acaso(i + vec3(1,0,1)), f.x), mix(acaso(i + vec3(0,1,1)), acaso(i + vec3(1,1,1)), f.x), f.y), f.z);
}

/* Quanto este ponto era visível para a câmera da foto (0 a 1). */
float vistoNaFoto(vec2 uv) {
  vec3 n = normalize(vNormalOrigem), ateAqui = vOrigem - uFotoOlho;
  // De costas ou muito rasante: a foto não traz informação que preste.
  float deFrente = smoothstep(0.05, 0.2, -dot(n, normalize(ateAqui)));
  if (deFrente <= 0.0) return 0.0;
  vec2 margem = smoothstep(vec2(0.0), vec2(0.015), uv) * smoothstep(vec2(0.0), vec2(0.015), 1.0 - uv);

  // Tapado por outra peça? Olha 12 pontos em volta no mapa de profundidade. A
  // distância esperada é a do PLANO desta face em cada ponto, então uma face
  // inclinada nunca acusa sombra de si mesma.
  float livre = 0.0, planoN = dot(n, ateAqui);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 12.0) * 0.006;
    vec2 q = uv + vec2(cos(a), sin(a)) * r;
    vec2 ndc = q * 2.0 - 1.0;
    float esperado = planoN / dot(n, uFotoZ + ndc.x * uFotoX + ndc.y * uFotoY);
    float d = texture2D(uProfundidade, clamp(q, 0.0, 1.0)).r * 2.0 - 1.0;
    float real = 2.0 * uPertoLonge.x * uPertoLonge.y / (uPertoLonge.y + uPertoLonge.x - d * (uPertoLonge.y - uPertoLonge.x));
    livre += step(esperado - 0.014, real);
  }
  return deFrente * margem.x * margem.y * smoothstep(0.35, 0.95, livre / 12.0);
}
`;

/* Desenho próprio de madeira e pedra, calculado em vez de carregado. */
const FRAGMENTO_COR = /* glsl */`
#ifdef MADEIRA
{
  vec3 p = vOrigem * vec3(9.0, 0.55, 9.0);
  float onda = ruido(p * 1.3) * 5.0 + ruido(vOrigem * vec3(60.0, 1.6, 60.0)) * 0.9;
  float anel = 0.5 + 0.5 * sin(onda * 6.2831);
  float poro = ruido(vOrigem * vec3(420.0, 9.0, 420.0));
  diffuseColor.rgb *= mix(0.78, 1.1, anel * 0.6 + poro * 0.4);
}
#endif
#ifdef PEDRA
{
  float grao = ruido(vOrigem * 420.0), mancha = ruido(vOrigem * 38.0);
  diffuseColor.rgb = diffuseColor.rgb * mix(0.6, 1.5, mancha) + vec3(0.09) * smoothstep(0.8, 0.97, grao);
}
#endif
`;

/* Roda por último. Primeiro o material vira cor de tela: ajuste de tons "neutro"
   (segura só os brilhos, sem mudar a cor da laca) e curva sRGB. Fazer isso aqui, e
   não no renderizador, dá o mesmo resultado na tela e no pós-processamento.
   Só então entra a foto, que já é cor de tela: por isso p=0 fica IDÊNTICO a ela. */
const FRAGMENTO_TONS = /* glsl */`
vec3 tonsNeutros(vec3 c) {
  const float inicio = 0.76, tira = 0.15;
  float x = min(c.r, min(c.g, c.b));
  c -= 0.5 * (x < 0.08 ? x - 6.25 * x * x : 0.04);
  float pico = max(c.r, max(c.g, c.b));
  if (pico < inicio) return c;
  float d = 1.0 - inicio, novo = 1.0 - d * d / (pico + d - inicio);
  c *= novo / pico;
  return mix(c, vec3(novo), 1.0 - 1.0 / (tira * (pico - novo) + 1.0));
}
`;
const FRAGMENTO_FIM = /* glsl */`
{
  vec2 uv = vNaFoto.xy / vNaFoto.w * 0.5 + 0.5;
  float ponto = (vOrigem.x - uFaixa.x) / uFaixa.y;
  float aindaFoto = smoothstep(uVarredura - 0.05, uVarredura + 0.05, ponto);
  vec3 cor = sRGBTransferOETF(vec4(tonsNeutros(gl_FragColor.rgb), 1.0)).rgb;
  if (aindaFoto > 0.0) {
    vec2 dentro2 = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    float dentro = dentro2.x * dentro2.y;
    // Fora do quadro da foto a peça ainda não existe: cresce a partir da borda.
    vec2 passou = abs(uv - 0.5) - 0.5;
    if (max(passou.x, passou.y) > uCresce) discard;
    float peso = aindaFoto * dentro;
    #ifdef SEM_FOTO
      if (aindaFoto > 0.5) discard; // atrás dela a própria foto já mostra a verdadeira
    #endif
    if (uSolta > 0.0 && peso > 0.0) peso *= mix(1.0, vistoNaFoto(uv), uSolta);
    cor = mix(cor, texture2D(uFoto, uv).rgb, peso);
  }
  // Fio de luz que acompanha a troca de foto para protótipo. Só nas faces que ele
  // atravessa: numa lateral, toda na mesma posição, acenderia a face inteira.
  float fio = (ponto - uVarredura) * uFaixa.y / 0.012;
  cor += vec3(0.80, 0.62, 0.42) * exp(-fio * fio) * uSolta * step(abs(vNormalOrigem.x), 0.5);
  // Seleção: a escolhida clareia de leve, as outras recuam para o fundo.
  cor = mix(cor, uCorRecuo, uRecuo * 0.8);
  cor += uRealce * 0.06;
  gl_FragColor.rgb = cor;
}
`;

/* ---------- Receitas ---------- */
const MADEIRAS = /freij|carvalho|nogueir|madeir|louro|cumaru|pinus|imbuia|jequitib|peroba|teca|cedro|tauari/i;
const BRILHO = /brilho|laca|laquead|vidro/i;

const RECEITAS = {
  frente: (peca) => ({
    color: peca.cor, roughness: 0.42,
    clearcoat: BRILHO.test(peca.material) ? 1 : 0.25,
    clearcoatRoughness: BRILHO.test(peca.material) ? 0.03 : 0.45,
  }),
  fechamento: (peca) => ({ color: peca.cor, roughness: 0.45 }),
  chapa: (peca) => ({ color: peca.cor, roughness: 0.62 }),
  fundo: (peca) => ({ color: peca.cor, roughness: 0.8 }),
  corpo: (peca) => ({ color: peca.cor, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
  pedra: (peca) => ({ color: peca.cor, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.05 }),
  metal: () => ({ color: "#c3c6c6", roughness: 0.28, metalness: 1 }),
  inox: () => ({ color: "#b9bcbb", roughness: 0.3, metalness: 1 }),
  grafite: () => ({ color: "#5b5c5c", roughness: 0.32, metalness: 1 }),
  aco: () => ({ color: "#6d7172", roughness: 0.5, metalness: 0.85 }),
  vidro: () => ({ color: "#08090a", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }),
  visor: () => ({ color: "#191c1d", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03 }),
  luz: () => ({ color: "#10201c", emissive: "#9fd8c4", emissiveIntensity: 0.7, roughness: 0.4 }),
};

/** Material de uma parte da peça. `daPeca` guarda os valores só dela (seleção). */
export function criarMaterial(nome, peca, comuns, daPeca) {
  const { clearcoat, clearcoatRoughness, ...base } = RECEITAS[nome](peca);
  // O verniz custa uma segunda conta de reflexo; só paga por ele quem o usa.
  const material = clearcoat
    ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat, clearcoatRoughness })
    : new THREE.MeshStandardMaterial(base);
  if (nome === "pedra") material.defines.PEDRA = "";
  // Peça fina como a torneira nunca casa com a foto: pegaria a cor da parede.
  if (nome === "grafite" || nome === "luz") material.defines.SEM_FOTO = "";
  if (["frente", "chapa"].includes(nome) && MADEIRAS.test(peca.material)) material.defines.MADEIRA = "";

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, comuns, daPeca);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_DECLARA}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERTEX_CALCULA}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAGMENTO_DECLARA}\n${FRAGMENTO_TONS}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${FRAGMENTO_COR}`)
      .replace("#include <opaque_fragment>", "outgoingLight *= 1.0 - vEscuro;\n#include <opaque_fragment>")
      .replace("#include <colorspace_fragment>", "") // já convertido em FRAGMENTO_FIM
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>\n${FRAGMENTO_FIM}`);
  };
  return material;
}

/* ---------- Arestas: o traço técnico que desenha o protótipo ---------- */
export function criarMaterialDeArestas(comuns) {
  return new THREE.ShaderMaterial({
    uniforms: comuns, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      varying float vX;
      void main() {
        vX = position.x;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z -= 0.0004 * gl_Position.w; // um fio à frente da face, para não piscar
      }`,
    fragmentShader: /* glsl */`
      varying float vX; uniform float uVarredura, uSolta; uniform vec2 uFaixa;
      void main() {
        float d = (vX - uFaixa.x) / uFaixa.y - uVarredura; // >0: a troca ainda vai chegar
        float forca = smoothstep(0.42, 0.0, d) * smoothstep(-0.5, -0.1, d);
        gl_FragColor = vec4(0.98, 0.90, 0.78, forca * uSolta * 0.75);
        if (gl_FragColor.a < 0.004) discard;
      }`,
  });
}

/* ---------- Ambiente ----------
   Um estúdio de fotografia imaginário: sala escura com painéis de luz. Ele não
   aparece; serve só para existir algo a refletir na laca, na pedra e no metal. */
export function criarAmbiente(renderizador) {
  const sala = new THREE.Scene(), sobras = [];
  const painel = (cor, forca, tamanho, posicao) => {
    const g = new THREE.BoxGeometry(...tamanho);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide });
    const objeto = new THREE.Mesh(g, m);
    objeto.position.set(...posicao);
    sala.add(objeto); sobras.push(g, m);
  };
  painel("#bfb9b0", 0.85, [16, 15, 16], [0, 0, 0]);          // paredes
  painel("#fffaf0", 6, [7, 0.1, 4], [0, 7.3, 1.5]);          // teto de luz
  painel("#eaf4ff", 2.5, [0.1, 8, 4], [7.7, 0.5, 2]);        // luz fria à direita
  // Atrás de quem olha: janelas estreitas com vãos escuros entre elas. São elas que
  // correm pela laca quando o móvel gira. Descem abaixo do piso porque a câmera olha
  // de cima, e o reflexo numa porta vertical aponta para baixo.
  painel("#635b52", 0.5, [15.8, 14.8, 0.1], [0, 0, 7.8]);
  painel("#635b52", 0.5, [0.1, 14.8, 15.8], [-7.8, 0, 0]);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
    const largura = i % 3 === 1 ? 0.85 : 0.5, y = -5.6 + j * 3.4;
    painel("#fffcf8", 3.2, [largura, 2.9, 0.1], [-5.95 + i * 1.7, y, 7.7]);
    if (i < 5) painel("#fffcf8", 3.2, [0.1, 2.9, largura], [-7.7, y, 6 - i * 1.7]);
  }

  const gerador = new THREE.PMREMGenerator(renderizador);
  const alvo = gerador.fromScene(sala, 0);
  gerador.dispose();
  sobras.forEach((s) => s.dispose());
  return alvo;
}
