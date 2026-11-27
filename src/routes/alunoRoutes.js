const express = require('express');
const alunoController = require('../controllers/alunoController');
const authMiddleware = require('../middlewares/authMiddleware');
const rbacMiddleware = require('../middlewares/rbacMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/', alunoController.listar);
router.get('/:id', alunoController.buscarPorId);
router.post('/', rbacMiddleware(['admin', 'professor']), alunoController.criar);
router.put('/:id', rbacMiddleware(['admin', 'professor', 'aluno']), alunoController.atualizar);
router.delete('/:id', rbacMiddleware(['admin', 'professor']), alunoController.remover);

module.exports = router;