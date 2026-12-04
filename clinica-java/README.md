# Clínica A3 — versão Java (Spring Boot)

Sistema Web de Gestão de Clínica Médica da Avaliação A3 de Banco de Dados, com backend em Java.
As telas e as rotas da API são as mesmas da versão Node.js (`../local-clinic`).

- **Java 17+** com **Spring Boot 3** (Tomcat embutido)
- **SQL puro com `JdbcTemplate`** e parâmetros `?` (prepared statements). Sem JPA, Hibernate ou outro ORM.
- **MySQL 8** com o banco `clinica_medica` já modelado (`schema.sql`), sem alterar tabelas nem colunas.

## Como rodar no Windows

1. **Instale o JDK** (uma vez), no PowerShell:
   ```
   winget install EclipseAdoptium.Temurin.21.JDK
   ```
   Feche e abra o PowerShell depois de instalar e confira com `java -version`.

2. **Crie o banco** (se ainda não criou). No *MySQL 8.0 Command Line Client*:
   ```
   SOURCE C:/caminho/da/pasta/clinica-java/schema.sql;
   SOURCE C:/caminho/da/pasta/clinica-java/seed.sql;
   ```
   Use barras `/` no caminho.

3. **Configure a senha**: copie `.env.example` para `.env` e preencha `DB_PASSWORD` com a senha do `root`.

4. **Inicie**: dê dois cliques em `iniciar.cmd`, ou rode no PowerShell, dentro desta pasta:
   ```
   .\mvnw.cmd spring-boot:run
   ```
   Na primeira vez o Maven Wrapper baixa o Maven e as dependências; não é preciso instalar o Maven.

5. Abra **http://localhost:8080**. A barra lateral mostra "MySQL conectado" quando o banco responde.

Também dá para abrir a pasta `clinica-java` no IntelliJ IDEA ou no VS Code (com o *Extension Pack for Java*)
e executar a classe `ClinicaApplication`.

## Estrutura

```
clinica-java/
├── pom.xml                         dependências: spring-boot-starter-web, spring-boot-starter-jdbc, mysql-connector-j
├── mvnw / mvnw.cmd                 Maven Wrapper
├── iniciar.cmd                     atalho para Windows
├── schema.sql / seed.sql           DDL e dados de exemplo do banco clinica_medica
└── src/main/
    ├── java/br/edu/a3/clinica/
    │   ├── ClinicaApplication.java  inicialização do Spring Boot
    │   ├── ApiController.java       rotas REST (/api/...)
    │   ├── ClinicaService.java      todo o SQL (SELECT, INSERT, UPDATE, DELETE)
    │   ├── Esquema.java             tabelas, chaves e colunas de cada entidade
    │   ├── Validacao.java           validação antes do INSERT/UPDATE
    │   ├── ErroBanco.java           erros do MySQL → mensagens em português
    │   ├── ErroHandler.java         respostas de erro em JSON
    │   └── WebConfig.java           bloqueio de chamadas de outros sites
    └── resources/
        ├── application.properties   conexão MySQL (lê o .env)
        └── static/                  telas: index.html, style.css, app.js
```

## Regras de negócio no backend

- **PACIENTE / MEDICO**: CPF e CRM únicos. Duplicidade (erro MySQL 1062) vira HTTP 400 com mensagem clara; exclusão com consultas vinculadas (erro 1451) é bloqueada com aviso.
- **PROCEDIMENTO**: `descricao` opcional; texto vazio é gravado como `NULL`.
- **CONSULTA**: `tipo_consulta` aceita só `PRESENCIAL`, `TELECONSULTA` ou `DOMICILIAR`; `diagnostico` e `observacoes_clinicas` vazios viram `NULL`. A listagem usa `INNER JOIN` com `PACIENTE` e `MEDICO` e conta procedimentos e prescrições.
- **CONSULTA_PROCEDIMENTO** (entidade associativa): rotas com a chave composta `/api/consultas/{idConsulta}/procedimentos/{idProcedimento}`; vincular o mesmo procedimento duas vezes retorna HTTP 400.
- **ITEM_PRESCRICAO** (entidade fraca): o `numero_sequencial` é calculado com `SELECT COALESCE(MAX(numero_sequencial), 0) + 1` dentro de uma transação, com a consulta travada por `SELECT ... FOR UPDATE`. Rotas com a chave composta `/api/consultas/{idConsulta}/prescricoes/{numeroSequencial}`.

## Rotas

| Método | Rota | Operação |
|---|---|---|
| GET | `/api/status` | testa a conexão |
| GET | `/api/dashboard` | totais do painel |
| GET, POST | `/api/{pacientes\|medicos\|procedimentos\|consultas}` | SELECT, INSERT |
| GET, PUT, DELETE | `/api/{pacientes\|medicos\|procedimentos\|consultas}/{id}` | SELECT, UPDATE, DELETE |
| GET, POST | `/api/consultas/{idConsulta}/procedimentos` | SELECT, INSERT |
| GET, PUT, DELETE | `/api/consultas/{idConsulta}/procedimentos/{idProcedimento}` | SELECT, UPDATE, DELETE |
| GET, POST | `/api/consultas/{idConsulta}/prescricoes` | SELECT, INSERT |
| GET, PUT, DELETE | `/api/consultas/{idConsulta}/prescricoes/{numeroSequencial}` | SELECT, UPDATE, DELETE |

`GET /api/consultas` aceita os filtros `?tipo=PRESENCIAL` e `?medico=1`.
