const bcrypt = require('bcryptjs');
const db = require('../config/db');

function obterUsuarioSessao(req) {
  return req.session?.usuario || null;
}

function isPerfilAluno(req) {
  return String(obterUsuarioSessao(req)?.tipo || '').toLowerCase() === 'aluno';
}

function listar(req, res, next) {
  try {
    const usuario = obterUsuarioSessao(req);
    const turmaId = req.query.turma_id ? Number(req.query.turma_id) : null;

    let sql = `
      SELECT
        a.id,
        a.matricula,
        a.turma_id,
        t.nome AS turma_nome,
        t.ano_letivo,
        u.id AS usuario_id,
        u.nome,
        u.email,
        u.ativo
      FROM alunos a
      INNER JOIN usuarios u ON u.id = a.usuario_id
      INNER JOIN turmas t ON t.id = a.turma_id
    `;
    const condicoes = [];
    const params = [];

    if (isPerfilAluno(req)) {
      condicoes.push('a.usuario_id = ?');
      params.push(Number(usuario.id));
    } else if (turmaId) {
      condicoes.push('a.turma_id = ?');
      params.push(turmaId);
    }

    if (condicoes.length > 0) {
      sql += ` WHERE ${condicoes.join(' AND ')}`;
    }

    sql += ' ORDER BY u.nome ASC';

    const alunos = db.prepare(sql).all(...params);
    return res.status(200).json({
      sucesso: true,
      dados: alunos,
    });
  } catch (err) {
    return next(err);
  }
}

function criar(req, res, next) {
  try {
    if (isPerfilAluno(req)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Acesso negado para cadastrar novos alunos.',
      });
    }

    const { nome, email, senha, matricula, turma_id } = req.body;
    const turmaId = Number(turma_id);

    if (!nome || !String(nome).trim() || !email || !String(email).trim() || !matricula || !String(matricula).trim() || !turmaId) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Nome, e-mail, matrícula e turma são obrigatórios.',
      });
    }

    const turma = db.prepare('SELECT id FROM turmas WHERE id = ?').get(turmaId);
    if (!turma) {
      return res.status(404).json({
        sucesso: false,
        mensagem: 'Turma informada não encontrada.',
      });
    }

    const senhaInicial = senha && String(senha).trim().length >= 4 ? String(senha).trim() : '123456';
    const senhaHash = bcrypt.hashSync(senhaInicial, 10);

    const criarTransacao = db.transaction(() => {
      const infoUsuario = db
        .prepare('INSERT INTO usuarios (nome, email, senha_hash, tipo, ativo) VALUES (?, ?, ?, ?, 1)')
        .run(String(nome).trim(), String(email).trim().toLowerCase(), senhaHash, 'aluno');

      const infoAluno = db
        .prepare('INSERT INTO alunos (usuario_id, turma_id, matricula) VALUES (?, ?, ?)')
        .run(infoUsuario.lastInsertRowid, turmaId, String(matricula).trim());

      return infoAluno.lastInsertRowid;
    });

    const alunoId = criarTransacao();

    const aluno = db
      .prepare(
        `
        SELECT
          a.id,
          a.matricula,
          a.turma_id,
          t.nome AS turma_nome,
          u.id AS usuario_id,
          u.nome,
          u.email
        FROM alunos a
        INNER JOIN usuarios u ON u.id = a.usuario_id
        INNER JOIN turmas t ON t.id = a.turma_id
        WHERE a.id = ?
      `
      )
      .get(alunoId);

    return res.status(201).json({
      sucesso: true,
      mensagem: 'Aluno cadastrado com sucesso.',
      dados: aluno,
    });
  } catch (err) {
    if (err.code && err.code.includes('SQLITE_CONSTRAINT_UNIQUE')) {
      return res.status(409).json({
        sucesso: false,
        mensagem: 'Já existe um usuário com este e-mail ou um aluno com esta matrícula.',
      });
    }
    return next(err);
  }
}

