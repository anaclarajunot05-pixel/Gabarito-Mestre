const express = require('express');
const correcaoController = require('../controllers/correcaoController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');
const { uploadCartaoImagem } = require('../config/upload');

const router = express.Router();

router.use(authMiddleware);

router.get('/', correcaoController.listar);
router.get('/:id', correcaoController.buscarPorId);
router.get('/:id/imagem', correcaoController.obterImagem);

router.post('/manual', rbacMiddleware(['admin', 'professor']), correcaoController.corrigirManual);
router.post(
  '/imagem/processar',
  rbacMiddleware(['admin', 'professor']),
  uploadCartaoImagem.single('imagem'),
  correcaoController.processarImagem
);
router.post(
  '/imagem/confirmar',
  rbacMiddleware(['admin', 'professor']),
  uploadCartaoImagem.single('imagem'),
  correcaoController.confirmarImagem
);

module.exports = router;