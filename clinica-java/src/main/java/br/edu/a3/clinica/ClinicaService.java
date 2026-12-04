package br.edu.a3.clinica;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.ColumnMapRowMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Todo o acesso ao banco clinica_medica. SQL puro com JdbcTemplate e parâmetros "?"
 * (prepared statements), sem ORM. Os nomes de tabelas e colunas vêm apenas da classe
 * Esquema, nunca do usuário.
 */
@Service
public class ClinicaService {

    private static final String SELECT_CONSULTA = """
            SELECT c.*, p.nome_completo AS nome_paciente, p.cpf AS cpf_paciente,
                   m.nome AS nome_medico, m.especialidade_principal,
                   (SELECT COUNT(*) FROM CONSULTA_PROCEDIMENTO cp WHERE cp.CONSULTA_codigo_consulta = c.codigo_consulta) AS total_procedimentos,
                   (SELECT COUNT(*) FROM ITEM_PRESCRICAO ip WHERE ip.CONSULTA_codigo_consulta = c.codigo_consulta) AS total_prescricoes
              FROM CONSULTA c
             INNER JOIN PACIENTE p ON p.codigo_paciente = c.PACIENTE_codigo_paciente
             INNER JOIN MEDICO m ON m.codigo_medico = c.MEDICO_codigo_medico""";

    private static final String SELECT_DASHBOARD = """
            SELECT (SELECT COUNT(*) FROM PACIENTE) AS pacientes,
                   (SELECT COUNT(*) FROM MEDICO) AS medicos,
                   (SELECT COUNT(*) FROM CONSULTA) AS consultas,
                   (SELECT COUNT(*) FROM CONSULTA WHERE diagnostico IS NULL) AS agendadas,
                   (SELECT COUNT(*) FROM CONSULTA WHERE diagnostico IS NOT NULL) AS realizadas,
                   (SELECT COALESCE(SUM(quantidade), 0) FROM CONSULTA_PROCEDIMENTO) AS procedimentos_realizados,
                   (SELECT COUNT(*) FROM CONSULTA_PROCEDIMENTO) AS vinculos,
                   (SELECT COALESCE(SUM(quantidade * valor_cobrado), 0) FROM CONSULTA_PROCEDIMENTO) AS faturamento,
                   (SELECT COUNT(*) FROM PROCEDIMENTO) AS catalogo,
                   (SELECT COUNT(*) FROM ITEM_PRESCRICAO) AS prescricoes,
                   (SELECT COUNT(*) FROM CONSULTA WHERE tipo_consulta = 'PRESENCIAL') AS tipo_presencial,
                   (SELECT COUNT(*) FROM CONSULTA WHERE tipo_consulta = 'TELECONSULTA') AS tipo_teleconsulta,
                   (SELECT COUNT(*) FROM CONSULTA WHERE tipo_consulta = 'DOMICILIAR') AS tipo_domiciliar""";

    /**
     * Lê DATE e TIME como texto ("2026-12-01", "09:30:00"), sem conversão de fuso horário.
     * Equivale ao dateStrings: true da versão Node.js.
     */
    private static final ColumnMapRowMapper LINHA = new ColumnMapRowMapper() {
        @Override
        protected Object getColumnValue(ResultSet rs, int indice) throws SQLException {
            int tipo = rs.getMetaData().getColumnType(indice);
            if (tipo == Types.DATE || tipo == Types.TIME || tipo == Types.TIMESTAMP) {
                return rs.getString(indice);
            }
            return super.getColumnValue(rs, indice);
        }
    };

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transacao;

    public ClinicaService(JdbcTemplate jdbc, PlatformTransactionManager transacoes) {
        this.jdbc = jdbc;
        this.transacao = new TransactionTemplate(transacoes);
    }

    private List<Map<String, Object>> consultar(String sql, Object... parametros) {
        return jdbc.query(sql, LINHA, parametros);
    }

    private Map<String, Object> umRegistro(String mensagem404, String sql, Object... parametros) {
        List<Map<String, Object>> linhas = consultar(sql, parametros);
        if (linhas.isEmpty()) {
            throw new ApiException(404, mensagem404);
        }
        return linhas.get(0);
    }

    private static Map<String, Object> mensagem(String texto, Object... extras) {
        Map<String, Object> corpo = new LinkedHashMap<>();
        corpo.put("message", texto);
        for (int i = 0; i < extras.length; i += 2) {
            corpo.put((String) extras[i], extras[i + 1]);
        }
        return corpo;
    }

    private void consultaExiste(long idConsulta) {
        umRegistro("Registro não encontrado.", "SELECT codigo_consulta FROM CONSULTA WHERE codigo_consulta = ?", idConsulta);
    }

    // ---------- Status e dashboard ----------

    public void testarConexao() {
        jdbc.queryForObject("SELECT 1 AS conectado", Integer.class);
    }

    public Map<String, Object> dashboard() {
        return consultar(SELECT_DASHBOARD).get(0);
    }

    // ---------- PACIENTE, MEDICO, PROCEDIMENTO e CONSULTA ----------

