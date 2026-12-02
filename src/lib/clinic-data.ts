export type Row = Record<string, string | number | null>;
export type Entity = 'pacientes' | 'medicos' | 'procedimentos' | 'consultas' | 'vinculos' | 'prescricoes';
export type ClinicData = Record<Entity, Row[]>;
export const TYPES = ['PRESENCIAL', 'TELECONSULTA', 'DOMICILIAR'] as const;
export const keys: Record<Entity, string> = { pacientes: 'codigo_paciente', medicos: 'codigo_medico', procedimentos: 'codigo_procedimento', consultas: 'codigo_consulta', vinculos: 'PROCEDIMENTO_codigo_procedimento', prescricoes: 'numero_sequencial' };
export function seedData(): ClinicData {
  return {
    pacientes: [
      { codigo_paciente: 1, nome_completo: 'Mariana Costa Almeida', cpf: '123.456.789-00', data_nascimento: '1994-05-18', telefone: '(48) 99123-4567', endereco: 'Rua Voluntários da Pátria, 210, Centro, Laguna - SC' },
      { codigo_paciente: 2, nome_completo: 'Lucas Henrique Souza', cpf: '987.654.321-11', data_nascimento: '1988-11-02', telefone: '(48) 99876-5432', endereco: 'Av. Getúlio Vargas, 845, Mar Grosso, Laguna - SC' },
      { codigo_paciente: 3, nome_completo: 'Beatriz Mendes Oliveira', cpf: '456.789.123-22', data_nascimento: '2001-03-27', telefone: '(48) 99654-3210', endereco: 'Rua Tubarão, 112, Barbacena, Laguna - SC' },
    ],
    medicos: [
      { codigo_medico: 1, nome: 'Dr. Carlos Eduardo Martins', crm: 'CRM/SC 18450', especialidade_principal: 'Clínica Geral' },
      { codigo_medico: 2, nome: 'Dra. Fernanda Ribeiro Nunes', crm: 'CRM/SC 22190', especialidade_principal: 'Cardiologia' },
      { codigo_medico: 3, nome: 'Dr. Rafael Borges Silveira', crm: 'CRM/SC 19832', especialidade_principal: 'Ortopedia' },
    ],
    procedimentos: [
      { codigo_procedimento: 1, nome: 'Hemograma Completo', categoria: 'Exame Laboratorial', descricao: 'Análise quantitativa e qualitativa dos elementos figurados do sangue' },
      { codigo_procedimento: 2, nome: 'Eletrocardiograma (ECG)', categoria: 'Exame de Imagem', descricao: 'Registro da atividade elétrica do coração em repouso' },
      { codigo_procedimento: 3, nome: 'Aferição de Pressão Arterial e Glicemia', categoria: 'Procedimento Clínico', descricao: 'Monitoramento ambulatorial básico de sinais vitais' },
      { codigo_procedimento: 4, nome: 'Raio-X de Tórax PA e Perfil', categoria: 'Exame de Imagem', descricao: 'Avaliação radiográfica das estruturas torácicas' },
    ],
    consultas: [
      { codigo_consulta: 1, data_consulta: '2026-12-01', horario: '09:30:00', tipo_consulta: 'PRESENCIAL', motivo: 'Fadiga persistente e tontura leve', diagnostico: 'Anemia ferropriva leve', observacoes_clinicas: 'Solicitado hemograma e iniciada suplementação.', PACIENTE_codigo_paciente: 1, MEDICO_codigo_medico: 1 },
      { codigo_consulta: 2, data_consulta: '2026-12-01', horario: '14:00:00', tipo_consulta: 'TELECONSULTA', motivo: 'Avaliação de exames cardiológicos de rotina', diagnostico: 'Ritmo sinusal normal', observacoes_clinicas: 'Paciente assintomático, retorno em 6 meses.', PACIENTE_codigo_paciente: 2, MEDICO_codigo_medico: 2 },
      { codigo_consulta: 3, data_consulta: '2026-12-05', horario: '10:15:00', tipo_consulta: 'DOMICILIAR', motivo: 'Acompanhamento pós-tratamento', diagnostico: null, observacoes_clinicas: null, PACIENTE_codigo_paciente: 3, MEDICO_codigo_medico: 1 },
    ],
    vinculos: [
      { CONSULTA_codigo_consulta: 1, PROCEDIMENTO_codigo_procedimento: 1, data_realizacao: '2026-12-01', quantidade: 1, valor_cobrado: 45, resultado: 'Hemoglobina em 11,4 g/dL' },
      { CONSULTA_codigo_consulta: 1, PROCEDIMENTO_codigo_procedimento: 3, data_realizacao: '2026-12-01', quantidade: 1, valor_cobrado: 25, resultado: 'PA 120x80 mmHg; Glicemia 88 mg/dL' },
      { CONSULTA_codigo_consulta: 2, PROCEDIMENTO_codigo_procedimento: 2, data_realizacao: '2026-12-01', quantidade: 1, valor_cobrado: 120, resultado: null },
    ],
    prescricoes: [
      { CONSULTA_codigo_consulta: 1, numero_sequencial: 1, nome_medicamento: 'Sulfato Ferroso', dosagem: '40 mg', frequencia: '1 comprimido antes do almoço', duracao_tratamento: '60 dias' },
      { CONSULTA_codigo_consulta: 1, numero_sequencial: 2, nome_medicamento: 'Ácido Ascórbico (Vitamina C)', dosagem: '500 mg', frequencia: '1 comprimido junto com o sulfato ferroso', duracao_tratamento: '60 dias' },
      { CONSULTA_codigo_consulta: 2, numero_sequencial: 1, nome_medicamento: 'Losartana Potássica', dosagem: '50 mg', frequencia: '1 comprimido pela manhã', duracao_tratamento: 'Uso contínuo' },
    ],
  };
}
export function normalize(row: Row): Row {
  const optional = ['descricao', 'diagnostico', 'observacoes_clinicas', 'resultado'];
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, optional.includes(k) && v === '' ? null : v]));
}
export function nextSequence(rows: Row[], consultation: number): number {
  return Math.max(0, ...rows.filter(r => r['CONSULTA_codigo_consulta'] === consultation).map(r => Number(r['numero_sequencial']))) + 1;
}
export function validate(data: ClinicData, entity: Entity, row: Row, original?: Row): string | null {
  const others = data[entity].filter(r => r !== original);
  if (entity === 'pacientes' && others.some(r => r['cpf'] === row['cpf'])) return 'Já existe um paciente cadastrado com este CPF';
  if (entity === 'medicos' && others.some(r => r['crm'] === row['crm'])) return 'Já existe um médico cadastrado com este CRM';
  if (entity === 'consultas') {
    if (!TYPES.some(t => t === row['tipo_consulta'])) return 'Tipo de consulta inválido';
    if (!data.pacientes.some(p => p['codigo_paciente'] === row['PACIENTE_codigo_paciente']) || !data.medicos.some(m => m['codigo_medico'] === row['MEDICO_codigo_medico'])) return 'Selecione um paciente e um médico válidos';
  }
  if (entity === 'vinculos' || entity === 'prescricoes') {
    if (!data.consultas.some(c => c['codigo_consulta'] === row['CONSULTA_codigo_consulta'])) return 'Consulta não encontrada';
  }
  if (entity === 'vinculos') {
    if (!data.procedimentos.some(p => p['codigo_procedimento'] === row['PROCEDIMENTO_codigo_procedimento'])) return 'Procedimento não encontrado';
    if (others.some(r => r['CONSULTA_codigo_consulta'] === row['CONSULTA_codigo_consulta'] && r['PROCEDIMENTO_codigo_procedimento'] === row['PROCEDIMENTO_codigo_procedimento'])) return 'Este procedimento já está vinculado a esta consulta. Edite a quantidade ou o registro existente.';
  }
  return null;
}
export function deletionError(data: ClinicData, entity: Entity, row: Row): string | null {
  if (entity === 'pacientes' && data.consultas.some(c => c['PACIENTE_codigo_paciente'] === row['codigo_paciente'])) return 'Não é possível excluir um paciente com consultas vinculadas.';
  if (entity === 'medicos' && data.consultas.some(c => c['MEDICO_codigo_medico'] === row['codigo_medico'])) return 'Não é possível excluir um médico com consultas vinculadas.';
  if (entity === 'procedimentos' && data.vinculos.some(v => v['PROCEDIMENTO_codigo_procedimento'] === row['codigo_procedimento'])) return 'Não é possível excluir um procedimento vinculado a uma consulta.';
  return null;
}
export const formatDate = (v: unknown) => typeof v === 'string' && v ? v.split('-').reverse().join('/') : '—';
export const money = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const initials = (v: unknown) => String(v ?? '').replace(/^Dra?\.\s*/, '').split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('');