const db = require('../config/db');

function obterUsuarioSessao(req) {
  return req.session?.usuario || null;
}

function isPerfilAluno(req) {
  return String(obterUsuarioSessao(req)?.tipo || '').toLowerCase() === 'aluno';
}

function buscarAlunoPorUsuarioId(usuarioId) {
  if (!usuarioId) return null;
  return db
    .prepare(
      `
      SELECT
        a.id,
        a.matricula,
        a.turma_id,
        u.nome AS aluno_nome,
        t.nome AS turma_nome,
        t.ano_letivo
      FROM alunos a
      INNER JOIN usuarios u ON u.id = a.usuario_id
      INNER JOIN turmas t ON t.id = a.turma_id
      WHERE a.usuario_id = ?
    `
    )
    .get(Number(usuarioId));
}

function desempenhoTurma(req, res, next) {
  try {
    const usuarioSessao = obterUsuarioSessao(req);
    const alunoLogado = isPerfilAluno(req) ? buscarAlunoPorUsuarioId(usuarioSessao?.id) : null;

    if (isPerfilAluno(req) && !alunoLogado) {
      return res.status(404).json({
        sucesso: false,
        mensagem: 'Cadastro de aluno não encontrado para este usuário.',
      });
    }

    const gabaritosDisponiveis = alunoLogado
      ? db
          .prepare(
            `
            SELECT
              g.id,
              g.titulo,
              g.turma_id,
              t.nome AS turma_nome,
              g.disciplina_id,
              d.nome AS disciplina_nome,
              g.nota_maxima,
              c.nota_final AS nota_aluno,
              c.corrigido_em
            FROM correcoes c
            INNER JOIN gabaritos g ON g.id = c.gabarito_id
            INNER JOIN turmas t ON t.id = g.turma_id
            INNER JOIN disciplinas d ON d.id = g.disciplina_id
            WHERE c.aluno_id = ? AND g.turma_id = ?
            ORDER BY c.corrigido_em DESC, g.id DESC
          `
          )
          .all(alunoLogado.id, alunoLogado.turma_id)
      : db
          .prepare(
            `
            SELECT
              g.id,
              g.titulo,
              g.turma_id,
              t.nome AS turma_nome,
              g.disciplina_id,
              d.nome AS disciplina_nome,
              g.nota_maxima
            FROM gabaritos g
            INNER JOIN turmas t ON t.id = g.turma_id
            INNER JOIN disciplinas d ON d.id = g.disciplina_id
            ORDER BY g.id DESC
          `
          )
          .all();

    const gabaritoId = Number(req.query.gabarito_id) || Number(gabaritosDisponiveis[0]?.id || 0);
    if (!gabaritoId) {
      return res.status(200).json({
        sucesso: true,
        dados: {
          gabarito: null,
          resumo: {
            total_avaliados: 0,
            media_nota: null,
            maior_nota: null,
            menor_nota: null,
          },
          resultados: [],
          gabaritos_disponiveis: gabaritosDisponiveis,
        },
      });
    }

    const gabarito = db
      .prepare(
        `
        SELECT
          g.id,
          g.titulo,
          g.total_questoes,
          g.nota_maxima,
          t.id AS turma_id,
          t.nome AS turma_nome,
          t.ano_letivo,
          d.nome AS disciplina_nome
        FROM gabaritos g
        INNER JOIN turmas t ON t.id = g.turma_id
        INNER JOIN disciplinas d ON d.id = g.disciplina_id
        WHERE g.id = ?
      `
      )
      .get(gabaritoId);

    if (!gabarito) {
      return res.status(404).json({ sucesso: false, mensagem: 'Gabarito não encontrado.' });
    }

    if (alunoLogado && Number(gabarito.turma_id) !== Number(alunoLogado.turma_id)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Você só pode consultar o desempenho das avaliações da sua própria turma.',
      });
    }

    if (alunoLogado && !gabaritosDisponiveis.some((g) => Number(g.id) === gabaritoId)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Você só pode consultar o desempenho das avaliações já corrigidas para o seu cadastro.',
      });
    }

    const resumo = db
      .prepare(
        `
        SELECT
          COUNT(*) AS total_avaliados,
          ROUND(AVG(nota_final), 2) AS media_nota,
          ROUND(MAX(nota_final), 2) AS maior_nota,
          ROUND(MIN(nota_final), 2) AS menor_nota
        FROM correcoes
        WHERE gabarito_id = ?
      `
      )
      .get(gabaritoId);

    const resultados = alunoLogado
      ? []
      : db
          .prepare(
            `
            SELECT
              c.id AS correcao_id,
              a.id AS aluno_id,
              a.matricula,
              u.nome AS aluno_nome,
              c.acertos,
              c.questoes_validas,
              c.nota_final,
              c.origem,
              c.corrigido_em
            FROM correcoes c
            INNER JOIN alunos a ON a.id = c.aluno_id
            INNER JOIN usuarios u ON u.id = a.usuario_id
            WHERE c.gabarito_id = ?
            ORDER BY u.nome ASC
          `
          )
          .all(gabaritoId);

    return res.status(200).json({
      sucesso: true,
      dados: {
        gabarito,
        resumo,
        resultados,
        gabaritos_disponiveis: gabaritosDisponiveis,
      },
    });
  } catch (err) {
    return next(err);
  }
}

