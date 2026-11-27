const db = require('../config/db');
const { calcularCorrecao } = require('./correcaoController');

function listar(req, res, next) {
  try {
    const gabaritos = db
      .prepare(
        `SELECT
          g.id,
          g.titulo,
          g.turma_id,
          t.nome AS turma_nome,
          g.disciplina_id,
          d.nome AS disciplina_nome,
          g.professor_id,
          g.total_questoes,
          g.nota_maxima,
          g.alternativas_validas,
          COALESCE(SUM(CASE WHEN gq.anulada = 1 OR gq.resposta_correta = '*' THEN 1 ELSE 0 END), 0) AS total_anuladas
        FROM gabaritos g
        INNER JOIN turmas t ON t.id = g.turma_id
        INNER JOIN disciplinas d ON d.id = g.disciplina_id
        LEFT JOIN gabarito_questoes gq ON gq.gabarito_id = g.id
        GROUP BY g.id
        ORDER BY g.id DESC`
      )
      .all();

    return res.status(200).json({ sucesso: true, dados: gabaritos });
  } catch (err) {
    return next(err);
  }
}

function buscarPorId(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ sucesso: false, mensagem: 'ID de gabarito inválido.' });
    }

    const gabarito = db
      .prepare(
        `SELECT
          g.*,
          t.nome AS turma_nome,
          d.nome AS disciplina_nome
        FROM gabaritos g
        INNER JOIN turmas t ON t.id = g.turma_id
        INNER JOIN disciplinas d ON d.id = g.disciplina_id
        WHERE g.id = ?`
      )
      .get(id);

    if (!gabarito) {
      return res.status(404).json({ sucesso: false, mensagem: 'Gabarito não encontrado.' });
    }

    const questoes = db
      .prepare(
        `SELECT id, numero_questao, resposta_correta, anulada, peso_base, peso_efetivo
         FROM gabarito_questoes
         WHERE gabarito_id = ?
         ORDER BY numero_questao ASC`
      )
      .all(id);

    return res.status(200).json({
      sucesso: true,
      dados: {
        ...gabarito,
        total_questoes: questoes.length || gabarito.total_questoes,
        questoes,
      },
    });
  } catch (err) {
    return next(err);
  }
}

function normalizarQuestoesGabarito(questoes, notaMaxima) {
  const totalQuestoes = questoes.length;
  const validas = questoes.filter((q) => !q.anulada && String(q.resposta_correta || '').trim() !== '*');
  const pesoBase = totalQuestoes > 0 ? Number(notaMaxima) / totalQuestoes : 0;
  const pesoEfetivo = validas.length > 0 ? Number(notaMaxima) / validas.length : 0;

  return questoes.map((q) => {
    const anulada = Boolean(q.anulada) || String(q.resposta_correta || '').trim() === '*';
    return {
      numero_questao: Number(q.numero_questao),
      resposta_correta: anulada ? '*' : String(q.resposta_correta || '').trim().toUpperCase(),
      anulada: anulada ? 1 : 0,
      peso_base: Number(pesoBase.toFixed(4)),
      peso_efetivo: anulada ? 0 : Number(pesoEfetivo.toFixed(4)),
    };
  });
}

function criar(req, res, next) {
  try {
    const {
      titulo,
      turma_id,
      disciplina_id,
      nota_maxima = 10,
      alternativas_validas = 'A,B,C,D,E',
      questoes,
    } = req.body;

    const professorId = Number(req.body.professor_id || req.session?.usuario?.id);

    if (!titulo || !turma_id || !disciplina_id || !professorId || !Array.isArray(questoes) || questoes.length === 0) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Título, turma, disciplina, professor e questões são obrigatórios.',
      });
    }

    const questoesNorm = normalizarQuestoesGabarito(questoes, nota_maxima);

    const criarTx = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO gabaritos (
            titulo, disciplina_id, turma_id, professor_id, total_questoes, nota_maxima, alternativas_validas
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          String(titulo).trim(),
          Number(disciplina_id),
          Number(turma_id),
          professorId,
          questoesNorm.length,
          Number(nota_maxima),
          String(alternativas_validas).trim().toUpperCase()
        );

      const gabaritoId = info.lastInsertRowid;
      const stmtQ = db.prepare(
        `INSERT INTO gabarito_questoes (
          gabarito_id, numero_questao, resposta_correta, anulada, peso_base, peso_efetivo
        ) VALUES (?, ?, ?, ?, ?, ?)`
      );

      for (const q of questoesNorm) {
        stmtQ.run(gabaritoId, q.numero_questao, q.resposta_correta, q.anulada, q.peso_base, q.peso_efetivo);
      }

      return gabaritoId;
    });

    const id = criarTx();
    return res.status(201).json({
      sucesso: true,
      mensagem: 'Gabarito criado com sucesso.',
      dados: { id },
    });
  } catch (err) {
    return next(err);
  }
}

