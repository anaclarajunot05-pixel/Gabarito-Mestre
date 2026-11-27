const multer = require('multer');
const { MAX_SIZE_BYTES } = require('../config/upload');

function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = (MAX_SIZE_BYTES / (1024 * 1024)).toFixed(0);
      return res.status(413).json({
        sucesso: false,
        mensagem: `A imagem do cartão-resposta excede o limite máximo de ${maxMb} MB.`,
      });
    }

    return res.status(400).json({
      sucesso: false,
      mensagem: `Erro no envio do arquivo: ${err.message}`,
    });
  }

  if (err.statusCode) {
    return res.status(err.statusCode).json({
      sucesso: false,
      mensagem: err.message,
    });
  }

  if (err.code && String(err.code).includes('SQLITE_CONSTRAINT')) {
    return res.status(409).json({
      sucesso: false,
      mensagem: 'Conflito de integridade ou registro duplicado no banco de dados.',
    });
  }

  console.error('[Erro não tratado]:', err);

  return res.status(500).json({
    sucesso: false,
    mensagem: 'Erro interno no servidor.',
  });
}

module.exports = errorMiddleware;