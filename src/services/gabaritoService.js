const db = require('../config/db');

function criarErro(mensagem, statusCode = 400) {
  const err = new Error(mensagem);
  err.statusCode = statusCode;
  return err;
}

function arredondar(valor, casas = 4) {
  const fator = Math.pow(10, casas);
  return Math.round(valor * fator) / fator;
}

function normalizarAlternativasValidas(alternativasValidas) {
  const lista = Array.isArray(alternativasValidas)
    ? alternativasValidas
    : String(alternativasValidas || 'A,B,C,D,E')
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

  if (lista.length < 2) {
    throw criarErro('Informe ao menos 2 alternativas válidas (ex.: A,B,C,D,E).');
  }

  return Array.from(new Set(lista));
}

function calcularPesosComRedistribuicao(questoesEntrada, notaMaxima, alternativasPermitidas) {
  if (!Array.isArray(questoesEntrada) || questoesEntrada.length === 0) {
    throw criarErro('A lista de questões do gabarito é obrigatória.');
  }

  const totalQuestoes = questoesEntrada.length;
  const pesoPadraoBase = notaMaxima / totalQuestoes;

  const itensPreparados = questoesEntrada.map((q, idx) => {
    const numeroQuestao = Number(q.numero_questao || idx + 1);
    const respostaBruta = String(q.resposta_correta || '').trim().toUpperCase();
    const isAnulada = Boolean(q.anulada) || respostaBruta === '*';

    if (!Number.isInteger(numeroQuestao) || numeroQuestao <= 0) {
      throw criarErro(`Número de questão inválido na posição ${idx + 1}.`);
    }

    if (!isAnulada && !alternativasPermitidas.includes(respostaBruta)) {
      throw criarErro(
        `Resposta inválida na questão ${numeroQuestao}: "${respostaBruta}". Use uma das alternativas (${alternativasPermitidas.join(', ')}) ou "*" para anulada.`
      );
    }

    const pesoBase =
      q.peso_base !== undefined && q.peso_base !== null && q.peso_base !== ''
        ? Number(q.peso_base)
        : pesoPadraoBase;

    if (!Number.isFinite(pesoBase) || pesoBase < 0) {
      throw criarErro(`Peso base inválido na questão ${numeroQuestao}.`);
    }

    return {
      numero_questao: numeroQuestao,
      resposta_correta: isAnulada ? '*' : respostaBruta,
      anulada: isAnulada ? 1 : 0,
      peso_base: arredondar(pesoBase),
      peso_efetivo: 0,
    };
  });

  const questoesAtivas = itensPreparados.filter((item) => item.anulada === 0);
  if (questoesAtivas.length === 0) {
    throw criarErro('Não é permitido anular todas as questões do gabarito.');
  }

  const somaPesosAtivosBase = questoesAtivas.reduce((acc, item) => acc + item.peso_base, 0);
  const somaPesosAnuladosBase = itensPreparados
    .filter((item) => item.anulada === 1)
    .reduce((acc, item) => acc + item.peso_base, 0);

  const totalDistribuir =
    somaPesosAtivosBase > 0
      ? somaPesosAtivosBase + somaPesosAnuladosBase
      : notaMaxima;

  for (const item of itensPreparados) {
    if (item.anulada === 1) {
      item.peso_efetivo = 0;
    } else if (somaPesosAtivosBase > 0) {
      const proporcao = item.peso_base / somaPesosAtivosBase;
      item.peso_efetivo = arredondar(totalDistribuir * proporcao);
    } else {
      item.peso_efetivo = arredondar(totalDistribuir / questoesAtivas.length);
    }
  }

  return {
    questoes: itensPreparados,
    questoes_validas: questoesAtivas.length,
    total_anuladas: totalQuestoes - questoesAtivas.length,
  };
}

