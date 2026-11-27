PRAGMA foreign_keys = ON;

-- 1. Usuários iniciais (ex.: senha padrão "123456" com hash bcrypt de exemplo)
INSERT OR IGNORE INTO usuarios (id, nome, email, senha_hash, tipo, ativo) VALUES
    (1, 'Administrador Geral', 'admin@gabaritomestre.local', '$2b$10$CwTycUXWue0N6NicStup..WbarMN4j8V7.0W7K9N2x1p6Q5z8r9eS', 'admin', 1),
    (2, 'Prof. Carlos Andrade', 'professor@gabaritomestre.local', '$2b$10$CwTycUXWue0N6NicStup..WbarMN4j8V7.0W7K9N2x1p6Q5z8r9eS', 'professor', 1),
    (3, 'Ana Beatriz Silva', 'aluno@gabaritomestre.local', '$2b$10$CwTycUXWue0N6NicStup..WbarMN4j8V7.0W7K9N2x1p6Q5z8r9eS', 'aluno', 1),
    (4, 'Lucas Mendes', 'lucas.aluno@gabaritomestre.local', '$2b$10$CwTycUXWue0N6NicStup..WbarMN4j8V7.0W7K9N2x1p6Q5z8r9eS', 'aluno', 1);

-- 2. Turma inicial
INSERT OR IGNORE INTO turmas (id, nome, ano_letivo, turno) VALUES
    (1, 'ADS - 2º Semestre A', 2026, 'noite');

-- 3. Disciplina inicial
INSERT OR IGNORE INTO disciplinas (id, nome, codigo, carga_horaria) VALUES
    (1, 'Algoritmos e Programação', 'ALG101', 80);

-- 4. Alunos vinculados aos usuários do tipo 'aluno' e à turma 1
INSERT OR IGNORE INTO alunos (id, usuario_id, turma_id, matricula) VALUES
    (1, 3, 1, '2026001'),
    (2, 4, 1, '2026002');

-- 5. Gabarito de exemplo (5 questões, nota máxima 10.0; questão 3 anulada '*')
-- Peso base de cada questão = 2.0
-- Questão 3 anulada (2.0 pontos) distribuída igualmente entre 4 questões válidas (+0.5 cada)
-- Peso efetivo de cada questão válida = 2.5 (4 * 2.5 = 10.0)
INSERT OR IGNORE INTO gabaritos (id, titulo, disciplina_id, turma_id, professor_id, total_questoes, nota_maxima, alternativas_validas) VALUES
    (1, 'Avaliação Bimestral 1', 1, 1, 2, 5, 10.0, 'A,B,C,D,E');

-- 6. Questões do gabarito 1
INSERT OR IGNORE INTO gabarito_questoes (id, gabarito_id, numero_questao, resposta_correta, anulada, peso_base, peso_efetivo) VALUES
    (1, 1, 1, 'A', 0, 2.0, 2.5),
    (2, 1, 2, 'C', 0, 2.0, 2.5),
    (3, 1, 3, '*', 1, 2.0, 0.0),
    (4, 1, 4, 'D', 0, 2.0, 2.5),
    (5, 1, 5, 'B', 0, 2.0, 2.5);

-- 7. Correção manual de exemplo para a aluna 1 (acerta Q1 e Q4 + ganha Q3 anulada)
-- Acertos em questões válidas: 2 de 4 -> 2 * 2.5 = 5.0
INSERT OR IGNORE INTO correcoes (id, gabarito_id, aluno_id, nota_final, acertos, questoes_validas, origem, imagem_cartao, imagem_mime, imagem_tamanho) VALUES
    (1, 1, 1, 5.0, 2, 4, 'MANUAL', NULL, NULL, NULL);

-- 8. Respostas individuais da correção 1
INSERT OR IGNORE INTO correcao_respostas (id, correcao_id, numero_questao, resposta_dada, anulada, correta, pontuacao_obtida) VALUES
    (1, 1, 1, 'A', 0, 1, 2.5),
    (2, 1, 2, 'E', 0, 0, 0.0),
    (3, 1, 3, '*', 1, 0, 0.0),
    (4, 1, 4, 'D', 0, 1, 2.5),
    (5, 1, 5, 'C', 0, 0, 0.0);