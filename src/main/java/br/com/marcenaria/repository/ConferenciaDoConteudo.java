package br.com.marcenaria.repository;

import br.com.marcenaria.model.Marcenaria;
import br.com.marcenaria.model.Peca;
import br.com.marcenaria.model.Projeto;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.core.io.ClassPathResource;

/**
 * Confere se o conteúdo dos arquivos faz sentido, antes de o site abrir.
 * Junta todos os problemas numa mensagem só, para o dono corrigir tudo de uma vez.
 */
class ConferenciaDoConteudo {

    private static final int MAXIMO_DE_PECAS = 60; // acima disso o 3D pesa no celular

    private final List<String> problemas = new ArrayList<>();

    static void projetos(String arquivo, Projeto[] projetos) {
        ConferenciaDoConteudo conferencia = new ConferenciaDoConteudo();
        Set<String> slugs = new HashSet<>();
        Set<Integer> ids = new HashSet<>();
        for (int i = 0; i < projetos.length; i++) {
            Projeto p = projetos[i];
            if (p == null) {
                conferencia.problemas.add("projeto " + (i + 1) + ": está vazio");
                continue;
            }
            // add devolve false quando o valor já estava no conjunto, ou seja, quando é repetido.
            String onde = "projeto " + (i + 1) + " (" + p.slug() + ")";
            conferencia.exigir(slugs.add(p.slug()), onde, "slug repetido; cada projeto precisa do seu");
            conferencia.exigir(ids.add(p.id()), onde, "id repetido: " + p.id());
            conferencia.projeto(onde, p);
        }
        conferencia.concluir(arquivo);
    }

    static void marcenaria(String arquivo, Marcenaria m) {
        ConferenciaDoConteudo conferencia = new ConferenciaDoConteudo();
        conferencia.exigir(preenchido(m.nome()), "marcenaria", "falta o nome");
        // Vazio é aceito: o site apenas não mostra o botão do WhatsApp.
        conferencia.exigir(!preenchido(m.whatsapp()) || m.whatsapp().matches("55\\d{10,11}"), "marcenaria",
                "whatsapp deve ter só números, com 55 e DDD, como 5511900000000");
        conferencia.concluir(arquivo);
    }

    private void projeto(String onde, Projeto p) {
        exigir(p.slug() != null && p.slug().matches("[a-z0-9]+(-[a-z0-9]+)*"), onde,
                "slug deve ter só letras minúsculas sem acento, números e hífen");
        exigir(preenchido(p.titulo()), onde, "falta o titulo");
        exigir(p.comodo() != null, onde, "falta o comodo");
        foto(onde, p.foto());

        Projeto.Medidas m = p.medidas();
        exigir(m != null && m.largura() > 0 && m.altura() > 0 && m.profundidade() > 0, onde,
                "medidas precisa de largura, altura e profundidade maiores que zero");

        // Sem os 4 cantos não dá para calcular de onde a foto foi tirada.
        exigir(p.cantos() != null && p.cantos().size() == 4, onde, "cantos precisa ter exatamente 4 pontos");
        if (p.cantos() != null) {
            exigir(p.cantos().stream().allMatch(c -> c != null && noAlcance(c.x()) && noAlcance(c.y())), onde,
                    "cada canto precisa de x e y entre -2 e 3");
        }

        if (p.pecas() == null) {
            problemas.add(onde + ": falta a lista pecas");
            return;
        }
        exigir(p.pecas().size() <= MAXIMO_DE_PECAS, onde, "tem mais de " + MAXIMO_DE_PECAS + " peças");
        Set<Integer> ids = new HashSet<>();
        for (int i = 0; i < p.pecas().size(); i++) {
            Peca peca = p.pecas().get(i);
            if (peca == null) {
                problemas.add(onde + ", peça " + (i + 1) + ": está vazia");
                continue;
            }
            String ondePeca = onde + ", peça " + (i + 1) + " (" + peca.nome() + ")";
            exigir(ids.add(peca.id()), ondePeca, "id repetido neste projeto: " + peca.id());
            peca(ondePeca, peca);
        }
    }

    private void foto(String onde, Projeto.Foto foto) {
        // Só fotos do próprio site. O padrão também barra "../" no meio do caminho.
        if (foto == null || foto.url() == null
                || !foto.url().matches("/imagens/[A-Za-z0-9_-]+\\.(jpg|jpeg|png|webp)")) {
            problemas.add(onde + ": foto.url deve ser uma imagem de /imagens/, como /imagens/cozinha.jpg");
            return;
        }
        exigir(new ClassPathResource("static" + foto.url()).exists(), onde,
                "a foto " + foto.url() + " não existe em static/imagens");
        exigir(foto.largura() > 0 && foto.altura() > 0, onde, "foto precisa de largura e altura em pixels");
    }

    private void peca(String onde, Peca peca) {
        exigir(preenchido(peca.nome()), onde, "falta o nome");
        exigir(peca.tipo() != null, onde, "falta o tipo");
        exigir(peca.cor() != null && peca.cor().matches("#[0-9a-fA-F]{6}"), onde,
                "cor deve ser como #a9794f");
        exigir(peca.largura() > 0 && peca.altura() > 0 && peca.profundidade() > 0, onde,
                "largura, altura e profundidade devem ser maiores que zero");
        exigir(peca.prateleiras() == null || peca.prateleiras() >= 0, onde, "prateleiras não pode ser negativo");
    }

    private void exigir(boolean certo, String onde, String problema) {
        if (!certo) {
            problemas.add(onde + ": " + problema);
        }
    }

    private void concluir(String arquivo) {
        if (!problemas.isEmpty()) {
            throw new ConteudoInvalidoException(
                    arquivo + " tem erros:\n  - " + String.join("\n  - ", problemas));
        }
    }

    private static boolean noAlcance(Double valor) {
        return valor != null && valor >= -2 && valor <= 3;
    }

    private static boolean preenchido(String texto) {
        return texto != null && !texto.isBlank();
    }
}
