package br.edu.a3.clinica;

import java.nio.charset.StandardCharsets;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * O sistema não tem login e só escuta em 127.0.0.1. Este filtro também recusa chamadas
 * à API vindas de outros sites abertos no navegador.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) throws Exception {
                String origem = req.getHeader("Origin");
                if (origem != null && !origem.equals("http://" + req.getHeader("Host"))) {
                    res.setStatus(403);
                    res.setContentType("application/json");
                    res.setCharacterEncoding(StandardCharsets.UTF_8.name());
                    res.getWriter().write("{\"message\":\"Origem não autorizada.\"}");
                    return false;
                }
                res.setHeader("Cache-Control", "no-store");
                return true;
            }
        }).addPathPatterns("/api/**");
    }
}
