SET NAMES utf8mb4;
USE clinica_medica;

INSERT INTO PACIENTE (nome_completo, cpf, data_nascimento, telefone, endereco) VALUES
('Mariana Costa Almeida', '123.456.789-00', '1994-05-18', '(48) 99123-4567', 'Rua Voluntários da Pátria, 210, Centro, Laguna - SC'),
('Lucas Henrique Souza', '987.654.321-11', '1988-11-02', '(48) 99876-5432', 'Av. Getúlio Vargas, 845, Mar Grosso, Laguna - SC'),
('Beatriz Mendes Oliveira', '456.789.123-22', '2001-03-27', '(48) 99654-3210', 'Rua Tubarão, 112, Barbacena, Laguna - SC');

INSERT INTO MEDICO (nome, crm, especialidade_principal) VALUES
('Dr. Carlos Eduardo Martins', 'CRM/SC 18450', 'Clínica Geral'),
('Dra. Fernanda Ribeiro Nunes', 'CRM/SC 22190', 'Cardiologia'),
('Dr. Rafael Borges Silveira', 'CRM/SC 19832', 'Ortopedia');

INSERT INTO PROCEDIMENTO (nome, categoria, descricao) VALUES
('Hemograma Completo', 'Exame Laboratorial', 'Análise quantitativa e qualitativa dos elementos figurados do sangue'),
('Eletrocardiograma (ECG)', 'Exame de Imagem', 'Registro da atividade elétrica do coração em repouso'),
('Aferição de Pressão Arterial e Glicemia', 'Procedimento Clínico', 'Monitoramento ambulatorial básico de sinais vitais'),
('Raio-X de Tórax PA e Perfil', 'Exame de Imagem', 'Avaliação radiográfica das estruturas torácicas');

INSERT INTO CONSULTA (data_consulta, horario, tipo_consulta, motivo, diagnostico, observacoes_clinicas, PACIENTE_codigo_paciente, MEDICO_codigo_medico) VALUES
('2026-12-01', '09:30:00', 'PRESENCIAL', 'Fadiga persistente e tontura leve', 'Anemia ferropriva leve', 'Solicitado hemograma e iniciada suplementação.', 1, 1),
('2026-12-01', '14:00:00', 'TELECONSULTA', 'Avaliação de exames cardiológicos de rotina', 'Ritmo sinusal normal', 'Paciente assintomático, retorno em 6 meses.', 2, 2),
('2026-12-05', '10:15:00', 'DOMICILIAR', 'Acompanhamento pós-tratamento', NULL, NULL, 3, 1);

INSERT INTO CONSULTA_PROCEDIMENTO (data_realizacao, quantidade, valor_cobrado, resultado, CONSULTA_codigo_consulta, PROCEDIMENTO_codigo_procedimento) VALUES
('2026-12-01', 1, 45.00, 'Hemoglobina em 11,4 g/dL', 1, 1),
('2026-12-01', 1, 25.00, 'PA 120x80 mmHg; Glicemia 88 mg/dL', 1, 3),
('2026-12-01', 1, 120.00, NULL, 2, 2);

INSERT INTO ITEM_PRESCRICAO (numero_sequencial, nome_medicamento, dosagem, frequencia, duracao_tratamento, CONSULTA_codigo_consulta) VALUES
(1, 'Sulfato Ferroso', '40 mg', '1 comprimido antes do almoço', '60 dias', 1),
(2, 'Ácido Ascórbico (Vitamina C)', '500 mg', '1 comprimido junto com o sulfato ferroso', '60 dias', 1),
(1, 'Losartana Potássica', '50 mg', '1 comprimido pela manhã', 'Uso contínuo', 2);
