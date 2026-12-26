package br.com.marcenaria.model;

/**
 * Uma peça do móvel, em milímetros. (x, y, z) é o canto inferior-esquerdo-frontal
 * e pode ser negativo, como na perna lateral de uma cozinha em L.
 */
public record Peca(
        int id,
        String nome,
        TipoPeca tipo,
        String material,
        String cor,
        int x, int y, int z,
        int largura, int altura, int profundidade,
        Saida saida,
        Integer prateleiras, // opcional: quantas prateleiras desenhar dentro de uma CAIXA
        Detalhe detalhe) {   // opcional

    // Este bloco roda ao criar cada peça. Quem não informa a saída desliza para a frente.
    public Peca {
        if (saida == null) {
            saida = Saida.FRENTE;
        }
    }
}
