package br.edu.a3.clinica;

import java.util.Map;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Rotas REST usadas pelo frontend (mesmas da versão Node.js):
 *   /api/status, /api/dashboard
 *   /api/{pacientes|medicos|procedimentos|consultas}[/{id}]
 *   /api/consultas/{idConsulta}/procedimentos[/{idProcedimento}]  (CONSULTA_PROCEDIMENTO)
 *   /api/consultas/{idConsulta}/prescricoes[/{numeroSequencial}]  (ITEM_PRESCRICAO)
 */
@RestController
@RequestMapping("/api")
public class ApiController {

    private final ClinicaService servico;
    private final String nomeBanco;

    public ApiController(ClinicaService servico, @Value("${DB_NAME:clinica_medica}") String nomeBanco) {
        this.servico = servico;
        this.nomeBanco = nomeBanco;
    }

    /** Executa a operação e converte erros do MySQL em mensagens específicas da tabela. */
    private static ResponseEntity<Object> executar(Esquema esquema, HttpStatus sucesso, Supplier<Object> operacao) {
        try {
            return ResponseEntity.status(sucesso).body(operacao.get());
        } catch (RuntimeException erro) {
            throw ErroBanco.traduzir(erro, esquema);
        }
    }

    private static ResponseEntity<Object> ok(Esquema esquema, Supplier<Object> operacao) {
        return executar(esquema, HttpStatus.OK, operacao);
    }

    // ---------- Status e dashboard ----------

    @GetMapping("/status")
    public ResponseEntity<Object> status() {
        return ok(Esquema.CONSULTAS, () -> {
            servico.testarConexao();
            return Map.of("connected", true, "database", nomeBanco);
        });
    }

    @GetMapping("/dashboard")
    public ResponseEntity<Object> dashboard() {
        return ok(Esquema.CONSULTAS, servico::dashboard);
    }

    // ---------- PACIENTE, MEDICO, PROCEDIMENTO e CONSULTA ----------

    @GetMapping("/{entidade:pacientes|medicos|procedimentos|consultas}")
    public ResponseEntity<Object> listar(@PathVariable("entidade") String entidade,
                                         @RequestParam(value = "tipo", required = false) String tipo,
                                         @RequestParam(value = "medico", required = false) String medico) {
        Esquema e = Esquema.daRota(entidade);
        return ok(e, () -> servico.listar(e, tipo, medico));
    }

    @GetMapping("/{entidade:pacientes|medicos|procedimentos|consultas}/{id}")
    public ResponseEntity<Object> buscar(@PathVariable("entidade") String entidade, @PathVariable("id") String id) {
        Esquema e = Esquema.daRota(entidade);
        return ok(e, () -> servico.buscar(e, Validacao.id(id)));
    }

    @PostMapping("/{entidade:pacientes|medicos|procedimentos|consultas}")
    public ResponseEntity<Object> inserir(@PathVariable("entidade") String entidade,
                                          @RequestBody(required = false) Map<String, Object> corpo) {
        Esquema e = Esquema.daRota(entidade);
        return executar(e, HttpStatus.CREATED, () -> servico.inserir(e, corpo));
    }

    @PutMapping("/{entidade:pacientes|medicos|procedimentos|consultas}/{id}")
    public ResponseEntity<Object> atualizar(@PathVariable("entidade") String entidade, @PathVariable("id") String id,
                                            @RequestBody(required = false) Map<String, Object> corpo) {
        Esquema e = Esquema.daRota(entidade);
        return ok(e, () -> servico.atualizar(e, Validacao.id(id), corpo));
    }

    @DeleteMapping("/{entidade:pacientes|medicos|procedimentos|consultas}/{id}")
    public ResponseEntity<Object> excluir(@PathVariable("entidade") String entidade, @PathVariable("id") String id) {
        Esquema e = Esquema.daRota(entidade);
        return ok(e, () -> servico.excluir(e, Validacao.id(id)));
    }

    // ---------- CONSULTA_PROCEDIMENTO ----------

