package br.com.marcenaria.model;

/** Dados da empresa dona do site: o espelho de marcenaria.json. Só o nome é obrigatório. */
public record Marcenaria(
        String nome,
        String cidade,
        String whatsapp, // só números, com 55 e DDD: é o formato que o link wa.me espera
        String email,
        String instagram,
        String sobre) {
}
