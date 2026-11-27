function authMiddleware(req, res, next) {
  if (!req.session || !req.session.usuario) {
    return res.status(401).json({
      sucesso: false,
      mensagem: 'Acesso não autorizado. Faça login para continuar.',
    });
  }

  req.usuario = req.session.usuario;
  return next();
}

module.exports = authMiddleware;