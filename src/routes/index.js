const express = require('express');

const authRoutes = require('./authRoutes');
const turmaRoutes = require('./turmaRoutes');
const disciplinaRoutes = require('./disciplinaRoutes');
const alunoRoutes = require('./alunoRoutes');
const gabaritoRoutes = require('./gabaritoRoutes');
const correcaoRoutes = require('./correcaoRoutes');
const relatorioRoutes = require('./relatorioRoutes');

const router = express.Router();

router.get('/health', (req, res) => {
  return res.status(200).json({
    sucesso: true,
    mensagem: 'API Gabarito-Mestre operacional.',
  });
});

router.use('/auth', authRoutes);
router.use('/turmas', turmaRoutes);
router.use('/disciplinas', disciplinaRoutes);
router.use('/alunos', alunoRoutes);
router.use('/gabaritos', gabaritoRoutes);
router.use('/correcoes', correcaoRoutes);
router.use('/relatorios', relatorioRoutes);

module.exports = router;