function atualizar(req, res, next) {
  try {
    const id = Number(req.params.id);
    const usuarioSessao = obterUsuarioSessao(req);

    const alunoAtual = db
      .prepare(
        `
        SELECT a.id, a.usuario_id, a.turma_id, a.matricula, u.nome, u.email
        FROM alunos a
        INNER JOIN usuarios u ON u.id = a.usuario_id
        WHERE a.id = ?
      `
      )
      .get(id);

    if (!alunoAtual) {
      return res.status(404).json({ sucesso: false, mensagem: 'Aluno não encontrado.' });
    }

    if (isPerfilAluno(req)) {
      if (Number(alunoAtual.usuario_id) !== Number(usuarioSessao?.id)) {
        return res.status(403).json({
          sucesso: false,
          mensagem: 'Você só pode editar o próprio cadastro.',
        });
      }

      const novaSenha = req.body?.senha !== undefined ? String(req.body.senha).trim() : '';
      if (!novaSenha || novaSenha.length < 4) {
        return res.status(400).json({
          sucesso: false,
          mensagem: 'Informe uma nova senha com pelo menos 4 caracteres.',
        });
      }

      const senhaHash = bcrypt.hashSync(novaSenha, 10);
      db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(
        senhaHash,
        alunoAtual.usuario_id
      );

      return res.status(200).json({
        sucesso: true,
        mensagem: 'Senha atualizada com sucesso.',
        dados: {
          id: alunoAtual.id,
          matricula: alunoAtual.matricula,
          turma_id: alunoAtual.turma_id,
          usuario_id: alunoAtual.usuario_id,
          nome: alunoAtual.nome,
          email: alunoAtual.email,
        },
      });
    }

    const { nome, email, matricula, turma_id, senha } = req.body;
    const turmaId = Number(turma_id);

    if (!nome || !String(nome).trim() || !email || !String(email).trim() || !matricula || !String(matricula).trim() || !turmaId) {
      return res.status(400).json({ sucesso: false, mensagem: 'Campos obrigatórios não preenchidos.' });
    }

    const turma = db.prepare('SELECT id FROM turmas WHERE id = ?').get(turmaId);
    if (!turma) {
      return res.status(404).json({ sucesso: false, mensagem: 'Turma não encontrada.' });
    }

    const senhaLimpa = senha && String(senha).trim().length >= 4 ? String(senha).trim() : null;
    const senhaHash = senhaLimpa ? bcrypt.hashSync(senhaLimpa, 10) : null;

    const atualizarTransacao = db.transaction(() => {
      if (senhaHash) {
        db.prepare('UPDATE usuarios SET nome = ?, email = ?, senha_hash = ? WHERE id = ?').run(
          String(nome).trim(),
          String(email).trim().toLowerCase(),
          senhaHash,
          alunoAtual.usuario_id
        );
      } else {
        db.prepare('UPDATE usuarios SET nome = ?, email = ? WHERE id = ?').run(
          String(nome).trim(),
          String(email).trim().toLowerCase(),
          alunoAtual.usuario_id
        );
      }

      db.prepare('UPDATE alunos SET matricula = ?, turma_id = ? WHERE id = ?').run(
        String(matricula).trim(),
        turmaId,
        id
      );
    });

    atualizarTransacao();

    const aluno = db
      .prepare(
        `
        SELECT
          a.id,
          a.matricula,
          a.turma_id,
          t.nome AS turma_nome,
          u.id AS usuario_id,
          u.nome,
          u.email
        FROM alunos a
        INNER JOIN usuarios u ON u.id = a.usuario_id
        INNER JOIN turmas t ON t.id = a.turma_id
        WHERE a.id = ?
      `
      )
      .get(id);

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Aluno atualizado com sucesso.',
      dados: aluno,
    });
  } catch (err) {
    if (err.code && err.code.includes('SQLITE_CONSTRAINT_UNIQUE')) {
      return res.status(409).json({
        sucesso: false,
        mensagem: 'E-mail ou matrícula já em uso por outro registro.',
      });
    }
    return next(err);
  }
}

function remover(req, res, next) {
  try {
    if (isPerfilAluno(req)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Acesso negado para remover alunos.',
      });
    }

    const id = Number(req.params.id);
    const aluno = db.prepare('SELECT id, usuario_id FROM alunos WHERE id = ?').get(id);

    if (!aluno) {
      return res.status(404).json({ sucesso: false, mensagem: 'Aluno não encontrado.' });
    }

    db.prepare('DELETE FROM usuarios WHERE id = ?').run(aluno.usuario_id);

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Aluno removido com sucesso.',
    });
  } catch (err) {
    return next(err);
  }
}

function buscarPorId(req, res, next) {
  try {
    const id = Number(req.params.id);
    const usuarioSessao = obterUsuarioSessao(req);

    const aluno = db
      .prepare(
        `
        SELECT
          a.id,
          a.matricula,
          a.turma_id,
          t.nome AS turma_nome,
          t.ano_letivo,
          u.id AS usuario_id,
          u.nome,
          u.email,
          u.ativo
        FROM alunos a
        INNER JOIN usuarios u ON u.id = a.usuario_id
        INNER JOIN turmas t ON t.id = a.turma_id
        WHERE a.id = ?
      `
      )
      .get(id);

    if (!aluno) {
      return res.status(404).json({ sucesso: false, mensagem: 'Aluno não encontrado.' });
    }

    if (isPerfilAluno(req) && Number(aluno.usuario_id) !== Number(usuarioSessao?.id)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Acesso negado ao cadastro de outro aluno.',
      });
    }

    return res.status(200).json({ sucesso: true, dados: aluno });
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