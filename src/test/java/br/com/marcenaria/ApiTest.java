package br.com.marcenaria;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

/** Faz pedidos de mentira à API, com um arquivo de projetos só dos testes (src/test/resources). */
@SpringBootTest(properties = "marcenaria.arquivo-projetos=classpath:projetos-teste.json")
@AutoConfigureMockMvc
class ApiTest {

    @Autowired
    MockMvc site;

    @Test
    void listaSoPublicadosComDestaquePrimeiro() throws Exception {
        site.perform(get("/api/projetos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].slug").value("cozinha-destaque"))
                .andExpect(jsonPath("$[1].slug").value("sala-comum"))
                .andExpect(jsonPath("$[2].slug").value("cozinha-comum"));
    }

    @Test
    void filtraPorComodo() throws Exception {
        site.perform(get("/api/projetos").param("comodo", "SALA"))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].slug").value("sala-comum"));
        site.perform(get("/api/projetos").param("comodo", "BANHEIRO"))
                .andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }

    @Test
    void comodoQueNaoExisteResponde400() throws Exception {
        site.perform(get("/api/projetos").param("comodo", "GARAGEM"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensagem").value(containsString("comodo")));
    }

    @Test
    void mostraProjetoCompleto() throws Exception {
        site.perform(get("/api/projetos/cozinha-destaque"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.medidasEstimadas").value(true))
                .andExpect(jsonPath("$.cantos[0].x").value(-1.5))
                .andExpect(jsonPath("$.pecas[0].z").value(-600))
                .andExpect(jsonPath("$.pecas[0].saida").value("ESQUERDA"))
                .andExpect(jsonPath("$.pecas[0].detalhe").value("FORNO"))
                .andExpect(jsonPath("$.pecas[1].prateleiras").value(2))
                .andExpect(jsonPath("$.pecas[1].saida").value("FRENTE")); // não veio no arquivo: é o padrão
    }

    @Test
    void rascunhoEInexistenteRespondem404Iguais() throws Exception {
        for (String slug : new String[] {"cozinha-rascunho", "nao-existe"}) {
            site.perform(get("/api/projetos/" + slug))
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.mensagem").value("Projeto não encontrado."));
        }
    }

    @Test
    void paginaInexistenteEEscritaRespondemNoFormatoDeErro() throws Exception {
        site.perform(get("/nao-existe.html"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensagem").value("Página não encontrada."));
        site.perform(post("/api/projetos"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.mensagem").value("Pedido inválido."));
    }

    @Test
    void mandaCabecalhosDeSegurancaNaApiENosArquivos() throws Exception {
        for (String endereco : new String[] {"/api/marcenaria", "/css/base.css"}) {
            site.perform(get(endereco))
                    .andExpect(status().isOk())
                    .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                    .andExpect(header().string("Content-Security-Policy", containsString("img-src 'self' data: blob:")))
                    .andExpect(header().string("Content-Security-Policy", not(containsString("unsafe"))));
        }
    }
}
