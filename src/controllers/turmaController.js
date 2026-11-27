const db = require('../config/db');

const TURNOS_VALIDOS = ['manha', 'tarde', 'noite', 'integral'];

function listar(req, res, next) {
  try {
    const turmas = db
      .prepare('SELECT id, nome, ano_letivo, turno, criado_em FROM turmas ORDER BY ano_letivo DESC, nome ASC')
      .all();

    return res.status(200).json({
      sucesso: true,
      dados: turmas,
    });
  } catch (err) {
    return next(err);
  }
}

function criar(req, res, next) {
  try {
    const { nome, ano_letivo, turno } = req.body;
    const ano = Number(ano_letivo);

    if (!nome || !String(nome).trim() || !Number.isInteger(ano) || ano < 2000 || ano > 2100) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Informe um nome de turma válido e um ano letivo entre 2000 e 2100.',
      });
    }

    const turnoNormalizado = turno ? String(turno).toLowerCase().trim() : null;
    if (turnoNormalizado && !TURNOS_VALIDOS.includes(turnoNormalizado)) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Turno inválido. Use: manha, tarde, noite ou integral.',
      });
    }

    const info = db
      .prepare('INSERT INTO turmas (nome, ano_letivo, turno) VALUES (?, ?, ?)')
      .run(String(nome).trim(), ano, turnoNormalizado);

    const turma = db
      .prepare('SELECT id, nome, ano_letivo, turno, criado_em FROM turmas WHERE id = ?')
      .get(info.lastInsertRowid);

    return res.status(201).json({
      sucesso: true,
      mensagem: 'Turma cadastrada com sucesso.',
      dados: turma,
    });
  } catch (err) {
    return next(err);
  }
}

function atualizar(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { nome, ano_letivo, turno } = req.body;
    const ano = Number(ano_letivo);

    const existente = db.prepare('SELECT id FROM turmas WHERE id = ?').get(id);
    if (!existente) {
      return res.status(404).json({ sucesso: false, mensagem: 'Turma não encontrada.' });
    }

    if (!nome || !String(nome).trim() || !Number.isInteger(ano) || ano < 2000 || ano > 2100) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Dados de turma inválidos.',
      });
    }

    const turnoNormalizado = turno ? String(turno).toLowerCase().trim() : null;
    if (turnoNormalizado && !TURNOS_VALIDOS.includes(turnoNormalizado)) {
      return res.status(400).json({ sucesso: false, mensagem: 'Turno inválido.' });
    }

    db.prepare('UPDATE turmas SET nome = ?, ano_letivo = ?, turno = ? WHERE id = ?').run(
      String(nome).trim(),
      ano,
      turnoNormalizado,
      id
    );

    const turma = db
      .prepare('SELECT id, nome, ano_letivo, turno, criado_em FROM turmas WHERE id = ?')
      .get(id);

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Turma atualizada com sucesso.',
      dados: turma,
    });
  } catch (err) {
    return next(err);
  }
}

function remover(req, res, next) {
  try {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM turmas WHERE id = ?').run(id);

    if (info.changes === 0) {
      return res.status(404).json({ sucesso: false, mensagem: 'Turma não encontrada.' });
    }

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Turma removida com sucesso.',
    });
  } catch (err) {
    if (err.code && err.code.includes('SQLITE_CONSTRAINT')) {
      return res.status(409).json({
        sucesso: false,
        mensagem: 'Não é possível excluir a turma pois existem alunos ou gabaritos vinculados.',
      });
    }
    return next(err);
  }
}
// turmaController.js — adicionar e exportar buscarPorId
function buscarPorId(req, res, next) {
  try {
    const id = Number(req.params.id);
    const turma = db
      .prepare('SELECT id, nome, ano_letivo, turno, criado_em FROM turmas WHERE id = ?')
      .get(id);

    if (!turma) {
      return res.status(404).json({ sucesso: false, mensagem: 'Turma não encontrada.' });
    }

    return res.status(200).json({ sucesso: true, dados: turma });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listar,
  criar,
  atualizar,
  remover,
  buscarPorId,
};