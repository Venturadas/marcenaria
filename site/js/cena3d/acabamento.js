/* ==========================================================================
   ACABAMENTO — leve em movimento, caprichado em repouso.

   Enquanto o móvel se mexe, o que importa é a fluidez: desenhamos menos pixels.
   Quando a imagem para, um único quadro sai em alta resolução.
   ========================================================================== */
/* Pixels desenhados por ponto da tela, em movimento: do melhor para o mais leve. */
const EM_MOVIMENTO = [1.5, 1.15, 0.85];
const EM_REPOUSO = 2;
const LENTO = 22;      // ms por quadro: acima disso a rolagem deixa de parecer lisa
const AMOSTRA = 8;     // quadros medidos antes de decidir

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

  /** Ajusta a resolução ao momento. Só mexe no tamanho se ele mudou de verdade. */
  aplicarTamanho(largura, altura) {
    const l = Math.floor(largura * this.densidade), a = Math.floor(altura * this.densidade);
    const { domElement: tela } = this.renderizador;
    if (tela.width !== l || tela.height !== a) {
      this.renderizador.setPixelRatio(this.densidade);
      this.renderizador.setSize(largura, altura, false);
    }
  }

  desenhar() {
    this.renderizador.clear();
    this.renderizador.render(this.cena, this.camera);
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
}