function criarGabaritoComRedistribuicao(payload, professorId) {
  const titulo = String(payload.titulo || '').trim();
  const disciplinaId = Number(payload.disciplina_id);
  const turmaId = Number(payload.turma_id);
  const notaMaxima = payload.nota_maxima !== undefined ? Number(payload.nota_maxima) : 10.0;

  if (!titulo || !disciplinaId || !turmaId) {
    throw criarErro('Título, disciplina e turma são obrigatórios.');
  }

  if (!Number.isFinite(notaMaxima) || notaMaxima <= 0) {
    throw criarErro('Nota máxima deve ser maior que zero.');
  }

  const disciplina = db.prepare('SELECT id FROM disciplinas WHERE id = ?').get(disciplinaId);
  if (!disciplina) {
    throw criarErro('Disciplina não encontrada.', 404);
  }

  const turma = db.prepare('SELECT id FROM turmas WHERE id = ?').get(turmaId);
  if (!turma) {
    throw criarErro('Turma não encontrada.', 404);
  }

  const alternativasLista = normalizarAlternativasValidas(payload.alternativas_validas);
  const calculado = calcularPesosComRedistribuicao(payload.questoes, notaMaxima, alternativasLista);

  const transacao = db.transaction(() => {
    const infoGabarito = db
      .prepare(
        `
        INSERT INTO gabaritos
          (titulo, disciplina_id, turma_id, professor_id, total_questoes, nota_maxima, alternativas_validas)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        titulo,
        disciplinaId,
        turmaId,
        professorId,
        calculado.questoes.length,
        notaMaxima,
        alternativasLista.join(',')
      );

    const gabaritoId = infoGabarito.lastInsertRowid;

    const insertQuestao = db.prepare(
      `
      INSERT INTO gabarito_questoes
        (gabarito_id, numero_questao, resposta_correta, anulada, peso_base, peso_efetivo)
      VALUES (?, ?, ?, ?, ?, ?)
    `
    );

    for (const q of calculado.questoes) {
      insertQuestao.run(gabaritoId, q.numero_questao, q.resposta_correta, q.anulada, q.peso_base, q.peso_efetivo);
    }

    return gabaritoId;
  });

  const gabaritoId = transacao();

  return {
    id: gabaritoId,
    titulo,
    disciplina_id: disciplinaId,
    turma_id: turmaId,
    total_questoes: calculado.questoes.length,
    questoes_validas: calculado.questoes_validas,
    total_anuladas: calculado.total_anuladas,
    nota_maxima: notaMaxima,
    alternativas_validas: alternativasLista.join(','),
    questoes: calculado.questoes,
  };
}

function atualizarQuestoesERedistribuir(gabaritoId, payload) {
  const gabarito = db.prepare('SELECT * FROM gabaritos WHERE id = ?').get(gabaritoId);
  if (!gabarito) {
    throw criarErro('Gabarito não encontrado.', 404);
  }

  const alternativasLista = normalizarAlternativasValidas(
    payload.alternativas_validas || gabarito.alternativas_validas
  );
  const notaMaxima =
    payload.nota_maxima !== undefined ? Number(payload.nota_maxima) : Number(gabarito.nota_maxima);

  const calculado = calcularPesosComRedistribuicao(payload.questoes, notaMaxima, alternativasLista);

  const transacao = db.transaction(() => {
    db.prepare(
      `
      UPDATE gabaritos
      SET total_questoes = ?, nota_maxima = ?, alternativas_validas = ?
      WHERE id = ?
    `
    ).run(calculado.questoes.length, notaMaxima, alternativasLista.join(','), gabaritoId);

    db.prepare('DELETE FROM gabarito_questoes WHERE gabarito_id = ?').run(gabaritoId);

    const insertQuestao = db.prepare(
      `
      INSERT INTO gabarito_questoes
        (gabarito_id, numero_questao, resposta_correta, anulada, peso_base, peso_efetivo)
      VALUES (?, ?, ?, ?, ?, ?)
    `
    );

    for (const q of calculado.questoes) {
      insertQuestao.run(gabaritoId, q.numero_questao, q.resposta_correta, q.anulada, q.peso_base, q.peso_efetivo);
    }
  });

  transacao();

  return {
    id: gabaritoId,
    total_questoes: calculado.questoes.length,
    questoes_validas: calculado.questoes_validas,
    total_anuladas: calculado.total_anuladas,
    nota_maxima: notaMaxima,
    questoes: calculado.questoes,
  };
}

module.exports = {
  calcularPesosComRedistribuicao,
  criarGabaritoComRedistribuicao,
  atualizarQuestoesERedistribuir,
};