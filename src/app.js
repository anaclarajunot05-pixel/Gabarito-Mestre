const path = require('path');
const express = require('express');
const session = require('express-session');

const apiRoutes = require('./routes');
const errorMiddleware = require('./middlewares/errorMiddleware');

const app = express();

const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET || 'chave_desenvolvimento_insegura';
const cookieName = process.env.SESSION_COOKIE_NAME || 'gabarito_mestre.sid';
const maxAgeMs = Number(process.env.SESSION_MAX_AGE_MS) || 8 * 60 * 60 * 1000; // 8h

// Parsers de corpo da requisição
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Sessão HTTP para autenticação unificada (admin, professor, aluno)
app.use(
  session({
    name: cookieName,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProduction,
      maxAge: maxAgeMs,
    },
  })
);

// Front-end estático (HTML + JS puro + CSS + páginas de relatório)
app.use(express.static(path.resolve(process.cwd(), 'public')));

// Rotas da API REST JSON
app.use('/api', apiRoutes);

// Rota não encontrada (404) para API ou páginas
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({
      sucesso: false,
      mensagem: 'Endpoint não encontrado.',
    });
  }
  return res.status(404).sendFile(path.resolve(process.cwd(), 'public/login.html'));
});

// Middleware centralizado de tratamento de erros
app.use(errorMiddleware);

module.exports = app;