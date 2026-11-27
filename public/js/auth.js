import { apiRequest } from './api.js';

export async function obterSessao() {
  const dados = await apiRequest('/api/auth/sessao');
  return dados.usuario;
}

export async function realizarLogin(email, senha) {
  const dados = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, senha }),
  });
  return dados.usuario;
}

export async function realizarLogout() {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } finally {
    window.location.href = '/login.html';
  }
}