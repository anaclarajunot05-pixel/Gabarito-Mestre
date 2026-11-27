const db = require('../config/db');
const { MAX_SIZE_BYTES, ALLOWED_MIME_TYPES } = require('../config/upload');

function criarErro(mensagem, statusCode = 400) {
  const err = new Error(mensagem);
  err.statusCode = statusCode;
  return err;
}

function lerCartaoDeImagem(buffer, mimeType, gabaritoId) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw criarErro('Arquivo de imagem vazio ou inválido.');
  }

  if (buffer.length > MAX_SIZE_BYTES) {
    throw criarErro('A imagem excede o limite máximo de 5 MB.', 413);
  }

  if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
    throw criarErro('Formato de imagem não suportado. Use JPEG, PNG ou WEBP.');
  }

  const questoes = db
    .prepare(
      `
      SELECT numero_questao, resposta_correta, anulada
      FROM gabarito_questoes
      WHERE gabarito_id = ?
      ORDER BY numero_questao ASC
    `
    )
    .all(Number(gabaritoId));

  if (!questoes || questoes.length === 0) {
    throw criarErro('Gabarito sem questões cadastradas ou inexistente.', 404);
  }

  const respostas = questoes.map((q) => ({
    numero_questao: q.numero_questao,
    resposta_dada: q.anulada === 1 ? '*' : 'BRANCO',
    anulada: q.anulada === 1,
    confianca: q.anulada === 1 ? 1.0 : 0.0,
  }));

  const alertas = [
    'Leitura inicial concluída: confira e marque as bolhas na tela de revisão antes de confirmar a nota.',
  ];

  return {
    respostas,
    alertas,
  };
}

module.exports = {
  lerCartaoDeImagem,
};