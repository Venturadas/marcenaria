package br.com.marcenaria.repository;

import br.com.marcenaria.model.Marcenaria;
import br.com.marcenaria.model.Projeto;
import com.fasterxml.jackson.core.JsonLocation;
import com.fasterxml.jackson.core.JsonParseException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonMappingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.exc.InvalidFormatException;
import com.fasterxml.jackson.databind.exc.UnrecognizedPropertyException;
import com.fasterxml.jackson.databind.json.JsonMapper;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Repository;

/*
 * CAMADA REPOSITORY: sabe de onde vêm os dados. Aqui, de dois arquivos JSON.
 * Se um dia o site usar banco de dados, é esta a classe que muda; o resto continua igual.
 *
 * Os arquivos são lidos uma vez só, quando o site liga, e ficam na memória. Para mudar o conteúdo,
 * edite o JSON, gere o programa de novo e reinicie.
 */
@Repository
public class ConteudoRepository {

    // Regras de leitura mais rígidas que o normal, para um erro de digitação não passar em silêncio.
    private static final ObjectMapper LEITOR = JsonMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)    // "titlo" em vez de "titulo"
            .enable(DeserializationFeature.FAIL_ON_NUMBERS_FOR_ENUMS)     // "tipo": 2
            .disable(DeserializationFeature.ACCEPT_FLOAT_AS_INT)          // 15.7 viraria 15 sem avisar
            .build();

    private final List<Projeto> projetos;
    private final Marcenaria marcenaria;

    /** O Spring chama este construtor ao ligar o site. Se ele lançar erro, o site não sobe. */
    public ConteudoRepository(@Value("${marcenaria.arquivo-projetos}") Resource arquivoProjetos,
                              @Value("${marcenaria.arquivo-dados}") Resource arquivoDados) {
        Projeto[] lidos = ler(arquivoProjetos, Projeto[].class);
        ConferenciaDoConteudo.projetos(arquivoProjetos.getFilename(), lidos);
        this.projetos = List.of(lidos); // List.of cria uma lista que ninguém consegue alterar

        this.marcenaria = ler(arquivoDados, Marcenaria.class);
        ConferenciaDoConteudo.marcenaria(arquivoDados.getFilename(), marcenaria);
    }

    /** Todos os projetos, na ordem do arquivo, inclusive os não publicados. */
    public List<Projeto> projetos() {
        return projetos;
    }

    public Marcenaria marcenaria() {
        return marcenaria;
    }

    /** Converte o JSON em objetos e traduz os erros do leitor para algo que o dono do site entenda. */
    private static <T> T ler(Resource arquivo, Class<T> formato) {
        String nome = arquivo.getFilename();
        try (InputStream entrada = arquivo.getInputStream()) {
            T lido = LEITOR.readValue(entrada, formato);
            if (lido == null) {
                throw new ConteudoInvalidoException(nome + ": o arquivo está vazio.");
            }
            return lido;
        } catch (UnrecognizedPropertyException erro) {
            throw new ConteudoInvalidoException(nome + linha(erro) + ": o campo \"" + caminho(erro)
                    + "\" não existe. Confira se o nome está escrito certo.");
        } catch (InvalidFormatException erro) {
            // Se o campo é uma lista fechada (cômodo, tipo, saída), mostra as opções aceitas.
            String dica = erro.getTargetType().isEnum()
                    ? " Use um destes: " + Arrays.toString(erro.getTargetType().getEnumConstants()) + "."
                    : " Medidas são números inteiros, em milímetros.";
            throw new ConteudoInvalidoException(nome + linha(erro) + ": o valor \"" + erro.getValue()
                    + "\" não serve para \"" + caminho(erro) + "\"." + dica);
        } catch (JsonProcessingException erro) {
            // Uma vírgula faltando no meio do arquivo chega "embrulhada" em outro erro, por isso olha a causa também.
            boolean quebrado = erro instanceof JsonParseException || erro.getCause() instanceof JsonParseException;
            if (!quebrado && erro instanceof JsonMappingException formatoErrado) {
                throw new ConteudoInvalidoException(nome + linha(erro) + ": o valor de \"" + caminho(formatoErrado)
                        + "\" está num formato errado. Compare com outro projeto que funciona.");
            }
            throw new ConteudoInvalidoException(nome + linha(erro)
                    + ": o JSON está quebrado. Procure vírgula, aspas ou chave faltando ou sobrando perto daí.");
        } catch (IOException erro) {
            throw new ConteudoInvalidoException(nome + ": não foi possível ler o arquivo (" + erro.getMessage() + ").");
        }
    }

    private static String linha(JsonProcessingException erro) {
        JsonLocation local = erro.getLocation();
        return local == null ? "" : ", linha " + local.getLineNr();
    }

    /** Monta o caminho até o campo com erro, como "[0].pecas[3].tipo". A contagem começa em zero. */
    private static String caminho(JsonMappingException erro) {
        StringBuilder caminho = new StringBuilder();
        for (JsonMappingException.Reference parte : erro.getPath()) {
            if (parte.getFieldName() == null) {
                caminho.append('[').append(parte.getIndex()).append(']');
            } else {
                caminho.append(caminho.isEmpty() ? "" : ".").append(parte.getFieldName());
            }
        }
        return caminho.toString();
    }
}