function atualizarQuestoes(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ sucesso: false, mensagem: 'ID de gabarito inválido.' });
    }

    const existente = db.prepare('SELECT * FROM gabaritos WHERE id = ?').get(id);
    if (!existente) {
      return res.status(404).json({ sucesso: false, mensagem: 'Gabarito não encontrado.' });
    }

    const titulo = req.body.titulo ? String(req.body.titulo).trim() : existente.titulo;
    const turmaId = req.body.turma_id ? Number(req.body.turma_id) : existente.turma_id;
    const disciplinaId = req.body.disciplina_id ? Number(req.body.disciplina_id) : existente.disciplina_id;
    const notaMaxima = req.body.nota_maxima !== undefined ? Number(req.body.nota_maxima) : existente.nota_maxima;
    const alternativasValidas = req.body.alternativas_validas
      ? String(req.body.alternativas_validas).trim().toUpperCase()
      : existente.alternativas_validas;

    const questoes = Array.isArray(req.body.questoes) ? req.body.questoes : [];
    if (questoes.length === 0) {
      return res.status(400).json({ sucesso: false, mensagem: 'Informe as questões do gabarito.' });
    }

    const questoesNorm = normalizarQuestoesGabarito(questoes, notaMaxima);

    const atualizarTx = db.transaction(() => {
      db.prepare(
        `UPDATE gabaritos
         SET titulo = ?, disciplina_id = ?, turma_id = ?, total_questoes = ?, nota_maxima = ?, alternativas_validas = ?
         WHERE id = ?`
      ).run(titulo, disciplinaId, turmaId, questoesNorm.length, notaMaxima, alternativasValidas, id);

      db.prepare('DELETE FROM gabarito_questoes WHERE gabarito_id = ?').run(id);

      const stmtQ = db.prepare(
        `INSERT INTO gabarito_questoes (
          gabarito_id, numero_questao, resposta_correta, anulada, peso_base, peso_efetivo
        ) VALUES (?, ?, ?, ?, ?, ?)`
      );
      for (const q of questoesNorm) {
        stmtQ.run(id, q.numero_questao, q.resposta_correta, q.anulada, q.peso_base, q.peso_efetivo);
      }

      if (typeof calcularCorrecao === 'function') {
        const gabaritoAtualizado = db.prepare('SELECT * FROM gabaritos WHERE id = ?').get(id);
        const questoesSalvas = db
          .prepare('SELECT * FROM gabarito_questoes WHERE gabarito_id = ? ORDER BY numero_questao ASC')
          .all(id);

        const correcoesVinculadas = db
          .prepare('SELECT id FROM correcoes WHERE gabarito_id = ?')
          .all(id);

        for (const corr of correcoesVinculadas) {
          const respAluno = db
            .prepare(
              `SELECT numero_questao, resposta_dada
               FROM correcao_respostas
               WHERE correcao_id = ?
               ORDER BY numero_questao ASC`
            )
            .all(corr.id);

          if (respAluno.length === questoesSalvas.length) {
            const respostasFormatadas = respAluno.map((r) => ({
              numero_questao: r.numero_questao,
              em_branco: r.resposta_dada === 'BRANCO',
              resposta_marcada: r.resposta_dada === 'BRANCO' ? '' : r.resposta_dada,
            }));

            const recalc = calcularCorrecao({
              gabarito: gabaritoAtualizado,
              questoesGabarito: questoesSalvas,
              respostasAluno: respostasFormatadas,
            });

            const questoesValidas = Math.max(1, questoesSalvas.length - recalc.total_anuladas);

            db.prepare(
              `UPDATE correcoes
               SET nota_final = ?, acertos = ?, questoes_validas = ?, corrigido_em = datetime('now', 'localtime')
               WHERE id = ?`
            ).run(recalc.nota_final, recalc.acertos, questoesValidas, corr.id);

            db.prepare('DELETE FROM correcao_respostas WHERE correcao_id = ?').run(corr.id);
            const stmtResp = db.prepare(
              `INSERT INTO correcao_respostas (
                correcao_id, numero_questao, resposta_dada, anulada, correta, pontuacao_obtida
              ) VALUES (?, ?, ?, ?, ?, ?)`
            );
            for (const item of recalc.itens) {
              const respostaDada = item.em_branco ? 'BRANCO' : item.resposta_marcada;
              stmtResp.run(
                corr.id,
                item.numero_questao,
                respostaDada,
                item.anulada ? 1 : 0,
                item.correta,
                item.nota_obtida
              );
            }
          }
        }
      }
    });

    atualizarTx();
    return res.status(200).json({
      sucesso: true,
      mensagem: 'Gabarito atualizado e correções vinculadas recalculadas.',
    });
  } catch (err) {
    return next(err);
  }
}

function remover(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ sucesso: false, mensagem: 'ID de gabarito inválido.' });
    }
    const info = db.prepare('DELETE FROM gabaritos WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ sucesso: false, mensagem: 'Gabarito não encontrado.' });
    }
    return res.status(200).json({ sucesso: true, mensagem: 'Gabarito removido com sucesso.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listar,
  buscarPorId,
  criar,
  atualizarQuestoes,
  remover,
};