import { Router } from 'express';
import { pool } from '../db.js';
import { HttpError, errorResponse, id, schemas, validateInput } from './validation.js';
export const api = Router();
const consultationSelect = `SELECT c.*, p.nome_completo AS nome_paciente, p.cpf AS cpf_paciente, m.nome AS nome_medico, m.especialidade_principal,
  (SELECT COUNT(*) FROM CONSULTA_PROCEDIMENTO cp WHERE cp.CONSULTA_codigo_consulta = c.codigo_consulta) AS total_procedimentos,
  (SELECT COUNT(*) FROM ITEM_PRESCRICAO ip WHERE ip.CONSULTA_codigo_consulta = c.codigo_consulta) AS total_prescricoes
  FROM CONSULTA c INNER JOIN PACIENTE p ON p.codigo_paciente = c.PACIENTE_codigo_paciente
  INNER JOIN MEDICO m ON m.codigo_medico = c.MEDICO_codigo_medico`;
function handle(entity, fn) { return async (req, res) => { try { await fn(req, res); } catch (error) { const e = errorResponse(error, schemas[entity]); if (e.status >= 500) console.error('Falha MySQL:', error.code || error.name); res.status(e.status).json({ message: e.message }); } }; }
async function exists(table, key, value, executor = pool, lock = false) { const [rows] = await executor.execute(`SELECT \`${key}\` FROM \`${table}\` WHERE \`${key}\` = ?${lock ? ' FOR UPDATE' : ''}`, [value]); if (!rows.length) throw new HttpError(404, 'Registro não encontrado.'); }
api.get('/status', handle('consultas', async (_req, res) => { await pool.execute('SELECT 1 AS conectado'); res.json({ connected: true, database: process.env.DB_NAME || 'clinica_medica' }); }));
api.get('/dashboard', handle('consultas', async (_req, res) => {
  const [rows] = await pool.execute(`SELECT (SELECT COUNT(*) FROM PACIENTE) AS pacientes, (SELECT COUNT(*) FROM MEDICO) AS medicos,
    (SELECT COUNT(*) FROM CONSULTA) AS consultas, (SELECT COUNT(*) FROM CONSULTA WHERE diagnostico IS NULL) AS agendadas,
    (SELECT COUNT(*) FROM CONSULTA WHERE diagnostico IS NOT NULL) AS realizadas,
    (SELECT COALESCE(SUM(quantidade), 0) FROM CONSULTA_PROCEDIMENTO) AS procedimentos_realizados,
    (SELECT COUNT(*) FROM CONSULTA_PROCEDIMENTO) AS vinculos,
    (SELECT COALESCE(SUM(quantidade * valor_cobrado), 0) FROM CONSULTA_PROCEDIMENTO) AS faturamento,
    (SELECT COUNT(*) FROM PROCEDIMENTO) AS catalogo,
    (SELECT COUNT(*) FROM ITEM_PRESCRICAO) AS prescricoes,
    (SELECT COUNT(*) FROM CONSULTA WHERE tipo_consulta = 'PRESENCIAL') AS tipo_presencial,
    (SELECT COUNT(*) FROM CONSULTA WHERE tipo_consulta = 'TELECONSULTA') AS tipo_teleconsulta,
    (SELECT COUNT(*) FROM CONSULTA WHERE tipo_consulta = 'DOMICILIAR') AS tipo_domiciliar`);
  res.json(rows[0]);
}));
for (const entity of ['pacientes', 'medicos', 'procedimentos', 'consultas']) {
  const schema = schemas[entity]; const { table, pk } = schema;
  api.get(`/${entity}`, handle(entity, async (req, res) => {
    let sql = entity === 'consultas' ? consultationSelect : `SELECT * FROM \`${table}\``; const conditions = []; const params = [];
    if (entity === 'consultas') {
      if (req.query.tipo) { conditions.push('c.tipo_consulta = ?'); params.push(String(req.query.tipo)); }
      if (req.query.medico) { conditions.push('c.MEDICO_codigo_medico = ?'); params.push(id(req.query.medico)); }
      sql += (conditions.length ? ' WHERE ' + conditions.join(' AND ') : '') + ' ORDER BY c.data_consulta DESC, c.horario DESC';
    } else sql += ` ORDER BY \`${pk}\` ASC`;
    const [rows] = await pool.execute(sql, params); res.json(rows);
  }));
  api.get(`/${entity}/:id`, handle(entity, async (req, res) => { const [rows] = await pool.execute(entity === 'consultas' ? consultationSelect + ' WHERE c.codigo_consulta = ?' : `SELECT * FROM \`${table}\` WHERE \`${pk}\` = ?`, [id(req.params.id)]); if (!rows.length) throw new HttpError(404, 'Registro não encontrado.'); res.json(rows[0]); }));
  api.post(`/${entity}`, handle(entity, async (req, res) => { const input = validateInput(entity, req.body); const columns = Object.keys(input); const [result] = await pool.execute(`INSERT INTO \`${table}\` (${columns.map(c => `\`${c}\``).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, Object.values(input)); res.status(201).json({ message: 'Registro cadastrado com sucesso no MySQL.', [pk]: result.insertId }); }));
  api.put(`/${entity}/:id`, handle(entity, async (req, res) => { const value = id(req.params.id); const input = validateInput(entity, req.body); await exists(table, pk, value); await pool.execute(`UPDATE \`${table}\` SET ${Object.keys(input).map(c => `\`${c}\` = ?`).join(', ')} WHERE \`${pk}\` = ?`, [...Object.values(input), value]); res.json({ message: 'Registro atualizado com sucesso no MySQL.' }); }));
  api.delete(`/${entity}/:id`, handle(entity, async (req, res) => { const [result] = await pool.execute(`DELETE FROM \`${table}\` WHERE \`${pk}\` = ?`, [id(req.params.id)]); if (!result.affectedRows) throw new HttpError(404, 'Registro não encontrado.'); res.json({ message: 'Registro excluído com sucesso no MySQL.' }); }));
}
api.get('/consultas/:idConsulta/procedimentos', handle('vinculos', async (req, res) => { const c = id(req.params.idConsulta); await exists('CONSULTA', 'codigo_consulta', c); const [rows] = await pool.execute(`SELECT cp.*, p.nome, p.categoria, (cp.quantidade * cp.valor_cobrado) AS valor_total FROM CONSULTA_PROCEDIMENTO cp INNER JOIN PROCEDIMENTO p ON p.codigo_procedimento = cp.PROCEDIMENTO_codigo_procedimento WHERE cp.CONSULTA_codigo_consulta = ? ORDER BY cp.PROCEDIMENTO_codigo_procedimento`, [c]); res.json(rows); }));
api.get('/consultas/:idConsulta/procedimentos/:idProcedimento', handle('vinculos', async (req, res) => { const [rows] = await pool.execute('SELECT * FROM CONSULTA_PROCEDIMENTO WHERE CONSULTA_codigo_consulta = ? AND PROCEDIMENTO_codigo_procedimento = ?', [id(req.params.idConsulta), id(req.params.idProcedimento)]); if (!rows.length) throw new HttpError(404, 'Procedimento vinculado não encontrado.'); res.json(rows[0]); }));
api.post('/consultas/:idConsulta/procedimentos', handle('vinculos', async (req, res) => { const c = id(req.params.idConsulta); const b = validateInput('vinculos', req.body); await pool.execute('INSERT INTO CONSULTA_PROCEDIMENTO (CONSULTA_codigo_consulta, PROCEDIMENTO_codigo_procedimento, data_realizacao, quantidade, valor_cobrado, resultado) VALUES (?, ?, ?, ?, ?, ?)', [c, b.PROCEDIMENTO_codigo_procedimento, b.data_realizacao, b.quantidade, b.valor_cobrado, b.resultado]); res.status(201).json({ message: 'Procedimento vinculado com sucesso no MySQL.', CONSULTA_codigo_consulta: c, PROCEDIMENTO_codigo_procedimento: b.PROCEDIMENTO_codigo_procedimento }); }));
api.put('/consultas/:idConsulta/procedimentos/:idProcedimento', handle('vinculos', async (req, res) => { const c = id(req.params.idConsulta); const p = id(req.params.idProcedimento); const b = validateInput('vinculos', { ...req.body, PROCEDIMENTO_codigo_procedimento: p }); const [rows] = await pool.execute('SELECT CONSULTA_codigo_consulta FROM CONSULTA_PROCEDIMENTO WHERE CONSULTA_codigo_consulta = ? AND PROCEDIMENTO_codigo_procedimento = ?', [c, p]); if (!rows.length) throw new HttpError(404, 'Procedimento vinculado não encontrado.'); await pool.execute('UPDATE CONSULTA_PROCEDIMENTO SET data_realizacao = ?, quantidade = ?, valor_cobrado = ?, resultado = ? WHERE CONSULTA_codigo_consulta = ? AND PROCEDIMENTO_codigo_procedimento = ?', [b.data_realizacao, b.quantidade, b.valor_cobrado, b.resultado, c, p]); res.json({ message: 'Procedimento atualizado com sucesso no MySQL.' }); }));
api.delete('/consultas/:idConsulta/procedimentos/:idProcedimento', handle('vinculos', async (req, res) => { const [result] = await pool.execute('DELETE FROM CONSULTA_PROCEDIMENTO WHERE CONSULTA_codigo_consulta = ? AND PROCEDIMENTO_codigo_procedimento = ?', [id(req.params.idConsulta), id(req.params.idProcedimento)]); if (!result.affectedRows) throw new HttpError(404, 'Procedimento vinculado não encontrado.'); res.json({ message: 'Procedimento removido com sucesso no MySQL.' }); }));
api.get('/consultas/:idConsulta/prescricoes', handle('prescricoes', async (req, res) => { const c = id(req.params.idConsulta); await exists('CONSULTA', 'codigo_consulta', c); const [rows] = await pool.execute('SELECT * FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ? ORDER BY numero_sequencial', [c]); res.json(rows); }));
api.get('/consultas/:idConsulta/prescricoes/:numeroSequencial', handle('prescricoes', async (req, res) => { const [rows] = await pool.execute('SELECT * FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ? AND numero_sequencial = ?', [id(req.params.idConsulta), id(req.params.numeroSequencial)]); if (!rows.length) throw new HttpError(404, 'Item de prescrição não encontrado.'); res.json(rows[0]); }));
api.post('/consultas/:idConsulta/prescricoes', handle('prescricoes', async (req, res) => {
  const c = id(req.params.idConsulta); const b = validateInput('prescricoes', req.body); const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await exists('CONSULTA', 'codigo_consulta', c, conn, true);
    const [rows] = await conn.execute('SELECT COALESCE(MAX(numero_sequencial), 0) + 1 AS proximo FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ?', [c]);
    const seq = Number(rows[0].proximo);
    await conn.execute('INSERT INTO ITEM_PRESCRICAO (numero_sequencial, CONSULTA_codigo_consulta, nome_medicamento, dosagem, frequencia, duracao_tratamento) VALUES (?, ?, ?, ?, ?, ?)', [seq, c, b.nome_medicamento, b.dosagem, b.frequencia, b.duracao_tratamento]);
    await conn.commit(); res.status(201).json({ message: 'Medicamento prescrito com sucesso no MySQL.', numero_sequencial: seq, CONSULTA_codigo_consulta: c });
  } catch (error) { await conn.rollback(); throw error; } finally { conn.release(); }
}));
api.put('/consultas/:idConsulta/prescricoes/:numeroSequencial', handle('prescricoes', async (req, res) => { const c = id(req.params.idConsulta); const seq = id(req.params.numeroSequencial); const b = validateInput('prescricoes', req.body); const [rows] = await pool.execute('SELECT numero_sequencial FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ? AND numero_sequencial = ?', [c, seq]); if (!rows.length) throw new HttpError(404, 'Item de prescrição não encontrado.'); await pool.execute('UPDATE ITEM_PRESCRICAO SET nome_medicamento = ?, dosagem = ?, frequencia = ?, duracao_tratamento = ? WHERE CONSULTA_codigo_consulta = ? AND numero_sequencial = ?', [b.nome_medicamento, b.dosagem, b.frequencia, b.duracao_tratamento, c, seq]); res.json({ message: 'Prescrição atualizada com sucesso no MySQL.' }); }));
api.delete('/consultas/:idConsulta/prescricoes/:numeroSequencial', handle('prescricoes', async (req, res) => { const [result] = await pool.execute('DELETE FROM ITEM_PRESCRICAO WHERE CONSULTA_codigo_consulta = ? AND numero_sequencial = ?', [id(req.params.idConsulta), id(req.params.numeroSequencial)]); if (!result.affectedRows) throw new HttpError(404, 'Item de prescrição não encontrado.'); res.json({ message: 'Item de prescrição excluído com sucesso no MySQL.' }); }));
