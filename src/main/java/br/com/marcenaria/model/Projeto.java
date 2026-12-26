package br.com.marcenaria.model;

import java.util.List;

/*
 * CAMADA MODEL: o formato dos dados. Estas classes são o espelho de projetos.json.
 *
 * "record" é uma classe só de dados: o Java cria sozinho o construtor e os métodos de leitura
 * (projeto.titulo()), e os valores não mudam depois de criados.
 *
 * O mesmo record serve para ler o arquivo e para responder a API, porque os dois formatos são iguais.
 */
public record Projeto(
        int id,
        String slug, // o endereço do projeto: /projeto.html?slug=cozinha-em-l
        String titulo,
        Comodo comodo,
        String descricao,
        String cidade,
        Integer ano, // Integer, e não int, porque pode faltar (null)
        boolean publicado,
        boolean destaque,
        boolean medidasEstimadas,
        Foto foto,
        Medidas medidas,
        List<Canto> cantos, // nesta ordem: sup-esq, sup-dir, inf-dir, inf-esq
        List<Peca> pecas) {

    /** Tamanho em pixels, para a página reservar o espaço antes de a foto carregar. */
    public record Foto(String url, int largura, int altura, String credito) {
    }

    /** Medidas reais do retângulo da frente do móvel, em milímetros. */
    public record Medidas(int largura, int altura, int profundidade) {
    }

    /** Canto do móvel marcado na foto. De 0 a 1 está dentro dela; fora disso, o móvel aparece cortado. */
    public record Canto(Double x, Double y) {
    }
}
