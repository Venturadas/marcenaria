package br.com.marcenaria.config;

import br.com.marcenaria.repository.ConteudoInvalidoException;
import org.springframework.boot.diagnostics.AbstractFailureAnalyzer;
import org.springframework.boot.diagnostics.FailureAnalysis;

/**
 * Se um arquivo de conteúdo tem erro, mostra só a explicação ao ligar o site,
 * em vez de páginas de erro técnico. Fica registrada em META-INF/spring.factories.
 */
public class ExplicaConteudoInvalido extends AbstractFailureAnalyzer<ConteudoInvalidoException> {

    @Override
    protected FailureAnalysis analyze(Throwable falha, ConteudoInvalidoException causa) {
        return new FailureAnalysis(causa.getMessage(),
                "Corrija o arquivo em src/main/resources/conteudo e ligue o site de novo.", falha);
    }
}
