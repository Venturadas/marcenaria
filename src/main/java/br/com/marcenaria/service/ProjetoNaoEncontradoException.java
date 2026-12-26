package br.com.marcenaria.service;

/** O endereço pedido não é de nenhum projeto publicado. */
public class ProjetoNaoEncontradoException extends RuntimeException {

    public ProjetoNaoEncontradoException() {
        super("Projeto não encontrado.");
    }
}
