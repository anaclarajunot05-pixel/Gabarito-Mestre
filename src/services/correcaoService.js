const db = require('../config/db');
const { MAX_SIZE_BYTES, ALLOWED_MIME_TYPES } = require('../config/upload');

function criarErro(mensagem, statusCode = 400) {
  const err = new Error(mensagem);
  err.statusCode = statusCode;
  return err;
}

function arredondarNota(valor) {
  return Math.round(valor * 100) / 100;
}

function obterAlternativasValidas(gabarito) {
  const lista = String(gabarito?.alternativas_validas || 'A,B,C,D,E')
    .split(',')
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
  return lista.length > 0 ? lista : ['A', 'B', 'C', 'D', 'E'];
}

function normalizarItemResposta(item) {
  if (typeof item === 'string') {
    const upper = item.trim().toUpperCase();
    return {
      emBranco: upper === 'BRANCO' || upper === '',
      respostaMarcada: upper === 'BRANCO' ? '' : upper,
    };
  }

  const emBranco = Boolean(item?.em_branco) || String(item?.resposta_dada || '').trim().toUpperCase() === 'BRANCO';
  const bruta = emBranco
    ? ''
    : String(item?.resposta_marcada ?? item?.resposta_dada ?? '')
        .trim()
        .toUpperCase();

  return {
    emBranco,
    respostaMarcada: bruta,
  };
}

function avaliarRespostasContraGabarito(gabarito, questoesGabarito, respostasEntrada, opcoes = {}) {
  const estritoManual = Boolean(opcoes.estritoManual);

  if (!Array.isArray(respostasEntrada) || respostasEntrada.length === 0) {
    throw criarErro('Informe as respostas das questões para realizar a correção.');
  }

  if (estritoManual && Array.isArray(questoesGabarito) && respostasEntrada.length !== questoesGabarito.length) {
    throw criarErro(
      `É necessário informar todas as ${questoesGabarito.length} questões do gabarito antes de salvar.`
    );
  }

  const alternativasValidas = obterAlternativasValidas(gabarito);
  const mapaRespostas = new Map();

  for (const r of respostasEntrada) {
    const num = Number(r.numero_questao);
    if (!Number.isInteger(num) || num <= 0) {
      throw criarErro('Número de questão inválido na lista de respostas.');
    }
    mapaRespostas.set(num, normalizarItemResposta(r));
  }

  let acertos = 0;
  let somaPontuacao = 0;
  let questoesValidas = 0;
  const detalhes = [];

  for (const qg of questoesGabarito) {
    const num = Number(qg.numero_questao);
    const isAnulada = Number(qg.anulada) === 1 || String(qg.resposta_correta || '').trim() === '*';
    const entrada = mapaRespostas.get(num);

    if (!entrada) {
      if (estritoManual) {
        throw criarErro(`Questão ${num}: preencha uma letra ou marque "Em branco".`);
      }
      if (!isAnulada) {
        questoesValidas += 1;
      }
      detalhes.push({
        numero_questao: num,
        resposta_dada: isAnulada ? '*' : 'BRANCO',
        anulada: isAnulada ? 1 : 0,
        correta: 0,
        pontuacao_obtida: 0,
      });
      continue;
    }

    if (estritoManual && !entrada.emBranco && !entrada.respostaMarcada) {
      throw criarErro(
        `Questão ${num}: informe uma letra (${alternativasValidas.join(', ')}) ou marque "Em branco".`
      );
    }

    if (!entrada.emBranco && entrada.respostaMarcada && entrada.respostaMarcada !== 'DUPLA') {
      if (!alternativasValidas.includes(entrada.respostaMarcada)) {
        throw criarErro(
          `Questão ${num}: alternativa "${entrada.respostaMarcada}" inválida. Use ${alternativasValidas.join(', ')} ou marque "Em branco".`
        );
      }
    }

    if (isAnulada) {
      const respostaRegistrada = entrada.emBranco
        ? 'BRANCO'
        : entrada.respostaMarcada || '*';

      detalhes.push({
        numero_questao: num,
        resposta_dada: respostaRegistrada,
        anulada: 1,
        correta: 0,
        pontuacao_obtida: 0,
      });
      continue;
    }

    questoesValidas += 1;

    const respostaValidaMarcada = entrada.emBranco
      ? 'BRANCO'
      : entrada.respostaMarcada === 'DUPLA'
        ? 'DUPLA'
        : alternativasValidas.includes(entrada.respostaMarcada)
          ? entrada.respostaMarcada
          : 'BRANCO';

    const acertou =
      respostaValidaMarcada !== 'BRANCO' &&
      respostaValidaMarcada !== 'DUPLA' &&
      respostaValidaMarcada === String(qg.resposta_correta || '').trim().toUpperCase();

    const pontuacaoObtida = acertou ? Number(qg.peso_efetivo) : 0;

    if (acertou) {
      acertos += 1;
      somaPontuacao += pontuacaoObtida;
    }

    detalhes.push({
      numero_questao: num,
      resposta_dada: respostaValidaMarcada,
      anulada: 0,
      correta: acertou ? 1 : 0,
      pontuacao_obtida: arredondarNota(pontuacaoObtida),
    });
  }

  const notaFinal = Math.min(Number(gabarito.nota_maxima), arredondarNota(somaPontuacao));

  return {
    nota_final: notaFinal,
    acertos,
    questoes_validas: questoesValidas,
    detalhes,
  };
}

