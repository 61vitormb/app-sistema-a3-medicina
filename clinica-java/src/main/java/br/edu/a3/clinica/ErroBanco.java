package br.edu.a3.clinica;

import java.sql.SQLException;
import java.util.Set;

import org.springframework.jdbc.CannotGetJdbcConnectionException;

/** Traduz os erros do MySQL em mensagens em português para o usuário. */
public final class ErroBanco {

    // Códigos de erro do MySQL (https://dev.mysql.com/doc/mysql-errors/8.0/en/server-error-reference.html)
    private static final int ER_DUP_ENTRY = 1062;
    private static final Set<Integer> ER_ROW_IS_REFERENCED = Set.of(1451, 1217);
    private static final Set<Integer> ER_NO_REFERENCED_ROW = Set.of(1452, 1216);
    private static final Set<Integer> DADOS_INVALIDOS = Set.of(
            3819, // ER_CHECK_CONSTRAINT_VIOLATED
            4025, // CHECK constraint no MariaDB
            1048, // ER_BAD_NULL_ERROR
            1406, // ER_DATA_TOO_LONG
            1292, // ER_TRUNCATED_WRONG_VALUE
            1366); // ER_TRUNCATED_WRONG_VALUE_FOR_FIELD
    private static final Set<Integer> SEM_CONEXAO = Set.of(1045, 1049, 2002, 2003, 2005, 2013);

    private ErroBanco() {
    }

    public static ApiException traduzir(Exception erro, Esquema esquema) {
        if (erro instanceof ApiException api) {
            return api;
        }
        SQLException sql = encontrarSql(erro);
        int codigo = sql == null ? -1 : sql.getErrorCode();
        String estado = sql == null || sql.getSQLState() == null ? "" : sql.getSQLState();

        if (codigo == ER_DUP_ENTRY) {
            return new ApiException(400, valorOu(esquema.duplicado(), "Já existe um registro com esta chave."));
        }
        if (ER_ROW_IS_REFERENCED.contains(codigo)) {
            return new ApiException(400, valorOu(esquema.referenciado(), "Não é possível excluir um registro com vínculos existentes."));
        }
        if (ER_NO_REFERENCED_ROW.contains(codigo)) {
            return new ApiException(400, "Paciente, médico, consulta ou procedimento informado não existe.");
        }
        if (DADOS_INVALIDOS.contains(codigo)) {
            return new ApiException(400, "Os dados informados não respeitam as regras do banco.");
        }
        if (erro instanceof CannotGetJdbcConnectionException || SEM_CONEXAO.contains(codigo) || estado.startsWith("08")) {
            return new ApiException(503, "Não foi possível conectar ao MySQL. Verifique o serviço e as configurações do arquivo .env.");
        }
        System.err.println("Falha MySQL: " + (sql != null ? codigo + " " + sql.getMessage() : erro));
        return new ApiException(500, "Não foi possível concluir a operação no banco de dados.");
    }

    private static SQLException encontrarSql(Throwable erro) {
        for (Throwable t = erro; t != null; t = t.getCause()) {
            if (t instanceof SQLException sql) {
                return sql;
            }
        }
        return null;
    }

    private static String valorOu(String valor, String padrao) {
        return valor != null ? valor : padrao;
    }
}
