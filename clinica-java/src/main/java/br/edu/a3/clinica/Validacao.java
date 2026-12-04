package br.edu.a3.clinica;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Validação feita no backend antes de qualquer INSERT ou UPDATE. */
public final class Validacao {

    private static final Pattern DATA = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
    private static final Pattern HORA = Pattern.compile("^([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?$");
    private static final Pattern CPF = Pattern.compile("^\\d{3}\\.\\d{3}\\.\\d{3}-\\d{2}$");
    private static final Set<String> TIPOS = Set.of("PRESENCIAL", "TELECONSULTA", "DOMICILIAR");
    private static final double MAIOR_INTEIRO_SEGURO = 9007199254740991d;

    private Validacao() {
    }

    /** Converte um identificador da URL ou do corpo em número inteiro positivo. */
    public static long id(Object valor) {
        double n = numero(valor);
        if (Double.isNaN(n) || n != Math.rint(n) || n <= 0 || n > MAIOR_INTEIRO_SEGURO) {
            throw new ApiException(400, "Identificador inválido.");
        }
        return (long) n;
    }

    /**
     * Confere cada coluna do esquema e devolve os valores prontos para o SQL, na ordem do DDL.
     * Textos vazios em colunas opcionais viram NULL.
     */
    public static Map<String, Object> validar(Esquema esquema, Map<String, Object> corpo) {
        if (corpo == null) {
            throw new ApiException(400, "Envie os dados do registro.");
        }
        Map<String, Object> saida = new LinkedHashMap<>();
        for (Map.Entry<String, Object> campo : esquema.campos().entrySet()) {
            String nome = campo.getKey();
            Object regra = campo.getValue();
            Object v = corpo.get(nome);
            if (v instanceof String s) {
                v = s.trim();
            }
            if (v == null || "".equals(v)) {
                if (esquema.opcionais().contains(nome)) {
                    saida.put(nome, null);
                    continue;
                }
                throw new ApiException(400, "O campo " + nome + " é obrigatório.");
            }
            if (regra instanceof Integer max) {
                if (!(v instanceof String s) || s.length() > max) {
                    throw new ApiException(400, "O campo " + nome + " deve conter até " + max + " caracteres.");
                }
            } else {
                switch ((String) regra) {
                    case "date" -> {
                        if (!dataValida(String.valueOf(v))) {
                            throw new ApiException(400, "Data inválida em " + nome + ".");
                        }
                    }
                    case "time" -> {
                        if (!HORA.matcher(String.valueOf(v)).matches()) {
                            throw new ApiException(400, "Horário inválido.");
                        }
                    }
                    case "id" -> v = id(v);
                    case "positive" -> {
                        double n = numero(v);
                        if (Double.isNaN(n) || n != Math.rint(n) || n < 1 || n > Integer.MAX_VALUE) {
                            throw new ApiException(400, "Quantidade deve ser um inteiro positivo.");
                        }
                        v = (int) n;
                    }
                    case "decimal" -> {
                        double n = numero(v);
                        if (Double.isNaN(n) || Double.isInfinite(n) || n < 0 || n > 99999999.99
                                || Math.abs(n * 100 - Math.round(n * 100)) > 0.000001) {
                            throw new ApiException(400, "Valor cobrado inválido (até 2 casas decimais).");
                        }
                        v = BigDecimal.valueOf(n).setScale(2, RoundingMode.HALF_UP);
                    }
                    default -> throw new IllegalStateException("Regra desconhecida: " + regra);
                }
            }
            saida.put(nome, v);
        }
        if (esquema == Esquema.CONSULTAS && !TIPOS.contains((String) saida.get("tipo_consulta"))) {
            throw new ApiException(400, "Tipo de consulta inválido. Use PRESENCIAL, TELECONSULTA ou DOMICILIAR.");
        }
        if (esquema == Esquema.PACIENTES && !CPF.matcher((String) saida.get("cpf")).matches()) {
            throw new ApiException(400, "Informe o CPF no formato 000.000.000-00.");
        }
        return saida;
    }

    private static boolean dataValida(String v) {
        if (!DATA.matcher(v).matches()) {
            return false;
        }
        try {
            return LocalDate.parse(v).getYear() >= 1000;
        } catch (DateTimeParseException e) {
            return false;
        }
    }

    /** Lê números vindos como texto ("12", "45.50") ou como número JSON. */
    private static double numero(Object v) {
        if (v instanceof Number n) {
            return n.doubleValue();
        }
        if (v instanceof String s) {
            String t = s.trim();
            if (t.isEmpty()) {
                return 0;
            }
            if (!t.matches("[+-]?(\\d+\\.?\\d*|\\.\\d+)([eE][+-]?\\d+)?")) {
                return Double.NaN;
            }
            return Double.parseDouble(t);
        }
        return Double.NaN;
    }
}
