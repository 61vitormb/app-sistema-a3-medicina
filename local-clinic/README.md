# Clínica médica — Avaliação A3

Aplicação acadêmica local Node.js + Express + MySQL. SQL puro com `mysql2/promise`, sem ORM e sem alterar o esquema existente.

## Executar
1. Instale Node.js 20 ou superior e mantenha seu MySQL iniciado com o banco `clinica_medica` e o DDL fornecido.
2. Abra um terminal nesta pasta e execute `npm install`.
3. Copie `.env.example` para `.env` e informe a senha do seu MySQL. Os demais valores já correspondem ao ambiente padrão informado.
4. Execute `npm start` e abra **http://localhost:3000**.

Os três arquivos de `public/` estão prontos e acessam a API do mesmo servidor. Tailwind e Lucide usam CDN; é necessária internet para esses recursos. Não abra o HTML como arquivo: use o endereço acima.

## Banco existente
Os scripts `schema.sql` e `seed.sql` começam com `SET NAMES utf8mb4` para que os acentos sejam gravados corretamente também pelo cliente de linha de comando (`mysql -u root -p < seed.sql`).

O aplicativo não cria, modifica nem popula tabelas. `schema.sql` reproduz o DDL enviado, somente como referência. `seed.sql` contém os dados enviados; execute apenas em um banco novo e vazio, após criar as tabelas, uma única vez. Não rode o seed sobre dados reais. IDs 1, 2 e 3 pressupõem tabelas novas.

## Interface
O frontend (`public/`) usa Tailwind e Lucide via CDN, fontes Outfit e Instrument Serif, e segue a identidade visual verde-lima/preto. Cada operação mostra um aviso com a operação SQL (INSERT, UPDATE, DELETE) e a tabela afetada; erros do MySQL aparecem em vermelho. O prontuário da consulta tem três blocos: A (dados clínicos), B (CONSULTA_PROCEDIMENTO, chave composta) e C (ITEM_PRESCRICAO, entidade fraca com `numero_sequencial` gerado em transação).

## Operações
- `/api/pacientes`, `/api/medicos`, `/api/procedimentos`, `/api/consultas`: GET e POST; `/:id`: GET, PUT e DELETE.
- `/api/consultas/:idConsulta/procedimentos`: GET e POST; `/:idProcedimento`: GET, PUT e DELETE.
- `/api/consultas/:idConsulta/prescricoes`: GET e POST; `/:numeroSequencial`: GET, PUT e DELETE.
- `/api/status`: conexão real; `/api/dashboard`: totais reais.

PUT recebe os campos completos da entidade. Campos opcionais vazios viram NULL. Sequência da prescrição é calculada dentro de transação, com bloqueio da consulta pai. Contadores são calculados por subqueries sem multiplicação entre relações.

Agendada significa diagnóstico NULL; realizada significa diagnóstico preenchido, pois o esquema não possui coluna de status. O catálogo de procedimentos é distinto dos procedimentos realizados, cujo total é SUM(quantidade) dos vínculos.

## Demonstração A3
Cadastre, liste, edite e exclua um paciente e um médico novos sem consultas. Cadastre um procedimento novo, crie uma consulta e abra o prontuário. Vincule e edite o procedimento; adicione, edite e exclua uma prescrição. Remova o vínculo e exclua a consulta; então remova os cadastros criados. Teste também CPF/CRM duplicado e exclusão bloqueada. Os avisos exibem o retorno real do MySQL.

## Testes e limites
`npm test` executa testes das validações e dos erros. A integração com seu banco precisa ser validada no computador onde ele está instalado; ela não foi executada no ambiente hospedado. A prévia Lovable é separada e demonstra dados temporários, sem conexão ao MySQL.

Este projeto acadêmico não tem autenticação. O servidor escuta somente em `127.0.0.1`; não exponha à internet nem use para dados médicos reais em produção.
