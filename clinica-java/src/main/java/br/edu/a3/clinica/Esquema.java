package br.edu.a3.clinica;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Descreve cada tabela do banco clinica_medica exatamente como no DDL:
 * nome da tabela, chave primária, colunas aceitas na entrada e suas regras,
 * colunas opcionais (gravadas como NULL) e as mensagens de erro do MySQL.
 *
 * Regras: um número = tamanho máximo do VARCHAR; "date", "time", "id",
 * "positive" (inteiro maior que zero) ou "decimal" (DECIMAL(10,2)).
 */
public record Esquema(
        String tabela,
        String pk,
        Map<String, Object> campos,
        Set<String> opcionais,
        String duplicado,
        String referenciado) {

    private static Map<String, Object> campos(Object... pares) {
        Map<String, Object> mapa = new LinkedHashMap<>();
        for (int i = 0; i < pares.length; i += 2) {
            mapa.put((String) pares[i], pares[i + 1]);
        }
        return mapa;
    }

    public static final Esquema PACIENTES = new Esquema("PACIENTE", "codigo_paciente",
            campos("nome_completo", 150, "cpf", 14, "data_nascimento", "date", "telefone", 20, "endereco", 255),
            Set.of(),
            "Já existe um paciente cadastrado com este CPF",
            "Não é possível excluir um paciente com consultas vinculadas.");

    public static final Esquema MEDICOS = new Esquema("MEDICO", "codigo_medico",
            campos("nome", 150, "crm", 20, "especialidade_principal", 100),
            Set.of(),
            "Já existe um médico cadastrado com este CRM",
            "Não é possível excluir um médico com consultas vinculadas.");

    public static final Esquema PROCEDIMENTOS = new Esquema("PROCEDIMENTO", "codigo_procedimento",
            campos("nome", 120, "categoria", 50, "descricao", 300),
            Set.of("descricao"),
            null,
            "Não é possível excluir um procedimento vinculado a uma consulta.");

    public static final Esquema CONSULTAS = new Esquema("CONSULTA", "codigo_consulta",
            campos("data_consulta", "date", "horario", "time", "tipo_consulta", 20, "motivo", 255,
                    "diagnostico", 500, "observacoes_clinicas", 500,
                    "PACIENTE_codigo_paciente", "id", "MEDICO_codigo_medico", "id"),
            Set.of("diagnostico", "observacoes_clinicas"),
            null,
            null);

    /** Entidade associativa CONSULTA_PROCEDIMENTO (PK composta). */
    public static final Esquema VINCULOS = new Esquema("CONSULTA_PROCEDIMENTO", null,
            campos("PROCEDIMENTO_codigo_procedimento", "id", "data_realizacao", "date",
                    "quantidade", "positive", "valor_cobrado", "decimal", "resultado", 500),
            Set.of("resultado"),
            "Este procedimento já está vinculado a esta consulta. Edite a quantidade ou o registro existente.",
            null);

    /** Entidade fraca ITEM_PRESCRICAO (PK composta com numero_sequencial). */
    public static final Esquema PRESCRICOES = new Esquema("ITEM_PRESCRICAO", null,
            campos("nome_medicamento", 120, "dosagem", 50, "frequencia", 80, "duracao_tratamento", 50),
            Set.of(),
            null,
            null);

    /** Converte o nome usado na URL (/api/pacientes) no esquema correspondente. */
    public static Esquema daRota(String entidade) {
        return switch (entidade) {
            case "pacientes" -> PACIENTES;
            case "medicos" -> MEDICOS;
            case "procedimentos" -> PROCEDIMENTOS;
            case "consultas" -> CONSULTAS;
            default -> throw new ApiException(404, "Rota não encontrada.");
        };
    }
}
