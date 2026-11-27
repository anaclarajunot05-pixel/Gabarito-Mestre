const express = require('express');
const relatorioController = require('../controllers/relatorioController');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authMiddleware);

router.get('/desempenho-turma', relatorioController.desempenhoTurma);
router.get('/boletim-aluno', relatorioController.boletimAluno);

module.exports = router;