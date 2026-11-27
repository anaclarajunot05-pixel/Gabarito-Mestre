const MAX_IMAGEM_BYTES = 5 * 1024 * 1024; // 5 MB

export async function apiRequest(url, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers,
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = { sucesso: false, mensagem: 'Resposta inválida do servidor.' };
  }

  if (response.status === 401) {
    if (!window.location.pathname.endsWith('/login.html')) {
      window.location.href = '/login.html';
    }
    throw new Error(payload.mensagem || 'Sessão expirada. Faça login novamente.');
  }

  if (!response.ok || !payload.sucesso) {
    const erro = new Error(payload.mensagem || 'Erro na requisição.');
    erro.status = response.status;
    throw erro;
  }

  return payload.dados;
}