const express = require('express');
const turmaController = require('../controllers/turmaController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', turmaController.listar);
router.get('/:id', turmaController.buscarPorId);
router.post('/', rbacMiddleware(['admin', 'professor']), turmaController.criar);
router.put('/:id', rbacMiddleware(['admin', 'professor']), turmaController.atualizar);
router.delete('/:id', rbacMiddleware(['admin', 'professor']), turmaController.remover);

module.exports = router;