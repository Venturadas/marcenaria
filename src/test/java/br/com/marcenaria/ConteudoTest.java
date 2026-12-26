package br.com.marcenaria;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.marcenaria.repository.ConteudoInvalidoException;
import br.com.marcenaria.repository.ConteudoRepository;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;

/** Confere a leitura dos arquivos de conteúdo: os verdadeiros passam, e cada tipo de erro é explicado. */
class ConteudoTest {

    private static final Resource DADOS = new ClassPathResource("conteudo/marcenaria.json");

    /** Se você editou o conteúdo do site e este teste falhou, a mensagem diz o que corrigir. */
    @Test
    void arquivosReaisEstaoCertos() {
        var conteudo = new ConteudoRepository(new ClassPathResource("conteudo/projetos.json"), DADOS);
        assertThat(conteudo.projetos()).isNotEmpty();
        assertThat(conteudo.marcenaria().nome()).isNotBlank();
    }

    /** Pega o arquivo de teste, que está certo, estraga um pedaço e confere a explicação. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            "slug": "sala-comum"        | "slug": "cozinha-comum"    | slug repetido
            "slug": "sala-comum"        | "slug": "Sala Comum"       | slug deve ter
            /imagens/cozinha-l.jpg      | https://outro.com/a.jpg    | foto.url deve ser
            /imagens/cozinha-l.jpg      | /imagens/../segredo.jpg    | foto.url deve ser
            /imagens/cozinha-l.jpg      | /imagens/sumiu.jpg         | não existe em static/imagens
            "comodo": "SALA"            | "comodo": "GARAGEM"        | COZINHA, SALA
            "tipo": "ELETRO"            | "tipo": "PORTAO"           | [0].pecas[0].tipo
            "saida": "ESQUERDA"         | "saida": "LADO"            | FRENTE, ESQUERDA
            "detalhe": "FORNO"          | "detalhe": "FOGAO"         | FORNO, GELADEIRA
            "largura": 3000             | "largura": 0               | maiores que zero
            "largura": 3000             | "largura": 30.5            | números inteiros
            "largura": 600              | "largura": -600            | peça 1 (Forno)
            "x": -1.5                   | "x": -2.5                  | entre -2 e 3
            { "x": 0.9, "y": 2.5 },     | ''                         | exatamente 4
            "titulo"                    | "titlo"                    | não existe
            "ano": 2026,                | "ano": 2026                | JSON está quebrado
            """, quoteCharacter = '\'')
    void explicaCadaErro(String certo, String errado, String explicacao) throws IOException {
        String original = new ClassPathResource("projetos-teste.json").getContentAsString(StandardCharsets.UTF_8);
        assertThat(original).contains(certo);
        Resource estragado = comoArquivo(original.replace(certo, errado));

        assertThatThrownBy(() -> new ConteudoRepository(estragado, DADOS))
                .isInstanceOf(ConteudoInvalidoException.class)
                .hasMessageContaining("projetos.json")
                .hasMessageContaining(explicacao);
    }

    @Test
    void whatsappPodeFicarVazioMasNaoErrado() {
        Resource projetos = new ClassPathResource("projetos-teste.json");
        assertThat(new ConteudoRepository(projetos, comoArquivo("{\"nome\":\"A\",\"whatsapp\":\"\"}"))
                .marcenaria().whatsapp()).isEmpty();
        assertThatThrownBy(() -> new ConteudoRepository(projetos,
                comoArquivo("{\"nome\":\"A\",\"whatsapp\":\"(11) 9000\"}")))
                .hasMessageContaining("whatsapp deve ter só números");
    }

    private static Resource comoArquivo(String texto) {
        return new ByteArrayResource(texto.getBytes(StandardCharsets.UTF_8)) {
            @Override
            public String getFilename() {
                return "projetos.json";
            }
        };
    }
}
