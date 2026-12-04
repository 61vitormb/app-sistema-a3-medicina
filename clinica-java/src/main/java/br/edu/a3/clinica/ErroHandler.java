package br.edu.a3.clinica;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Toda resposta de erro sai no formato {"message": "..."} que o frontend mostra no aviso vermelho. */
@RestControllerAdvice
public class ErroHandler {

    private static ResponseEntity<Object> resposta(int status, String mensagem) {
        return ResponseEntity.status(status).body(Map.of("message", mensagem));
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Object> api(ApiException erro) {
        return resposta(erro.getStatus(), erro.getMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Object> jsonInvalido(HttpMessageNotReadableException erro) {
        return resposta(400, "JSON inválido.");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Object> outro(Exception erro) {
        String tipo = erro.getClass().getSimpleName();
        // Rota inexistente ou método HTTP não suportado
        if (tipo.equals("NoResourceFoundException") || tipo.equals("NoHandlerFoundException")
                || tipo.equals("HttpRequestMethodNotSupportedException")) {
            return resposta(404, "Rota não encontrada.");
        }
        if (tipo.startsWith("HttpMediaType") || tipo.startsWith("MissingServletRequest")) {
            return resposta(400, "Requisição inválida.");
        }
        System.err.println("Erro inesperado: " + erro);
        return resposta(500, "Não foi possível processar a solicitação.");
    }
}