    public List<Map<String, Object>> listar(Esquema e, String tipo, String medico) {
        if (e != Esquema.CONSULTAS) {
            return consultar("SELECT * FROM " + e.tabela() + " ORDER BY " + e.pk() + " ASC");
        }
        List<String> condicoes = new ArrayList<>();
        List<Object> parametros = new ArrayList<>();
        if (tipo != null && !tipo.isEmpty()) {
            condicoes.add("c.tipo_consulta = ?");
            parametros.add(tipo);
        }
        if (medico != null && !medico.isEmpty()) {
            condicoes.add("c.MEDICO_codigo_medico = ?");
            parametros.add(Validacao.id(medico));
        }
        String sql = SELECT_CONSULTA
                + (condicoes.isEmpty() ? "" : " WHERE " + String.join(" AND ", condicoes))
                + " ORDER BY c.data_consulta DESC, c.horario DESC";
        return consultar(sql, parametros.toArray());
    }

    public Map<String, Object> buscar(Esquema e, long id) {
        String sql = e == Esquema.CONSULTAS
                ? SELECT_CONSULTA + " WHERE c.codigo_consulta = ?"
                : "SELECT * FROM " + e.tabela() + " WHERE " + e.pk() + " = ?";
        return umRegistro("Registro não encontrado.", sql, id);
    }

    public Map<String, Object> inserir(Esquema e, Map<String, Object> corpo) {
        Map<String, Object> dados = Validacao.validar(e, corpo);
        String colunas = String.join(", ", dados.keySet());
        String marcadores = dados.keySet().stream().map(c -> "?").collect(Collectors.joining(", "));
        String sql = "INSERT INTO " + e.tabela() + " (" + colunas + ") VALUES (" + marcadores + ")";
        Object[] valores = dados.values().toArray();

        KeyHolder chave = new GeneratedKeyHolder();
        jdbc.update(conexao -> {
            PreparedStatement ps = conexao.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            for (int i = 0; i < valores.length; i++) {
                ps.setObject(i + 1, valores[i]);
            }
            return ps;
        }, chave);
        return mensagem("Registro cadastrado com sucesso no MySQL.", e.pk(), chave.getKey().longValue());
    }

    public Map<String, Object> atualizar(Esquema e, long id, Map<String, Object> corpo) {
        Map<String, Object> dados = Validacao.validar(e, corpo);
        buscar(e, id);
        String atribuicoes = dados.keySet().stream().map(c -> c + " = ?").collect(Collectors.joining(", "));
        List<Object> valores = new ArrayList<>(dados.values());
        valores.add(id);
        jdbc.update("UPDATE " + e.tabela() + " SET " + atribuicoes + " WHERE " + e.pk() + " = ?", valores.toArray());
        return mensagem("Registro atualizado com sucesso no MySQL.");
    }

    public Map<String, Object> excluir(Esquema e, long id) {
        int linhas = jdbc.update("DELETE FROM " + e.tabela() + " WHERE " + e.pk() + " = ?", id);
        if (linhas == 0) {
            throw new ApiException(404, "Registro não encontrado.");
        }
        return mensagem("Registro excluído com sucesso no MySQL.");
    }

    // ---------- CONSULTA_PROCEDIMENTO (entidade associativa, PK composta) ----------

    public List<Map<String, Object>> listarVinculos(long idConsulta) {
        consultaExiste(idConsulta);
        return consultar("""
                SELECT cp.*, p.nome, p.categoria, (cp.quantidade * cp.valor_cobrado) AS valor_total
                  FROM CONSULTA_PROCEDIMENTO cp
                 INNER JOIN PROCEDIMENTO p ON p.codigo_procedimento = cp.PROCEDIMENTO_codigo_procedimento
                 WHERE cp.CONSULTA_codigo_consulta = ?
                 ORDER BY cp.PROCEDIMENTO_codigo_procedimento""", idConsulta);
    }

    public Map<String, Object> buscarVinculo(long idConsulta, long idProcedimento) {
        return umRegistro("Procedimento vinculado não encontrado.",
                "SELECT * FROM CONSULTA_PROCEDIMENTO WHERE CONSULTA_codigo_consulta = ? AND PROCEDIMENTO_codigo_procedimento = ?",
                idConsulta, idProcedimento);
    }

    public Map<String, Object> inserirVinculo(long idConsulta, Map<String, Object> corpo) {
        Map<String, Object> b = Validacao.validar(Esquema.VINCULOS, corpo);
        jdbc.update("""
                INSERT INTO CONSULTA_PROCEDIMENTO
                    (CONSULTA_codigo_consulta, PROCEDIMENTO_codigo_procedimento, data_realizacao, quantidade, valor_cobrado, resultado)
                VALUES (?, ?, ?, ?, ?, ?)""",
                idConsulta, b.get("PROCEDIMENTO_codigo_procedimento"), b.get("data_realizacao"),
                b.get("quantidade"), b.get("valor_cobrado"), b.get("resultado"));
        return mensagem("Procedimento vinculado com sucesso no MySQL.",
                "CONSULTA_codigo_consulta", idConsulta,
                "PROCEDIMENTO_codigo_procedimento", b.get("PROCEDIMENTO_codigo_procedimento"));
    }

