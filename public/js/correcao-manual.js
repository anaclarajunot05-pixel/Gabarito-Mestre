import { apiRequest } from './api.js';

export function montarGradeManual(containerId, questoesGabarito) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '';

  for (const q of questoesGabarito) {
    const isAnulada = q.anulada === 1 || q.resposta_correta === '*';
    const linha = document.createElement('div');
    linha.className = 'questao-item';

    if (isAnulada) {
      linha.innerHTML = `
        <span><strong>Q${q.numero_questao}</strong></span>
        <span>Anulada (*)</span>
        <input type="hidden" class="manual-resp" data-q="${q.numero_questao}" value="*" />
      `;
    } else {
      linha.innerHTML = `
        <span><strong>Q${q.numero_questao}</strong></span>
        <select class="manual-resp" data-q="${q.numero_questao}">
          <option value="BRANCO">Em branco</option>
          <option value="A">A</option>
          <option value="B">B</option>
          <option value="C">C</option>
          <option value="D">D</option>
          <option value="E">E</option>
        </select>
      `;
    }

    container.appendChild(linha);
  }
}

export async function enviarCorrecaoManual({ gabaritoId, alunoId, containerId }) {
  const respostas = Array.from(document.querySelectorAll(`#${containerId} .manual-resp`)).map((el) => ({
    numero_questao: Number(el.dataset.q),
    resposta_dada: el.value,
  }));

  return apiRequest('/api/correcoes/manual', {
    method: 'POST',
    body: JSON.stringify({
      gabarito_id: Number(gabaritoId),
      aluno_id: Number(alunoId),
      respostas,
    }),
  });
}