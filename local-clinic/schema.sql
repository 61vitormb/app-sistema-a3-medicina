CREATE DATABASE IF NOT EXISTS clinica_medica
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE clinica_medica;
SET NAMES utf8mb4;

CREATE TABLE PACIENTE (
    codigo_paciente INTEGER NOT NULL AUTO_INCREMENT,
    nome_completo   VARCHAR(150) NOT NULL,
    cpf             VARCHAR(14) NOT NULL,
    data_nascimento DATE NOT NULL,
    telefone        VARCHAR(20) NOT NULL,
    endereco        VARCHAR(255) NOT NULL,
    CONSTRAINT PACIENTE_PK PRIMARY KEY (codigo_paciente),
    CONSTRAINT PACIENTE_cpf_UN UNIQUE (cpf)
);

CREATE TABLE MEDICO (
    codigo_medico           INTEGER NOT NULL AUTO_INCREMENT,
    nome                    VARCHAR(150) NOT NULL,
    crm                     VARCHAR(20) NOT NULL,
    especialidade_principal VARCHAR(100) NOT NULL,
    CONSTRAINT MEDICO_PK PRIMARY KEY (codigo_medico),
    CONSTRAINT MEDICO_crm_UN UNIQUE (crm)
);

CREATE TABLE PROCEDIMENTO (
    codigo_procedimento INTEGER NOT NULL AUTO_INCREMENT,
    nome                VARCHAR(120) NOT NULL,
    categoria           VARCHAR(50) NOT NULL,
    descricao           VARCHAR(300) NULL,
    CONSTRAINT PROCEDIMENTO_PK PRIMARY KEY (codigo_procedimento)
);

CREATE TABLE CONSULTA (
    codigo_consulta          INTEGER NOT NULL AUTO_INCREMENT,
    data_consulta            DATE NOT NULL,
    horario                  TIME NOT NULL,
    tipo_consulta            VARCHAR(20) NOT NULL,
    motivo                   VARCHAR(255) NOT NULL,
    diagnostico              VARCHAR(500) NULL,
    observacoes_clinicas     VARCHAR(500) NULL,
    PACIENTE_codigo_paciente INTEGER NOT NULL,
    MEDICO_codigo_medico     INTEGER NOT NULL,
    CONSTRAINT CONSULTA_PK PRIMARY KEY (codigo_consulta),
    CONSTRAINT CONSULTA_tipo_consulta_CK CHECK (tipo_consulta IN ('PRESENCIAL', 'TELECONSULTA', 'DOMICILIAR')),
    CONSTRAINT CONSULTA_MEDICO_FK FOREIGN KEY (MEDICO_codigo_medico)
        REFERENCES MEDICO (codigo_medico),
    CONSTRAINT CONSULTA_PACIENTE_FK FOREIGN KEY (PACIENTE_codigo_paciente)
        REFERENCES PACIENTE (codigo_paciente)
);

-- Entidade Associativa (Relacionamento N:N entre CONSULTA e PROCEDIMENTO com Chave Primária Composta)
CREATE TABLE CONSULTA_PROCEDIMENTO (
    data_realizacao                  DATE NOT NULL,
    quantidade                       INTEGER NOT NULL,
    valor_cobrado                    DECIMAL(10, 2) NOT NULL,
    resultado                        VARCHAR(500) NULL,
    CONSULTA_codigo_consulta         INTEGER NOT NULL,
    PROCEDIMENTO_codigo_procedimento INTEGER NOT NULL,
    CONSTRAINT CONSULTA_PROCEDIMENTO_PK PRIMARY KEY (CONSULTA_codigo_consulta, PROCEDIMENTO_codigo_procedimento),
    CONSTRAINT CONSULTA_PROCEDIMENTO_CONSULTA_FK FOREIGN KEY (CONSULTA_codigo_consulta)
        REFERENCES CONSULTA (codigo_consulta)
        ON DELETE CASCADE,
    CONSTRAINT CONSULTA_PROCEDIMENTO_PROCEDIMENTO_FK FOREIGN KEY (PROCEDIMENTO_codigo_procedimento)
        REFERENCES PROCEDIMENTO (codigo_procedimento)
);

-- Entidade Fraca (Identificação depende de CONSULTA + chave parcial numero_sequencial)
CREATE TABLE ITEM_PRESCRICAO (
    numero_sequencial        INTEGER NOT NULL,
    nome_medicamento         VARCHAR(120) NOT NULL,
    dosagem                  VARCHAR(50) NOT NULL,
    frequencia               VARCHAR(80) NOT NULL,
    duracao_tratamento       VARCHAR(50) NOT NULL,
    CONSULTA_codigo_consulta INTEGER NOT NULL,
    CONSTRAINT ITEM_PRESCRICAO_PK PRIMARY KEY (numero_sequencial, CONSULTA_codigo_consulta),
    CONSTRAINT ITEM_PRESCRICAO_CONSULTA_FK FOREIGN KEY (CONSULTA_codigo_consulta)
        REFERENCES CONSULTA (codigo_consulta)
        ON DELETE CASCADE
);
