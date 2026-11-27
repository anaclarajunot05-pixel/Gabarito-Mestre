function rbacMiddleware(perfisPermitidos = []) {
  return (req, res, next) => {
    const usuario = req.session && req.session.usuario;

    if (!usuario) {
      return res.status(401).json({
        sucesso: false,
        mensagem: 'Usuário não autenticado.',
      });
    }

    if (!Array.isArray(perfisPermitidos) || !perfisPermitidos.includes(usuario.tipo)) {
      return res.status(403).json({
        sucesso: false,
        mensagem: 'Você não tem permissão para executar esta ação.',
      });
    }

    return next();
  };
}

module.exports = rbacMiddleware;