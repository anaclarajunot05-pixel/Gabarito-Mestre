const bcrypt = require('bcryptjs');
const db = require('../config/db');

function login(req, res, next) {
  try {
    const { email, senha } = req.body;

    if (!email || !senha) {
      return res.status(400).json({
        sucesso: false,
        mensagem: 'E-mail e senha são obrigatórios.',
      });
    }

    const usuario = db
      .prepare('SELECT id, nome, email, senha_hash, tipo, ativo FROM usuarios WHERE LOWER(email) = LOWER(?)')
      .get(String(email).trim());

    if (!usuario || usuario.ativo !== 1) {
      return res.status(401).json({
        sucesso: false,
        mensagem: 'Credenciais inválidas ou usuário inativo.',
      });
    }

    const senhaValida = bcrypt.compareSync(String(senha), usuario.senha_hash);
    if (!senhaValida) {
      return res.status(401).json({
        sucesso: false,
        mensagem: 'Credenciais inválidas.',
      });
    }

    req.session.usuario = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      tipo: usuario.tipo,
    };

    return res.status(200).json({
      sucesso: true,
      mensagem: 'Login realizado com sucesso.',
      dados: {
        usuario: req.session.usuario,
      },
    });
  } catch (err) {
    return next(err);
  }
}

function logout(req, res, next) {
  try {
    req.session.destroy((err) => {
      if (err) {
        return next(err);
      }
      const cookieName = process.env.SESSION_COOKIE_NAME || 'gabarito_mestre.sid';
      res.clearCookie(cookieName);
      return res.status(200).json({
        sucesso: true,
        mensagem: 'Sessão encerrada com sucesso.',
      });
    });
  } catch (err) {
    return next(err);
  }
}

function sessaoAtual(req, res) {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({
      sucesso: false,
      mensagem: 'Usuário não autenticado.',
    });
  }

  return res.status(200).json({
    sucesso: true,
    dados: {
      usuario: req.session.usuario,
    },
  });
}

module.exports = {
  login,
  logout,
  sessaoAtual,
};