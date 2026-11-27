const db = require('../config/db');

function listar(req, res, next) {
  try {
    const disciplinas = db
      .prepare('SELECT id, nome, codigo, carga_horaria, criado_em FROM disciplinas ORDER BY nome ASC')
      .all();

    return res.status(200).json({
      sucesso: true,
      dados: disciplinas,
    });
  } catch (err) {
    return next(err);
  }
}

function criar(req, res, next) {
  try {
    const { nome, codigo, carga_horaria } = req.body;
    const carga = carga_horaria !== undefined && carga_horaria !== '' ? Number(carga_horaria) : null;

    if (!nome || !String(nome).trim() || !codigo || !String(codigo).trim()) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Nome e código da disciplina são obrigatórios.',
      });
    }

    if (carga !== null && (!Number.isInteger(carga) || carga <= 0)) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Carga horária deve ser um número inteiro maior que zero.',
      });
    }

    const info = db
      .prepare('INSERT INTO disciplinas (nome, codigo, carga_horaria) VALUES (?, ?, ?)')
      .run(String(nome).trim(), String(codigo).trim().toUpperCase(), carga);

    const disciplina = db
      .prepare('SELECT id, nome, codigo, carga_horaria, criado_em FROM disciplinas WHERE id = ?')
      .get(info.lastInsertRowid);

    return res.status(201).json({
      sucesso: true,
      mensagem: 'Disciplina cadastrada com sucesso.',
      dados: disciplina,
    });
  } catch (err) {
    if (err.code && err.code.includes('SQLITE_CONSTRAINT_UNIQUE')) {
      return res.status(409).json({
        sucesso: false,
        mensagem: 'Já existe uma disciplina cadastrada com este código.',
      });
    }
    return next(err);
  }
}

function atualizar(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { nome, codigo, carga_horaria } = req.body;
    const carga = carga_horaria !== undefined && carga_horaria !== '' ? Number(carga_horaria) : null;

    const existente = db.prepare('SELECT id FROM disciplinas WHERE id = ?').get(id);
    if (!existente) {
      return res.status(404).json({ sucesso: false, mensagem: 'Disciplina não encontrada.' });
    }

    if (!nome || !String(nome).trim() || !codigo || !String(codigo).trim()) {
      return res.status(400).json({ sucesso: false, mensagem: 'Nome e código são obrigatórios.' });
    }

    if (carga !== null && (!Number.isInteger(carga) || carga <= 0)) {
      return res.status(400).json({ sucesso: false, mensagem: 'Carga horária inválida.' });
    }

    db.prepare('UPDATE disciplinas SET nome = ?, codigo = ?, carga_horaria = ? WHERE id = ?').run(
      String(nome).trim(),
      String(codigo).trim().toUpperCase(),
      carga,
      id
    );

    const disciplina = db
      .prepare('SELECT id, nome, codigo, carga_horaria, criado_em FROM disciplinas WHERE id = ?')
      .get(id);

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Disciplina atualizada com sucesso.',
      dados: disciplina,
    });
  } catch (err) {
    if (err.code && err.code.includes('SQLITE_CONSTRAINT_UNIQUE')) {
      return res.status(409).json({
        sucesso: false,
        mensagem: 'Já existe outra disciplina com este código.',
      });
    }
    return next(err);
  }
}

function remover(req, res, next) {
  try {
    const id = Number(req.params.id);
    const info = db.prepare('DELETE FROM disciplinas WHERE id = ?').run(id);

    if (info.changes === 0) {
      return res.status(404).json({ sucesso: false, mensagem: 'Disciplina não encontrada.' });
    }

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Disciplina removida com sucesso.',
    });
  } catch (err) {
    if (err.code && err.code.includes('SQLITE_CONSTRAINT')) {
      return res.status(409).json({
        sucesso: false,
        mensagem: 'Não é possível excluir a disciplina pois existem gabaritos vinculados.',
      });
    }
    return next(err);
  }
}

// disciplinaController.js — adicionar e exportar buscarPorId
function buscarPorId(req, res, next) {
  try {
    const id = Number(req.params.id);
    const disciplina = db
      .prepare('SELECT id, nome, codigo, carga_horaria, criado_em FROM disciplinas WHERE id = ?')
      .get(id);

    if (!disciplina) {
      return res.status(404).json({ sucesso: false, mensagem: 'Disciplina não encontrada.' });
    }

    return res.status(200).json({ sucesso: true, dados: disciplina });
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