function resolverAlunoId(payload) {
  if (payload?.aluno_id) {
    const id = Number(payload.aluno_id);
    if (Number.isInteger(id) && id > 0) return id;
  }

  const matricula = String(payload?.matricula || '').trim();
  if (matricula) {
    const alunoPorMatricula = db
      .prepare('SELECT id FROM alunos WHERE matricula = ?')
      .get(matricula);
    if (alunoPorMatricula) return alunoPorMatricula.id;
  }

  return null;
}

function validarGabaritoEAluno(gabaritoId, alunoId) {
  const gId = Number(gabaritoId);
  const aId = Number(alunoId);

  if (!gId || !aId) {
    throw criarErro('gabarito_id e aluno_id (ou matrícula) são obrigatórios.');
  }

  const gabarito = db.prepare('SELECT * FROM gabaritos WHERE id = ?').get(gId);
  if (!gabarito) {
    throw criarErro('Gabarito não encontrado.', 404);
  }

  const aluno = db.prepare('SELECT id, turma_id, matricula FROM alunos WHERE id = ?').get(aId);
  if (!aluno) {
    throw criarErro('Aluno não encontrado.', 404);
  }

  if (aluno.turma_id !== gabarito.turma_id) {
    throw criarErro('O aluno não pertence à turma vinculada a este gabarito.');
  }

  const questoesGabarito = db
    .prepare(
      `
      SELECT numero_questao, resposta_correta, anulada, peso_base, peso_efetivo
      FROM gabarito_questoes
      WHERE gabarito_id = ?
      ORDER BY numero_questao ASC
    `
    )
    .all(gId);

  return { gabarito, aluno, questoesGabarito };
}

