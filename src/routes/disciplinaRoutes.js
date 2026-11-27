const express = require('express');
const disciplinaController = require('../controllers/disciplinaController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', disciplinaController.listar);
router.get('/:id', disciplinaController.buscarPorId);
router.post('/', rbacMiddleware(['admin', 'professor']), disciplinaController.criar);
router.put('/:id', rbacMiddleware(['admin', 'professor']), disciplinaController.atualizar);
router.delete('/:id', rbacMiddleware(['admin', 'professor']), disciplinaController.remover);

module.exports = router;