    @GetMapping("/consultas/{idConsulta}/procedimentos")
    public ResponseEntity<Object> listarVinculos(@PathVariable("idConsulta") String idConsulta) {
        return ok(Esquema.VINCULOS, () -> servico.listarVinculos(Validacao.id(idConsulta)));
    }

    @GetMapping("/consultas/{idConsulta}/procedimentos/{idProcedimento}")
    public ResponseEntity<Object> buscarVinculo(@PathVariable("idConsulta") String idConsulta, @PathVariable("idProcedimento") String idProcedimento) {
        return ok(Esquema.VINCULOS, () -> servico.buscarVinculo(Validacao.id(idConsulta), Validacao.id(idProcedimento)));
    }

    @PostMapping("/consultas/{idConsulta}/procedimentos")
    public ResponseEntity<Object> inserirVinculo(@PathVariable("idConsulta") String idConsulta,
                                                 @RequestBody(required = false) Map<String, Object> corpo) {
        return executar(Esquema.VINCULOS, HttpStatus.CREATED,
                () -> servico.inserirVinculo(Validacao.id(idConsulta), corpo));
    }

    @PutMapping("/consultas/{idConsulta}/procedimentos/{idProcedimento}")
    public ResponseEntity<Object> atualizarVinculo(@PathVariable("idConsulta") String idConsulta, @PathVariable("idProcedimento") String idProcedimento,
                                                   @RequestBody(required = false) Map<String, Object> corpo) {
        return ok(Esquema.VINCULOS,
                () -> servico.atualizarVinculo(Validacao.id(idConsulta), Validacao.id(idProcedimento), corpo));
    }

    @DeleteMapping("/consultas/{idConsulta}/procedimentos/{idProcedimento}")
    public ResponseEntity<Object> excluirVinculo(@PathVariable("idConsulta") String idConsulta, @PathVariable("idProcedimento") String idProcedimento) {
        return ok(Esquema.VINCULOS, () -> servico.excluirVinculo(Validacao.id(idConsulta), Validacao.id(idProcedimento)));
    }

    // ---------- ITEM_PRESCRICAO ----------

    @GetMapping("/consultas/{idConsulta}/prescricoes")
    public ResponseEntity<Object> listarPrescricoes(@PathVariable("idConsulta") String idConsulta) {
        return ok(Esquema.PRESCRICOES, () -> servico.listarPrescricoes(Validacao.id(idConsulta)));
    }

    @GetMapping("/consultas/{idConsulta}/prescricoes/{numeroSequencial}")
    public ResponseEntity<Object> buscarPrescricao(@PathVariable("idConsulta") String idConsulta, @PathVariable("numeroSequencial") String numeroSequencial) {
        return ok(Esquema.PRESCRICOES,
                () -> servico.buscarPrescricao(Validacao.id(idConsulta), Validacao.id(numeroSequencial)));
    }

    @PostMapping("/consultas/{idConsulta}/prescricoes")
    public ResponseEntity<Object> inserirPrescricao(@PathVariable("idConsulta") String idConsulta,
                                                    @RequestBody(required = false) Map<String, Object> corpo) {
        return executar(Esquema.PRESCRICOES, HttpStatus.CREATED,
                () -> servico.inserirPrescricao(Validacao.id(idConsulta), corpo));
    }

    @PutMapping("/consultas/{idConsulta}/prescricoes/{numeroSequencial}")
    public ResponseEntity<Object> atualizarPrescricao(@PathVariable("idConsulta") String idConsulta, @PathVariable("numeroSequencial") String numeroSequencial,
                                                      @RequestBody(required = false) Map<String, Object> corpo) {
        return ok(Esquema.PRESCRICOES,
                () -> servico.atualizarPrescricao(Validacao.id(idConsulta), Validacao.id(numeroSequencial), corpo));
    }

    @DeleteMapping("/consultas/{idConsulta}/prescricoes/{numeroSequencial}")
    public ResponseEntity<Object> excluirPrescricao(@PathVariable("idConsulta") String idConsulta, @PathVariable("numeroSequencial") String numeroSequencial) {
        return ok(Esquema.PRESCRICOES,
                () -> servico.excluirPrescricao(Validacao.id(idConsulta), Validacao.id(numeroSequencial)));
    }
}
