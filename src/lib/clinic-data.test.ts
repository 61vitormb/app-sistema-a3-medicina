import { describe, expect, it } from 'vitest';
import { deletionError, nextSequence, normalize, seedData, validate } from './clinic-data';
describe('Regras clínicas A3', () => {
  it('bloqueia CPF duplicado', () => { const d = seedData(); expect(validate(d, 'pacientes', { cpf: '123.456.789-00' })).toBe('Já existe um paciente cadastrado com este CPF'); });
  it('bloqueia CRM duplicado', () => { const d = seedData(); expect(validate(d, 'medicos', { crm: 'CRM/SC 18450' })).toBe('Já existe um médico cadastrado com este CRM'); });
  it('bloqueia exclusão de paciente com consulta', () => { const d = seedData(); expect(deletionError(d, 'pacientes', { codigo_paciente: 1 })).toBe('Não é possível excluir um paciente com consultas vinculadas.'); });
  it('bloqueia exclusão de médico com consulta', () => { const d = seedData(); expect(deletionError(d, 'medicos', { codigo_medico: 1 })).toBe('Não é possível excluir um médico com consultas vinculadas.'); });
  it('aceita exclusivamente os três tipos', () => { const d = seedData(); for (const t of ['PRESENCIAL', 'TELECONSULTA', 'DOMICILIAR']) expect(validate(d, 'consultas', { tipo_consulta: t, PACIENTE_codigo_paciente: 1, MEDICO_codigo_medico: 1 })).toBeNull(); expect(validate(d, 'consultas', { tipo_consulta: 'OUTRO' })).toBe('Tipo de consulta inválido'); });
  it('converte campos opcionais vazios para NULL', () => { expect(normalize({ descricao: '', diagnostico: '', observacoes_clinicas: '', resultado: '' })).toEqual({ descricao: null, diagnostico: null, observacoes_clinicas: null, resultado: null }); });
  it('não duplica chave consulta + procedimento', () => { expect(validate(seedData(), 'vinculos', { CONSULTA_codigo_consulta: 1, PROCEDIMENTO_codigo_procedimento: 1 })).toBe('Este procedimento já está vinculado a esta consulta. Edite a quantidade ou o registro existente.'); });
  it('sequência independente por consulta', () => { const d = seedData(); expect(nextSequence(d.prescricoes, 1)).toBe(3); expect(nextSequence(d.prescricoes, 2)).toBe(2); expect(nextSequence(d.prescricoes, 3)).toBe(1); });
});