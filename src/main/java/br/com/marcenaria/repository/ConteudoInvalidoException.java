package br.com.marcenaria.repository;

/** Um arquivo de conteúdo tem erro. O site não sobe assim, e a mensagem diz o que corrigir. */
public class ConteudoInvalidoException extends RuntimeException {

    public ConteudoInvalidoException(String mensagem) {
        super(mensagem);
    }
}
