/* ==========================================================================
   ACABAMENTO — qualidade da imagem conforme a força do aparelho.

   O realismo extra vem do N8AO (vendor/n8ao): ele escurece de leve os cantos e
   encontros entre chapas, onde a luz de verdade não chega. É caro, então medimos
   o tempo de cada quadro e, se o aparelho não acompanha, baixamos um nível.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";

/* densidade: pixels desenhados por pixel da página, entre o mínimo e o máximo.
   No nível alto o mínimo é 2: a imagem é feita maior e reduzida pelo navegador, o
   que alisa os filetes de luz nas quinas, finos demais para um pixel só. */
const NIVEIS = [
  { densidade: [1, 1.25], sombra: 1024, cantos: false },
  { densidade: [1, 1.75], sombra: 1024, cantos: true, amostras: 8 },
  { densidade: [2, 2], sombra: 2048, cantos: true, amostras: 16 },
];
const PIXELS_AO_INTEIRO = 1.6e6; // acima disso a oclusão é calculada na metade do tamanho
const LENTO = 30;      // ms por quadro: acima disso a rolagem deixa de parecer lisa
const AMOSTRA = 14;    // quadros medidos antes de decidir

export class Acabamento {
  /** nivelFixo: 0, 1 ou 2 para travar (testes); sem ele, escolhe e ajusta sozinho. */
  constructor(renderizador, cena, camera, nivelFixo) {
    Object.assign(this, { renderizador, cena, camera });
    this.fixo = Number.isInteger(nivelFixo);
    // Celular começa no meio-termo; computador, no máximo.
    this.nivel = this.fixo ? nivelFixo : matchMedia("(pointer: coarse)").matches ? 1 : 2;
    this.tempos = [];
  }

  get densidade() { 
    const [min, max] = NIVEIS[this.nivel].densidade;
    return Math.min(Math.max(devicePixelRatio || 1, min), max);
  }
  get sombra() { return NIVEIS[this.nivel].sombra; }

  /* O arquivo do N8AO só é baixado por quem vai usá-lo. Se falhar, segue sem ele. */
  async preparar() {
    if (!NIVEIS[this.nivel].cantos) return;
    try {
      const { N8AOPass } = await import("../../vendor/n8ao/n8ao.js");
      const passe = new N8AOPass(this.cena, this.camera, 4, 4);
      passe.renderToScreen = true;
      passe.beautyRenderTarget.samples = 4; // bordas lisas também dentro do efeito
      Object.assign(passe.configuration, {
        aoRadius: 0.22, distanceFalloff: 0.7, denoiseRadius: 10,
        color: new THREE.Color("#0a0806"),
        gammaCorrection: false,     // nossas cores já saem prontas para a tela
        transparencyAware: false,
      });
      this.passe = passe;
      this.#configurar();
    } catch (motivo) {
      console.info("Sem oclusão de ambiente neste aparelho.", motivo);
    }
  }

  #configurar() {
    const { cantos, amostras } = NIVEIS[this.nivel];
    if (!this.passe) return;
    if (!cantos) { this.passe.dispose?.(); this.passe = null; return; }
    this.passe.configuration.aoSamples = amostras;
  }

  redimensionar(largura, altura) {
    if (!this.passe) return;
    const l = Math.floor(largura * this.densidade), a = Math.floor(altura * this.densidade);
    this.passe.configuration.halfRes = l * a > PIXELS_AO_INTEIRO;
    this.passe.setSize(l, a);
  }

  /** forca 0 desenha direto na tela: é assim que p=0 fica igual à foto. */
  desenhar(forca) {
    if (this.passe && forca > 0.002) {
      this.passe.configuration.intensity = 2.6 * forca;
      this.renderizador.autoClear = true; // cada etapa do efeito começa limpa
      this.passe.render(this.renderizador, null, null, 0, false);
      this.renderizador.autoClear = false;
    } else {
      this.renderizador.clear();
      this.renderizador.render(this.cena, this.camera);
    }
  }

  /** Recebe o tempo entre dois quadros seguidos. Devolve true se baixou de nível. */
  medir(ms) {
    if (this.fixo || this.nivel === 0) return false;
    this.tempos.push(ms);
    if (this.tempos.length < AMOSTRA) return false;
    // Mediana: um engasgo isolado (outra aba, coleta de memória) não conta.
    const mediana = this.tempos.sort((a, b) => a - b)[AMOSTRA >> 1];
    this.tempos = [];
    if (mediana < LENTO) return false;
    this.nivel--;
    this.#configurar();
    return true;
  }

  destruir() { this.passe?.dispose?.(); this.passe = null; }
}
