package br.com.marcenaria;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/*
 * Ponto de partida. O Spring procura as classes a partir deste pacote e monta tudo.
 *
 * Caminho de um pedido:
 *   navegador → controller (HTTP) → service (regras) → repository (conteúdo lido dos arquivos JSON)
 * As classes de model são o formato desse conteúdo. As páginas ficam em resources/static
 * e o Spring as entrega sozinho, sem controller.
 */
@SpringBootApplication
public class MarcenariaApplication {

    public static void main(String[] args) {
        SpringApplication.run(MarcenariaApplication.class, args);
    }
}
