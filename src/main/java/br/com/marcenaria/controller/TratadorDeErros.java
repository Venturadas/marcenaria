package br.com.marcenaria.controller;

import br.com.marcenaria.service.ProjetoNaoEncontradoException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/**
 * Lugar único onde um erro vira resposta, sempre no formato { "mensagem": "..." }.
 * Assim controller e service só lançam o erro, sem repetir try/catch.
 */
@RestControllerAdvice
public class TratadorDeErros {

    private static final Logger log = LoggerFactory.getLogger(TratadorDeErros.class);

    public record Erro(String mensagem) {
    }

    @ExceptionHandler(ProjetoNaoEncontradoException.class)
    ResponseEntity<Erro> naoEncontrado(ProjetoNaoEncontradoException erro) {
        return responder(HttpStatus.NOT_FOUND, HttpHeaders.EMPTY, erro.getMessage());
    }

    /** Um valor que não existe na lista, como ?comodo=GARAGEM. */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<Erro> parametroInvalido(MethodArgumentTypeMismatchException erro) {
        return responder(HttpStatus.BAD_REQUEST, HttpHeaders.EMPTY,
                "Valor inválido para \"" + erro.getName() + "\".");
    }

    /** Todo o resto. */
    @ExceptionHandler(Exception.class)
    ResponseEntity<Erro> outros(Exception erro) {
        // Erros do próprio Spring (página que não existe, POST numa rota de leitura) já sabem o status.
        if (erro instanceof ErrorResponse conhecido && conhecido.getStatusCode().is4xxClientError()) {
            HttpStatusCode status = conhecido.getStatusCode();
            return responder(status, conhecido.getHeaders(),
                    status.value() == 404 ? "Página não encontrada." : "Pedido inválido.");
        }
        // Falha nossa: o detalhe vai para o log e nunca para o visitante.
        log.error("Erro inesperado", erro);
        return responder(HttpStatus.INTERNAL_SERVER_ERROR, HttpHeaders.EMPTY,
                "Algo deu errado. Tente de novo em instantes.");
    }

    private static ResponseEntity<Erro> responder(HttpStatusCode status, HttpHeaders cabecalhos, String mensagem) {
        return ResponseEntity.status(status)
                .headers(cabecalhos)
                .contentType(MediaType.APPLICATION_JSON)
                .body(new Erro(mensagem));
    }
}
