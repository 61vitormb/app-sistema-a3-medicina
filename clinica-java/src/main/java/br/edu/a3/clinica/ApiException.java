package br.edu.a3.clinica;

/** Erro com status HTTP e mensagem em português, devolvido ao frontend como {"message": "..."}. */
public class ApiException extends RuntimeException {

    private final int status;

    public ApiException(int status, String message) {
        super(message);
        this.status = status;
    }

    public int getStatus() {
        return status;
    }
}
