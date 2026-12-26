/* ==========================================================================
   ACABAMENTO — quantos pixels desenhar em cada aparelho.

   A conta é por orçamento de pixels, não por densidade fixa: num celular o palco é
   pequeno, então cabe a nitidez máxima da tela; numa tela grande, um pouco menos.
   A nitidez é a mesma parado ou em movimento: trocá-la no meio aparece.
   ========================================================================== */
const ORCAMENTOS = [2.4e6, 1.6e6, 1.1e6]; // pixels por quadro, do melhor para o mais leve
const DENSIDADE_MAXIMA = 3;
/* Só abaixo de 25 quadros por segundo é lentidão de verdade. O iPhone em modo de
   pouca energia trava tudo em 30, e baixar a qualidade ali não adiantaria nada. */
const LENTO = 40;      // ms por quadro
const AMOSTRA = 16;    // quadros medidos antes de decidir

export class Acabamento {
  #nivel = 0; #tempos = [];

  constructor(renderizador) { this.renderizador = renderizador; }

  /** Sombra mais leve no toque: a tela é menor e a diferença não aparece. */
  get sombra() { return matchMedia("(pointer: coarse)").matches ? 1024 : 2048; }

  /** Ajusta a resolução. Só mexe no tamanho se ele mudou de verdade. */
  aplicarTamanho(largura, altura) {
    const { renderizador } = this, { domElement: tela } = renderizador;
    // Tela comum (1 ponto = 1 pixel) desenha 1,5 e reduz: as bordas saem lisas
    const desejada = Math.min(Math.max(devicePixelRatio || 1, 1.5), DENSIDADE_MAXIMA);
    const densidade = Math.min(desejada, Math.sqrt(ORCAMENTOS[this.#nivel] / (largura * altura)));
    if (tela.width === Math.floor(largura * densidade) && tela.height === Math.floor(altura * densidade)) return;
    renderizador.setPixelRatio(densidade);
    renderizador.setSize(largura, altura, false);
  }

  /** Recebe o tempo entre dois quadros seguidos. Devolve true se passou a um nível mais leve. */
  medir(ms) {
    if (this.#nivel === ORCAMENTOS.length - 1 || ms > 250) return false;
    this.#tempos.push(ms);
    if (this.#tempos.length < AMOSTRA) return false;
    // Mediana: um engasgo isolado (outra aba, coleta de memória) não conta.
    const mediana = this.#tempos.sort((a, b) => a - b)[AMOSTRA >> 1];
    this.#tempos = [];
    if (mediana <= LENTO) return false;
    this.#nivel++;
    return true;
  }
}