    public Map<String, Object> atualizarVinculo(long idConsulta, long idProcedimento, Map<String, Object> corpo) {
        Map<String, Object> entrada = new LinkedHashMap<>(corpo == null ? Map.of() : corpo);
        entrada.put("PROCEDIMENTO_codigo_procedimento", idProcedimento);
        Map<String, Object> b = Validacao.validar(Esquema.VINCULOS, entrada);
        buscarVinculo(idConsulta, idProcedimento);
        jdbc.update("""
                UPDATE CONSULTA_PROCEDIMENTO
                   SET data_realizacao = ?, quantidade = ?, valor_cobrado = ?, resultado = ?
                 WHERE CONSULTA_codigo_consulta = ? AND PROCEDIMENTO_codigo_procedimento = ?""",
                b.get("data_realizacao"), b.get("quantidade"), b.get("valor_cobrado"), b.get("resultado"),
                idConsulta, idProcedimento);
        return mensagem("Procedimento atualizado com sucesso no MySQL.");
    }

    public Map<String, Object> excluirVinculo(long idConsulta, long idProcedimento) {
        int linhas = jdbc.update(
                "DELETE FROM CONSULTA_PROCEDIMENTO WHERE CONSULTA_codigo_consulta = ? AND PROCEDIMENTO_codigo_procedimento = ?",
                idConsulta, idProcedimento);
        if (linhas == 0) {
            throw new ApiException(404, "Procedimento vinculado não encontrado.");
        }
        return mensagem("Procedimento removido com sucesso no MySQL.");
    }

    // ---------- ITEM_PRESCRICAO (entidade fraca, PK composta) ----------

    public List<Map<String, Object>> listarPrescricoes(long idConsulta) {
        consultaExiste(idConsulta);
        return consultar("SELECT * FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ? ORDER BY numero_sequencial", idConsulta);
    }

    public Map<String, Object> buscarPrescricao(long idConsulta, long numeroSequencial) {
        return umRegistro("Item de prescrição não encontrado.",
                "SELECT * FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ? AND numero_sequencial = ?",
                idConsulta, numeroSequencial);
    }

    /**
     * Gera o próximo numero_sequencial dentro da consulta numa transação. A linha da
     * CONSULTA é travada com FOR UPDATE para que dois cadastros simultâneos não recebam
     * o mesmo número.
     */
    public Map<String, Object> inserirPrescricao(long idConsulta, Map<String, Object> corpo) {
        Map<String, Object> b = Validacao.validar(Esquema.PRESCRICOES, corpo);
        Integer sequencial = transacao.execute(status -> {
            umRegistro("Registro não encontrado.",
                    "SELECT codigo_consulta FROM CONSULTA WHERE codigo_consulta = ? FOR UPDATE", idConsulta);
            Integer proximo = jdbc.queryForObject(
                    "SELECT COALESCE(MAX(numero_sequencial), 0) + 1 AS proximo FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ?",
                    Integer.class, idConsulta);
            jdbc.update("""
                    INSERT INTO ITEM_PRESCRICAO
                        (numero_sequencial, CONSULTA_codigo_consulta, nome_medicamento, dosagem, frequencia, duracao_tratamento)
                    VALUES (?, ?, ?, ?, ?, ?)""",
                    proximo, idConsulta, b.get("nome_medicamento"), b.get("dosagem"),
                    b.get("frequencia"), b.get("duracao_tratamento"));
            return proximo;
        });
        return mensagem("Medicamento prescrito com sucesso no MySQL.",
                "numero_sequencial", sequencial, "CONSULTA_codigo_consulta", idConsulta);
    }

    public Map<String, Object> atualizarPrescricao(long idConsulta, long numeroSequencial, Map<String, Object> corpo) {
        Map<String, Object> b = Validacao.validar(Esquema.PRESCRICOES, corpo);
        buscarPrescricao(idConsulta, numeroSequencial);
        jdbc.update("""
                UPDATE ITEM_PRESCRICAO
                   SET nome_medicamento = ?, dosagem = ?, frequencia = ?, duracao_tratamento = ?
                 WHERE CONSULTA_codigo_consulta = ? AND numero_sequencial = ?""",
                b.get("nome_medicamento"), b.get("dosagem"), b.get("frequencia"), b.get("duracao_tratamento"),
                idConsulta, numeroSequencial);
        return mensagem("Prescrição atualizada com sucesso no MySQL.");
    }

    public Map<String, Object> excluirPrescricao(long idConsulta, long numeroSequencial) {
        int linhas = jdbc.update(
                "DELETE FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ? AND numero_sequencial = ?",
                idConsulta, numeroSequencial);
        if (linhas == 0) {
            throw new ApiException(404, "Item de prescrição não encontrado.");
        }
        return mensagem("Item de prescrição excluído com sucesso no MySQL.");
    }
}
