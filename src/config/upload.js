const multer = require('multer');

const MAX_SIZE_BYTES = Number(process.env.MAX_CARTAO_IMAGE_BYTES) || 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    const err = new Error('Formato de imagem inválido. Use JPEG, PNG ou WEBP.');
    err.statusCode = 400;
    err.code = 'INVALID_FILE_TYPE';
    return cb(err, false);
  }
  return cb(null, true);
}

const uploadCartaoImagem = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_SIZE_BYTES,
    files: 1,
  },
});

module.exports = {
  uploadCartaoImagem,
  MAX_SIZE_BYTES,
  ALLOWED_MIME_TYPES,
};