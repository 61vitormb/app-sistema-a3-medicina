export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export const schemas = {
  pacientes: { table: 'PACIENTE', pk: 'codigo_paciente', fields: { nome_completo: 150, cpf: 14, data_nascimento: 'date', telefone: 20, endereco: 255 }, optional: [], duplicate: 'Já existe um paciente cadastrado com este CPF', referenced: 'Não é possível excluir um paciente com consultas vinculadas.' },
  medicos: { table: 'MEDICO', pk: 'codigo_medico', fields: { nome: 150, crm: 20, especialidade_principal: 100 }, optional: [], duplicate: 'Já existe um médico cadastrado com este CRM', referenced: 'Não é possível excluir um médico com consultas vinculadas.' },
  procedimentos: { table: 'PROCEDIMENTO', pk: 'codigo_procedimento', fields: { nome: 120, categoria: 50, descricao: 300 }, optional: ['descricao'], referenced: 'Não é possível excluir um procedimento vinculado a uma consulta.' },
  consultas: { table: 'CONSULTA', pk: 'codigo_consulta', fields: { data_consulta: 'date', horario: 'time', tipo_consulta: 20, motivo: 255, diagnostico: 500, observacoes_clinicas: 500, PACIENTE_codigo_paciente: 'id', MEDICO_codigo_medico: 'id' }, optional: ['diagnostico', 'observacoes_clinicas'] },
  vinculos: { table: 'CONSULTA_PROCEDIMENTO', fields: { PROCEDIMENTO_codigo_procedimento: 'id', data_realizacao: 'date', quantidade: 'positive', valor_cobrado: 'decimal', resultado: 500 }, optional: ['resultado'], duplicate: 'Este procedimento já está vinculado a esta consulta. Edite a quantidade ou o registro existente.' },
  prescricoes: { table: 'ITEM_PRESCRICAO', fields: { nome_medicamento: 120, dosagem: 50, frequencia: 80, duracao_tratamento: 50 }, optional: [] },
};
export function id(value) { const n = Number(value); if (!Number.isSafeInteger(n) || n <= 0) throw new HttpError(400, 'Identificador inválido.'); return n; }
function validDate(v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const d = new Date(v + 'T12:00:00Z'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && Number(v.slice(0, 4)) >= 1000; }
export function validateInput(entity, body) {
  const schema = schemas[entity]; const out = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Envie os dados do registro.');
  for (const [field, rule] of Object.entries(schema.fields)) {
    let v = body[field]; if (typeof v === 'string') v = v.trim();
    if (v === '' || v === undefined || v === null) { if (schema.optional.includes(field)) { out[field] = null; continue; } throw new HttpError(400, `O campo ${field} é obrigatório.`); }
    if (typeof rule === 'number' && (typeof v !== 'string' || v.length > rule)) throw new HttpError(400, `O campo ${field} deve conter até ${rule} caracteres.`);
    if (rule === 'date' && !validDate(String(v))) throw new HttpError(400, `Data inválida em ${field}.`);
    if (rule === 'time' && !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(v))) throw new HttpError(400, 'Horário inválido.');
    if (rule === 'id') v = id(v);
    if (rule === 'positive') { v = Number(v); if (!Number.isSafeInteger(v) || v < 1 || v > 2147483647) throw new HttpError(400, 'Quantidade deve ser um inteiro positivo.'); }
    if (rule === 'decimal') { v = Number(v); if (!Number.isFinite(v) || v < 0 || v > 99999999.99 || Math.abs(v * 100 - Math.round(v * 100)) > 0.000001) throw new HttpError(400, 'Valor cobrado inválido (até 2 casas decimais).'); }
    out[field] = v;
  }
  if (entity === 'consultas' && !['PRESENCIAL', 'TELECONSULTA', 'DOMICILIAR'].includes(out.tipo_consulta)) throw new HttpError(400, 'Tipo de consulta inválido. Use PRESENCIAL, TELECONSULTA ou DOMICILIAR.');
  if (entity === 'pacientes' && !/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(out.cpf)) throw new HttpError(400, 'Informe o CPF no formato 000.000.000-00.');
  return out;
}
export function errorResponse(error, schema = {}) {
  if (error instanceof HttpError) return { status: error.status, message: error.message };
  if (error.code === 'ER_DUP_ENTRY') return { status: 400, message: schema.duplicate || 'Já existe um registro com esta chave.' };
  if (error.code === 'ER_ROW_IS_REFERENCED_2') return { status: 400, message: schema.referenced || 'Não é possível excluir um registro com vínculos existentes.' };
  if (error.code === 'ER_NO_REFERENCED_ROW_2') return { status: 400, message: 'Paciente, médico, consulta ou procedimento informado não existe.' };
  if (['ER_CHECK_CONSTRAINT_VIOLATED', 'ER_BAD_NULL_ERROR', 'ER_DATA_TOO_LONG', 'ER_TRUNCATED_WRONG_VALUE'].includes(error.code)) return { status: 400, message: 'Os dados informados não respeitam as regras do banco.' };
  if (['ECONNREFUSED', 'ETIMEDOUT', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR'].includes(error.code)) return { status: 503, message: 'Não foi possível conectar ao MySQL. Verifique o serviço e as configurações do arquivo .env.' };
  return { status: 500, message: 'Não foi possível concluir a operação no banco de dados.' };
}
