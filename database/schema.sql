PRAGMA foreign_keys = ON;

-- 1. Usuários (login unificado: admin, professor, aluno)
CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('admin', 'professor', 'aluno')),
    ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
    criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 2. Turmas
CREATE TABLE IF NOT EXISTS turmas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    ano_letivo INTEGER NOT NULL,
    turno TEXT CHECK (turno IN ('manha', 'tarde', 'noite', 'integral')),
    criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 3. Disciplinas
CREATE TABLE IF NOT EXISTS disciplinas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    codigo TEXT NOT NULL UNIQUE,
    carga_horaria INTEGER CHECK (carga_horaria > 0),
    criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 4. Alunos (vinculados a um usuário do tipo 'aluno' e a uma turma)
CREATE TABLE IF NOT EXISTS alunos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL UNIQUE,
    turma_id INTEGER NOT NULL,
    matricula TEXT NOT NULL UNIQUE,
    criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (turma_id) REFERENCES turmas(id) ON DELETE RESTRICT
);

-- 5. Gabaritos (somente múltipla escolha)
CREATE TABLE IF NOT EXISTS gabaritos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    disciplina_id INTEGER NOT NULL,
    turma_id INTEGER NOT NULL,
    professor_id INTEGER NOT NULL,
    total_questoes INTEGER NOT NULL CHECK (total_questoes > 0),
    nota_maxima REAL NOT NULL DEFAULT 10.0 CHECK (nota_maxima > 0),
    alternativas_validas TEXT NOT NULL DEFAULT 'A,B,C,D,E',
    criado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id) ON DELETE RESTRICT,
    FOREIGN KEY (turma_id) REFERENCES turmas(id) ON DELETE RESTRICT,
    FOREIGN KEY (professor_id) REFERENCES usuarios(id) ON DELETE RESTRICT
);

-- 6. Questões do Gabarito (suporta anulada '*' com redistribuição de peso)
CREATE TABLE IF NOT EXISTS gabarito_questoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    gabarito_id INTEGER NOT NULL,
    numero_questao INTEGER NOT NULL CHECK (numero_questao > 0),
    resposta_correta TEXT NOT NULL CHECK (resposta_correta IN ('A', 'B', 'C', 'D', 'E', '*')),
    anulada INTEGER NOT NULL DEFAULT 0 CHECK (anulada IN (0, 1)),
    peso_base REAL NOT NULL CHECK (peso_base >= 0),
    peso_efetivo REAL NOT NULL CHECK (peso_efetivo >= 0),
    UNIQUE (gabarito_id, numero_questao),
    FOREIGN KEY (gabarito_id) REFERENCES gabaritos(id) ON DELETE CASCADE
);

-- 7. Correções / Cartões Resposta (inclui imagem BLOB até 5 MB = 5.242.880 bytes)
CREATE TABLE IF NOT EXISTS correcoes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    gabarito_id INTEGER NOT NULL,
    aluno_id INTEGER NOT NULL,
    nota_final REAL NOT NULL CHECK (nota_final >= 0),
    acertos INTEGER NOT NULL DEFAULT 0 CHECK (acertos >= 0),
    questoes_validas INTEGER NOT NULL CHECK (questoes_validas > 0),
    origem TEXT NOT NULL CHECK (origem IN ('MANUAL', 'IMAGEM')),
    imagem_cartao BLOB,
    imagem_mime TEXT CHECK (imagem_mime IS NULL OR imagem_mime IN ('image/jpeg', 'image/png', 'image/webp')),
    imagem_tamanho INTEGER CHECK (
        imagem_tamanho IS NULL
        OR (imagem_tamanho > 0 AND imagem_tamanho <= 5242880)
    ),
    corrigido_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE (gabarito_id, aluno_id),
    CHECK (
        (origem = 'MANUAL' AND imagem_cartao IS NULL AND imagem_mime IS NULL AND imagem_tamanho IS NULL)
        OR
        (origem = 'IMAGEM' AND imagem_cartao IS NOT NULL AND imagem_mime IS NOT NULL AND imagem_tamanho IS NOT NULL AND imagem_tamanho <= 5242880)
    ),
    FOREIGN KEY (gabarito_id) REFERENCES gabaritos(id) ON DELETE CASCADE,
    FOREIGN KEY (aluno_id) REFERENCES alunos(id) ON DELETE CASCADE
);

-- 8. Respostas Individuais por Correção
CREATE TABLE IF NOT EXISTS correcao_respostas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    correcao_id INTEGER NOT NULL,
    numero_questao INTEGER NOT NULL CHECK (numero_questao > 0),
    resposta_dada TEXT NOT NULL CHECK (resposta_dada IN ('A', 'B', 'C', 'D', 'E', 'BRANCO', 'DUPLA', '*')),
    anulada INTEGER NOT NULL DEFAULT 0 CHECK (anulada IN (0, 1)),
    correta INTEGER NOT NULL DEFAULT 0 CHECK (correta IN (0, 1)),
    pontuacao_obtida REAL NOT NULL DEFAULT 0 CHECK (pontuacao_obtida >= 0),
    UNIQUE (correcao_id, numero_questao),
    FOREIGN KEY (correcao_id) REFERENCES correcoes(id) ON DELETE CASCADE
);

-- Índices para consultas rápidas e relatórios
CREATE INDEX IF NOT EXISTS idx_usuarios_tipo ON usuarios(tipo);
CREATE INDEX IF NOT EXISTS idx_alunos_turma ON alunos(turma_id);
CREATE INDEX IF NOT EXISTS idx_gabaritos_turma_disciplina ON gabaritos(turma_id, disciplina_id);
CREATE INDEX IF NOT EXISTS idx_gabarito_questoes_gabarito ON gabarito_questoes(gabarito_id);
CREATE INDEX IF NOT EXISTS idx_correcoes_gabarito ON correcoes(gabarito_id);
CREATE INDEX IF NOT EXISTS idx_correcoes_aluno ON correcoes(aluno_id);
CREATE INDEX IF NOT EXISTS idx_correcao_respostas_correcao ON correcao_respostas(correcao_id);