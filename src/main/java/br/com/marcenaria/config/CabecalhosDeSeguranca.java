package br.com.marcenaria.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/*
 * CAMADA CONFIG: ajustes que valem para o site inteiro.
 *
 * Um filtro roda em todo pedido, antes do controller. Este acrescenta à resposta
 * cabeçalhos que mandam o navegador ser mais cuidadoso.
 */
@Component
public class CabecalhosDeSeguranca extends OncePerRequestFilter {

    // O que as páginas podem carregar: só arquivos do próprio site. Script escrito direto no HTML
    // também não roda. data: e blob: nas imagens são para as texturas que o 3D cria na hora.
    // frame-ancestors impede outro site de mostrar o nosso dentro do dele.
    private static final String CSP = "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; "
            + "base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

    @Override
    protected void doFilterInternal(HttpServletRequest pedido, HttpServletResponse resposta, FilterChain proximo)
            throws ServletException, IOException {
        resposta.setHeader("Content-Security-Policy", CSP);
        // O navegador respeita o tipo informado, sem tentar adivinhar que uma imagem é um script.
        resposta.setHeader("X-Content-Type-Options", "nosniff");
        proximo.doFilter(pedido, resposta); // sem esta linha o pedido pararia aqui
    }
}
