package br.com.marcenaria.service;

import br.com.marcenaria.model.Comodo;
import br.com.marcenaria.model.Projeto;
import br.com.marcenaria.repository.ConteudoRepository;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;

/*
 * CAMADA SERVICE: as regras do site. Não sabe de HTTP nem de arquivo:
 * recebe os dados do repository e decide o que o visitante pode ver e em que ordem.
 */
@Service
public class ProjetoService {

    private final ConteudoRepository conteudo;

    public ProjetoService(ConteudoRepository conteudo) {
        this.conteudo = conteudo;
    }

    /** Projetos publicados. comodo = null traz todos. */
    public List<Projeto> listar(Comodo comodo) {
        return conteudo.projetos().stream()
                .filter(Projeto::publicado)
                .filter(p -> comodo == null || p.comodo() == comodo)
                // Em Java false vem antes de true; reversed() inverte e põe os destaques no começo.
                // Quem empata continua na ordem do arquivo, então o dono escolhe a ordem no JSON.
                .sorted(Comparator.comparing(Projeto::destaque).reversed())
                .toList();
    }

    public Projeto buscar(String slug) {
        // Projeto não publicado responde igual a um que não existe, para não revelar que ele está lá.
        return conteudo.projetos().stream()
                .filter(p -> p.publicado() && p.slug().equals(slug))
                .findFirst()
                .orElseThrow(ProjetoNaoEncontradoException::new);
    }
}