function boletimAluno(req, res, next) {
  try {
    const usuarioSessao = obterUsuarioSessao(req);
    const alunoSessao = isPerfilAluno(req) ? buscarAlunoPorUsuarioId(usuarioSessao?.id) : null;

    if (isPerfilAluno(req) && !alunoSessao) {
      return res.status(404).json({
        sucesso: false,
        mensagem: 'Cadastro de aluno não encontrado para este usuário.',
      });
    }

    const alunoIdSolicitado = req.query.aluno_id ? Number(req.query.aluno_id) : null;

    if (isPerfilAluno(req) && alunoIdSolicitado && alunoIdSolicitado !== Number(alunoSessao.id)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Acesso negado: você só pode visualizar o seu próprio boletim.',
      });
    }

    const alunoId = isPerfilAluno(req) ? Number(alunoSessao.id) : alunoIdSolicitado;
    if (!alunoId) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'Parâmetro aluno_id é obrigatório.',
      });
    }

    const aluno = db
      .prepare(
        `
        SELECT
          a.id,
          a.matricula,
          a.turma_id,
          u.nome AS aluno_nome,
          t.nome AS turma_nome,
          t.ano_letivo
        FROM alunos a
        INNER JOIN usuarios u ON u.id = a.usuario_id
        INNER JOIN turmas t ON t.id = a.turma_id
        WHERE a.id = ?
      `
      )
      .get(alunoId);

    if (!aluno) {
      return res.status(404).json({ sucesso: false, mensagem: 'Aluno não encontrado.' });
    }

    const gabaritoFiltroId = req.query.gabarito_id ? Number(req.query.gabarito_id) : null;

    const todasProvasCorrigidas = db
      .prepare(
        `
        SELECT
          c.id AS correcao_id,
          g.id AS gabarito_id,
          g.titulo AS prova_titulo,
          g.nota_maxima,
          d.id AS disciplina_id,
          d.nome AS disciplina_nome,
          c.acertos,
          c.questoes_validas,
          c.nota_final,
          c.origem,
          c.corrigido_em
        FROM correcoes c
        INNER JOIN gabaritos g ON g.id = c.gabarito_id
        INNER JOIN disciplinas d ON d.id = g.disciplina_id
        WHERE c.aluno_id = ? AND g.turma_id = ?
        ORDER BY c.corrigido_em DESC, c.id DESC
      `
      )
      .all(aluno.id, aluno.turma_id);

    const provas = gabaritoFiltroId
      ? todasProvasCorrigidas.filter((p) => Number(p.gabarito_id) === gabaritoFiltroId)
      : todasProvasCorrigidas;

    const mediaNotas =
      todasProvasCorrigidas.length > 0
        ? Math.round(
            (todasProvasCorrigidas.reduce((acc, p) => acc + Number(p.nota_final || 0), 0) /
              todasProvasCorrigidas.length) *
              100
          ) / 100
        : null;

    return res.status(200).json({
      sucesso: true,
      dados: {
        aluno,
        provas,
        provas_realizadas: todasProvasCorrigidas,
        media_notas: mediaNotas,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  desempenhoTurma,
  boletimAluno,
};