const express = require('express');
const gabaritoController = require('../controllers/gabaritoController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', gabaritoController.listar);
router.get('/:id', gabaritoController.buscarPorId);
router.post('/', rbacMiddleware(['admin', 'professor']), gabaritoController.criar);
router.put('/:id', rbacMiddleware(['admin', 'professor']), gabaritoController.atualizarQuestoes);
router.put('/:id/questoes', rbacMiddleware(['admin', 'professor']), gabaritoController.atualizarQuestoes);
router.delete('/:id', rbacMiddleware(['admin', 'professor']), gabaritoController.remover);

module.exports = router;