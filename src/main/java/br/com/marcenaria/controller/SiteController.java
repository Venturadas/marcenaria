package br.com.marcenaria.controller;

import br.com.marcenaria.model.Comodo;
import br.com.marcenaria.model.Marcenaria;
import br.com.marcenaria.model.Projeto;
import br.com.marcenaria.repository.ConteudoRepository;
import br.com.marcenaria.service.ProjetoService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/*
 * CAMADA CONTROLLER: a porta de entrada HTTP. Liga cada endereço a um método,
 * e o Spring transforma o que o método devolve em JSON. Regras não ficam aqui.
 *
 * Só existe @GetMapping (leitura): ninguém consegue alterar o site pela internet.
 */
@RestController
@RequestMapping("/api")
public class SiteController {

    private final ProjetoService projetos;
    private final ConteudoRepository conteudo;

    public SiteController(ProjetoService projetos, ConteudoRepository conteudo) {
        this.projetos = projetos;
        this.conteudo = conteudo;
    }

    /** /api/projetos ou /api/projetos?comodo=COZINHA */
    @GetMapping("/projetos")
    public List<Projeto> listar(@RequestParam(required = false) Comodo comodo) {
        return projetos.listar(comodo);
    }

    @GetMapping("/projetos/{slug}")
    public Projeto buscar(@PathVariable String slug) {
        return projetos.buscar(slug);
    }

    // Aqui não há regra nenhuma a aplicar, então vai direto ao repository.
    @GetMapping("/marcenaria")
    public Marcenaria marcenaria() {
        return conteudo.marcenaria();
    }
}
