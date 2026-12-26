/* ==========================================================================
   ACABAMENTO — leve em movimento, caprichado em repouso.

   Enquanto a pessoa rola, o que importa é a fluidez: desenhamos menos pixels e
   sem efeitos caros. Quando a imagem para, há tempo de sobra: um único quadro sai
   em alta resolução e, no computador, com o N8AO (vendor/n8ao), que escurece de
   leve os encontros entre chapas, onde a luz de verdade não chega.
   ========================================================================== */
import * as THREE from "../../vendor/three/three.module.js";

/* Pixels desenhados por ponto da tela, em movimento: do melhor para o mais leve. */
const EM_MOVIMENTO = [1.5, 1.15, 0.85];
const EM_REPOUSO = 2;
const LENTO = 22;      // ms por quadro: acima disso a rolagem deixa de parecer lisa
const AMOSTRA = 8;     // quadros medidos antes de decidir
const PIXELS_AO_INTEIRO = 1.6e6; // acima disso a oclusão é calculada na metade do tamanho

export class Acabamento {
  constructor(renderizador, cena, camera) {
    Object.assign(this, { renderizador, cena, camera });
    this.toque = matchMedia("(pointer: coarse)").matches;
    this.nivel = this.toque ? 1 : 0;
    this.repouso = false;
    this.tempos = [];
  }

  get densidade() {
    const tela = devicePixelRatio || 1;
    return this.repouso ? Math.min(Math.max(tela, 1.5), EM_REPOUSO) : Math.min(tela, EM_MOVIMENTO[this.nivel]);
  }
  get sombra() { return this.toque ? 1024 : 2048; }

  /* O celular nem baixa o N8AO. Se falhar no computador, segue sem ele. */
  async preparar() {
    if (this.toque) return;
    try {
      const { N8AOPass } = await import("../../vendor/n8ao/n8ao.js");
      const passe = new N8AOPass(this.cena, this.camera, 4, 4);
      passe.renderToScreen = true;
      passe.beautyRenderTarget.samples = 4; // bordas lisas também dentro do efeito
      Object.assign(passe.configuration, {
        aoRadius: 0.22, distanceFalloff: 0.7, denoiseRadius: 10, aoSamples: 16,
        color: new THREE.Color("#120b07"),
        gammaCorrection: false,     // nossas cores já saem prontas para a tela
        transparencyAware: false,
      });
      this.passe = passe;
    } catch (motivo) {
      console.info("Sem oclusão de ambiente neste aparelho.", motivo);
    }
  }

  /** Ajusta a resolução ao momento. Só mexe no tamanho se ele mudou de verdade. */
  aplicarTamanho(largura, altura) {
    const l = Math.floor(largura * this.densidade), a = Math.floor(altura * this.densidade);
    const { domElement: tela } = this.renderizador;
    if (tela.width !== l || tela.height !== a) {
      this.renderizador.setPixelRatio(this.densidade);
      this.renderizador.setSize(largura, altura, false);
    }
    if (this.repouso && this.passe) {
      this.passe.configuration.halfRes = l * a > PIXELS_AO_INTEIRO;
      this.passe.setSize(l, a);
    }
  }

  /** forca 0 dispensa o efeito: é assim que p=0 fica igual à foto. */
  desenhar(forca) {
    if (this.repouso && this.passe && forca > 0.002) {
      this.passe.configuration.intensity = 2.6 * forca;
      this.renderizador.autoClear = true; // cada etapa do efeito começa limpa
      this.passe.render(this.renderizador, null, null, 0, false);
      this.renderizador.autoClear = false;
    } else {
      this.renderizador.clear();
      this.renderizador.render(this.cena, this.camera);
    }
  }

  /** Recebe o tempo entre dois quadros seguidos e alivia se o aparelho não acompanha. */
  medir(ms) {
    if (this.nivel === EM_MOVIMENTO.length - 1) return;
    this.tempos.push(ms);
    if (this.tempos.length < AMOSTRA) return;
    // Mediana: um engasgo isolado (outra aba, coleta de memória) não conta.
    const mediana = this.tempos.sort((a, b) => a - b)[AMOSTRA >> 1];
    this.tempos = [];
    if (mediana > LENTO) this.nivel++;
  }

  destruir() { this.passe?.dispose?.(); this.passe = null; }
}
