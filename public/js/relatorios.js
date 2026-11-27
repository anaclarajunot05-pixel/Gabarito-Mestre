import { apiRequest } from './api.js';

export async function carregarDesempenhoTurma(gabaritoId) {
  const query = gabaritoId ? `?gabarito_id=${encodeURIComponent(gabaritoId)}` : '';
  return apiRequest(`/api/relatorios/desempenho-turma${query}`);
}

export async function carregarBoletimAluno(alunoId, gabaritoId = '') {
  const params = new URLSearchParams();
  if (alunoId) params.set('aluno_id', String(alunoId));
  if (gabaritoId) params.set('gabarito_id', String(gabaritoId));
  const sufixo = params.toString() ? `?${params.toString()}` : '';
  return apiRequest(`/api/relatorios/boletim-aluno${sufixo}`);
}