import type { ClinicData, Entity } from './clinic-data';
export type Field = { key: string; label: string; type?: string; optional?: boolean; options?: { value: string | number; label: string }[]; max?: number };
const f = (key: string, label: string, type = 'text', max = 150): Field => ({ key, label, type, max });
export function fields(entity: Entity, data: ClinicData): Field[] {
  switch (entity) {
    case 'pacientes': return [f('nome_completo', 'Nome completo'), f('cpf', 'CPF', 'text', 14), f('data_nascimento', 'Data de nascimento', 'date'), f('telefone', 'Telefone', 'tel', 20), f('endereco', 'Endereço completo', 'text', 255)];
    case 'medicos': return [f('nome', 'Nome do médico'), f('crm', 'CRM', 'text', 20), f('especialidade_principal', 'Especialidade principal', 'text', 100)];
    case 'procedimentos': return [f('nome', 'Nome do procedimento', 'text', 120), { key: 'categoria', label: 'Categoria', options: ['Exame Laboratorial', 'Exame de Imagem', 'Procedimento Clínico'].map(x => ({ value: x, label: x })) }, { ...f('descricao', 'Descrição', 'textarea', 300), optional: true }];
    case 'consultas': return [
      { key: 'PACIENTE_codigo_paciente', label: 'Paciente', options: data.pacientes.map(p => ({ value: Number(p['codigo_paciente']), label: String(p['nome_completo']) })) },
      { key: 'MEDICO_codigo_medico', label: 'Médico responsável', options: data.medicos.map(m => ({ value: Number(m['codigo_medico']), label: String(m['nome']) })) },
      f('data_consulta', 'Data da consulta', 'date'), f('horario', 'Horário', 'time'),
      { key: 'tipo_consulta', label: 'Tipo de consulta', options: ['PRESENCIAL', 'TELECONSULTA', 'DOMICILIAR'].map(t => ({ value: t, label: t.charAt(0) + t.slice(1).toLowerCase() })) },
      f('motivo', 'Motivo da consulta', 'textarea', 255), { ...f('diagnostico', 'Diagnóstico', 'textarea', 500), optional: true }, { ...f('observacoes_clinicas', 'Observações clínicas', 'textarea', 500), optional: true },
    ];
    case 'vinculos': return [{ key: 'PROCEDIMENTO_codigo_procedimento', label: 'Procedimento', options: data.procedimentos.map(p => ({ value: Number(p['codigo_procedimento']), label: String(p['nome']) })) }, f('data_realizacao', 'Data de realização', 'date'), f('quantidade', 'Quantidade', 'number'), f('valor_cobrado', 'Valor unitário (R$)', 'number'), { ...f('resultado', 'Resultado', 'textarea', 500), optional: true }];
    case 'prescricoes': return [f('nome_medicamento', 'Medicamento', 'text', 120), f('dosagem', 'Dosagem', 'text', 50), f('frequencia', 'Frequência', 'text', 80), f('duracao_tratamento', 'Duração do tratamento', 'text', 50)];
  }
}
export function mask(key: string, text: string): string {
  if (key === 'cpf') return text.replace(/\D/g, '').slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  if (key === 'telefone') { const v = text.replace(/\D/g, '').slice(0, 11); return v.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4,5})(\d{4})$/, '$1-$2'); }
  return text;
}