function persistirCorrecao({
  gabarito,
  questoesGabarito,
  alunoId,
  respostasEntrada,
  origem,
  imagemArquivo,
  estritoManual = false,
}) {
  const resultado = avaliarRespostasContraGabarito(
    gabarito,
    questoesGabarito,
    respostasEntrada,
    { estritoManual }
  );

  let imagemBuffer = null;
  let imagemMime = null;
  let imagemTamanho = null;

  if (origem === 'IMAGEM') {
    if (!imagemArquivo || !Buffer.isBuffer(imagemArquivo.buffer) || imagemArquivo.size <= 0) {
      throw criarErro('A imagem do cartão-resposta é obrigatória para correção por imagem.');
    }
    if (imagemArquivo.size > MAX_SIZE_BYTES) {
      throw criarErro('A imagem excede o limite máximo de 5 MB.', 413);
    }
    if (!ALLOWED_MIME_TYPES.includes(imagemArquivo.mimetype)) {
      throw criarErro('Formato de imagem inválido. Use JPEG, PNG ou WEBP.');
    }

    imagemBuffer = imagemArquivo.buffer;
    imagemMime = imagemArquivo.mimetype;
    imagemTamanho = imagemArquivo.size;
  }

  const transacao = db.transaction(() => {
    const existente = db
      .prepare('SELECT id FROM correcoes WHERE gabarito_id = ? AND aluno_id = ?')
      .get(gabarito.id, alunoId);

    let correcaoId;

    if (existente) {
      correcaoId = existente.id;
      db.prepare(
        `
        UPDATE correcoes
        SET
          nota_final = ?,
          acertos = ?,
          questoes_validas = ?,
          origem = ?,
          imagem_cartao = ?,
          imagem_mime = ?,
          imagem_tamanho = ?,
          corrigido_em = datetime('now', 'localtime')
        WHERE id = ?
      `
      ).run(
        resultado.nota_final,
        resultado.acertos,
        resultado.questoes_validas,
        origem,
        imagemBuffer,
        imagemMime,
        imagemTamanho,
        correcaoId
      );

      db.prepare('DELETE FROM correcao_respostas WHERE correcao_id = ?').run(correcaoId);
    } else {
      const info = db
        .prepare(
          `
          INSERT INTO correcoes
            (gabarito_id, aluno_id, nota_final, acertos, questoes_validas, origem, imagem_cartao, imagem_mime, imagem_tamanho)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          gabarito.id,
          alunoId,
          resultado.nota_final,
          resultado.acertos,
          resultado.questoes_validas,
          origem,
          imagemBuffer,
          imagemMime,
          imagemTamanho
        );
      correcaoId = info.lastInsertRowid;
    }

    const insertResposta = db.prepare(
      `
      INSERT INTO correcao_respostas
        (correcao_id, numero_questao, resposta_dada, anulada, correta, pontuacao_obtida)
      VALUES (?, ?, ?, ?, ?, ?)
    `
    );

    for (const item of resultado.detalhes) {
      insertResposta.run(
        correcaoId,
        item.numero_questao,
        item.resposta_dada,
        item.anulada,
        item.correta,
        item.pontuacao_obtida
      );
    }

    return correcaoId;
  });

  const correcaoId = transacao();

  return {
    id: correcaoId,
    gabarito_id: gabarito.id,
    aluno_id: alunoId,
    origem,
    nota_final: resultado.nota_final,
    acertos: resultado.acertos,
    questoes_validas: resultado.questoes_validas,
    imagem_tamanho: imagemTamanho,
    respostas: resultado.detalhes,
  };
}

function salvarCorrecaoManual(payload) {
  const alunoIdResolvido = resolverAlunoId(payload);
  const { gabarito, aluno, questoesGabarito } = validarGabaritoEAluno(
    payload.gabarito_id,
    alunoIdResolvido
  );

  const salvo = persistirCorrecao({
    gabarito,
    questoesGabarito,
    alunoId: aluno.id,
    respostasEntrada: payload.respostas,
    origem: 'MANUAL',
    imagemArquivo: null,
    estritoManual: true,
  });

  return {
    ...salvo,
    matricula: aluno.matricula,
  };
}

function salvarCorrecaoPorImagem(body, file) {
  const alunoIdResolvido = resolverAlunoId(body);
  const { gabarito, aluno, questoesGabarito } = validarGabaritoEAluno(
    body.gabarito_id,
    alunoIdResolvido
  );

  let respostasRevisadas = body.respostas;
  if (typeof respostasRevisadas === 'string') {
    try {
      respostasRevisadas = JSON.parse(respostasRevisadas);
    } catch {
      throw criarErro('Formato inválido no campo respostas.');
    }
  }

  const salvo = persistirCorrecao({
    gabarito,
    questoesGabarito,
    alunoId: aluno.id,
    respostasEntrada: respostasRevisadas,
    origem: 'IMAGEM',
    imagemArquivo: file,
    estritoManual: false,
  });

  return {
    ...salvo,
    matricula: aluno.matricula,
  };
}

module.exports = {
  avaliarRespostasContraGabarito,
  salvarCorrecaoManual,
  salvarCorrecaoPorImagem,
};