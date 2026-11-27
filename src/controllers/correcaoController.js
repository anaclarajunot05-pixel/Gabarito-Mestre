const db = require('../config/db');
const correcaoService = require('../services/correcaoService');
const omrService = require('../services/omrService');

function obterUsuarioSessao(req) {
  return req.session?.usuario || null;
}

function isPerfilAluno(req) {
  return String(obterUsuarioSessao(req)?.tipo || '').toLowerCase() === 'aluno';
}

function buscarAlunoIdPorUsuario(usuarioId) {
  if (!usuarioId) return null;
  const registro = db.prepare('SELECT id FROM alunos WHERE usuario_id = ?').get(Number(usuarioId));
  return registro ? Number(registro.id) : null;
}

function listar(req, res, next) {
  try {
    const gabaritoId = req.query.gabarito_id ? Number(req.query.gabarito_id) : null;
    let alunoId = req.query.aluno_id ? Number(req.query.aluno_id) : null;

    if (isPerfilAluno(req)) {
      const proprioAlunoId = buscarAlunoIdPorUsuario(obterUsuarioSessao(req)?.id);
      if (!proprioAlunoId) {
        return res.status(200).json({ sucesso: true, dados: [] });
      }
      if (alunoId && alunoId !== proprioAlunoId) {
        return res.status(403).json({
          sucesso: false,
          mensagem: 'Acesso negado às correções de outro aluno.',
        });
      }
      alunoId = proprioAlunoId;
    }

    let sql = `
      SELECT
        c.id,
        c.gabarito_id,
        g.titulo AS gabarito_titulo,
        g.nota_maxima,
        c.aluno_id,
        u.nome AS aluno_nome,
        a.matricula,
        c.nota_final,
        c.acertos,
        c.questoes_validas,
        c.origem,
        CASE WHEN c.imagem_cartao IS NOT NULL THEN 1 ELSE 0 END AS possui_imagem,
        c.imagem_tamanho,
        c.corrigido_em
      FROM correcoes c
      INNER JOIN gabaritos g ON g.id = c.gabarito_id
      INNER JOIN alunos a ON a.id = c.aluno_id
      INNER JOIN usuarios u ON u.id = a.usuario_id
    `;
    const condicoes = [];
    const params = [];

    if (gabaritoId && Number.isInteger(gabaritoId) && gabaritoId > 0) {
      condicoes.push('c.gabarito_id = ?');
      params.push(gabaritoId);
    }

    if (alunoId && Number.isInteger(alunoId) && alunoId > 0) {
      condicoes.push('c.aluno_id = ?');
      params.push(alunoId);
    }

    if (condicoes.length > 0) {
      sql += ` WHERE ${condicoes.join(' AND ')}`;
    }

    sql += ' ORDER BY c.corrigido_em DESC, c.id DESC';

    const correcoes = db.prepare(sql).all(...params);
    return res.status(200).json({
      sucesso: true,
      dados: correcoes,
    });
  } catch (err) {
    return next(err);
  }
}

function buscarPorId(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ sucesso: false, mensagem: 'ID de correção inválido.' });
    }

    const correcao = db
      .prepare(
        `
        SELECT
          c.id,
          c.gabarito_id,
          g.titulo AS gabarito_titulo,
          g.nota_maxima,
          c.aluno_id,
          a.usuario_id AS aluno_usuario_id,
          u.nome AS aluno_nome,
          a.matricula,
          c.nota_final,
          c.acertos,
          c.questoes_validas,
          c.origem,
          c.imagem_mime,
          c.imagem_tamanho,
          CASE WHEN c.imagem_cartao IS NOT NULL THEN 1 ELSE 0 END AS possui_imagem,
          c.corrigido_em
        FROM correcoes c
        INNER JOIN gabaritos g ON g.id = c.gabarito_id
        INNER JOIN alunos a ON a.id = c.aluno_id
        INNER JOIN usuarios u ON u.id = a.usuario_id
        WHERE c.id = ?
      `
      )
      .get(id);

    if (!correcao) {
      return res.status(404).json({ sucesso: false, mensagem: 'Correção não encontrada.' });
    }

    if (isPerfilAluno(req) && Number(correcao.aluno_usuario_id) !== Number(obterUsuarioSessao(req)?.id)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Acesso negado à correção de outro aluno.',
      });
    }

    const respostas = db
      .prepare(
        `
        SELECT id, numero_questao, resposta_dada, anulada, correta, pontuacao_obtida
        FROM correcao_respostas
        WHERE correcao_id = ?
        ORDER BY numero_questao ASC
      `
      )
      .all(id);

    delete correcao.aluno_usuario_id;

    return res.status(200).json({
      sucesso: true,
      dados: {
        ...correcao,
        respostas,
      },
    });
  } catch (err) {
    return next(err);
  }
}

function obterImagem(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ sucesso: false, mensagem: 'ID de correção inválido.' });
    }

    const registro = db
      .prepare(
        `
        SELECT c.imagem_cartao, c.imagem_mime, a.usuario_id AS aluno_usuario_id
        FROM correcoes c
        INNER JOIN alunos a ON a.id = c.aluno_id
        WHERE c.id = ?
      `
      )
      .get(id);

    if (!registro || !registro.imagem_cartao) {
      return res.status(404).json({
        sucesso: false,
        mensagem: 'Imagem do cartão-resposta não encontrada para esta correção.',
      });
    }

    if (isPerfilAluno(req) && Number(registro.aluno_usuario_id) !== Number(obterUsuarioSessao(req)?.id)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Acesso negado à imagem do cartão de outro aluno.',
      });
    }

    res.setHeader('Content-Type', registro.imagem_mime || 'image/jpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.status(200).send(registro.imagem_cartao);
  } catch (err) {
    return next(err);
  }
}

function corrigirManual(req, res, next) {
  try {
    const resultado = correcaoService.salvarCorrecaoManual(req.body);
    return res.status(201).json({
      sucesso: true,
      mensagem: 'Correção manual calculada e salva com sucesso.',
      dados: resultado,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        sucesso: false,
        mensagem: err.message,
      });
    }
    return next(err);
  }
}

function processarImagem(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Envie uma imagem do cartão-resposta (até 5 MB).',
      });
    }

    const gabaritoId = Number(req.body.gabarito_id);
    if (!gabaritoId) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Informe o gabarito_id para leitura do cartão-resposta.',
      });
    }

    const leitura = omrService.lerCartaoDeImagem(req.file.buffer, req.file.mimetype, gabaritoId);

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Imagem processada. Revise as respostas detectadas antes de salvar.',
      dados: {
        gabarito_id: gabaritoId,
        imagem_mime: req.file.mimetype,
        imagem_tamanho: req.file.size,
        imagem_preview_base64: req.file.buffer.toString('base64'),
        respostas_detectadas: leitura.respostas,
        alertas: leitura.alertas || [],
      },
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        sucesso: false,
        mensagem: err.message,
      });
    }
    return next(err);
  }
}

function confirmarImagem(req, res, next) {
  try {
    const resultado = correcaoService.salvarCorrecaoPorImagem(req.body, req.file);
    return res.status(201).json({
      sucesso: true,
      mensagem: 'Correção por imagem salva com BLOB no banco de dados.',
      dados: resultado,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        sucesso: false,
        mensagem: err.message,
      });
    }
    return next(err);
  }
}

module.exports = {
  listar,
  buscarPorId,
  obterImagem,
  corrigirManual,
  processarImagem,
  confirmarImagem,
};