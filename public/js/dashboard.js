import { apiRequest } from './api.js';
import { obterSessao, realizarLogout } from './auth.js';
import { abrirModal, fecharTodosModais, registrarEventosModais } from './modal.js';

const state = {
  usuario: null,
  secaoAtual: 'turmas',
  itensAtuais: [],
  alunoSelecionado: null,
  turmasDisponiveis: [],
  gabaritosDisponiveis: [],
  disciplinasDisponiveis: [],
  gabaritoAtualDetalhes: null,
};

const MAPA_SECAO = {
  turmas: { titulo: 'Turmas', endpoint: '/api/turmas', modal: 'modalTurma' },
  disciplinas: { titulo: 'Disciplinas', endpoint: '/api/disciplinas', modal: 'modalDisciplina' },
  alunos: { titulo: 'Alunos', endpoint: '/api/alunos', modal: 'modalAluno' },
  gabaritos: { titulo: 'Gabaritos', endpoint: '/api/gabaritos', modal: 'modalGabarito' },
};

function normalizarLista(resposta) {
  if (Array.isArray(resposta)) return resposta;
  if (Array.isArray(resposta?.dados)) return resposta.dados;
  return [];
}

function normalizarObjeto(resposta) {
  if (resposta && typeof resposta === 'object' && resposta.dados && typeof resposta.dados === 'object') {
    return resposta.dados;
  }
  return resposta;
}

function tipoUsuario() {
  return String(state.usuario?.tipo || '').toLowerCase();
}

function podeGerenciar() {
  const tipo = tipoUsuario();
  return tipo === 'admin' || tipo === 'professor';
}

function isAluno() {
  return tipoUsuario() === 'aluno';
}

function exibirToast(mensagem, isErro = false) {
  const toastEl = document.getElementById('toast');
  if (!toastEl) return;
  toastEl.textContent = mensagem;
  toastEl.className = isErro ? 'toast erro' : 'toast';
  toastEl.style.display = 'block';
  setTimeout(() => {
    toastEl.style.display = 'none';
  }, 4500);
}

function renderizarCamposQuestoes(questoesExistentes = null) {
  const qtdInput = document.getElementById('gabQtd');
  const container = document.getElementById('listaQuestoesGabarito');
  if (!qtdInput || !container) return;

  const qtd = Math.max(1, Math.min(100, Number(qtdInput.value) || 5));
  container.innerHTML = '';

  const mapaExistentes = new Map();
  if (Array.isArray(questoesExistentes)) {
    for (const q of questoesExistentes) {
      mapaExistentes.set(Number(q.numero_questao), q);
    }
  }

  for (let i = 1; i <= qtd; i += 1) {
    const existente = mapaExistentes.get(i);
    const isAnulada = existente ? Boolean(existente.anulada) || existente.resposta_correta === '*' : false;
    const respostaSelecionada = existente && !isAnulada ? existente.resposta_correta : 'A';

    const div = document.createElement('div');
    div.className = 'questao-item';
    div.innerHTML = `
      <span><strong>Q${i}</strong></span>
      <select class="q-resposta" data-q="${i}" ${isAnulada ? 'disabled' : ''}>
        <option value="A" ${respostaSelecionada === 'A' ? 'selected' : ''}>A</option>
        <option value="B" ${respostaSelecionada === 'B' ? 'selected' : ''}>B</option>
        <option value="C" ${respostaSelecionada === 'C' ? 'selected' : ''}>C</option>
        <option value="D" ${respostaSelecionada === 'D' ? 'selected' : ''}>D</option>
        <option value="E" ${respostaSelecionada === 'E' ? 'selected' : ''}>E</option>
      </select>
      <label title="Anular questão e redistribuir peso">
        <input type="checkbox" class="q-anulada" data-q="${i}" ${isAnulada ? 'checked' : ''} /> *
      </label>
    `;

    const selectResp = div.querySelector('.q-resposta');
    const checkAnulada = div.querySelector('.q-anulada');
    checkAnulada.addEventListener('change', () => {
      selectResp.disabled = checkAnulada.checked;
    });

    container.appendChild(div);
  }
}

async function popularSelectsAuxiliares() {
  const [respTurmas, respDisciplinas] = await Promise.all([
    apiRequest('/api/turmas'),
    apiRequest('/api/disciplinas'),
  ]);

  const turmas = normalizarLista(respTurmas);
  const disciplinas = normalizarLista(respDisciplinas);
  state.turmasDisponiveis = turmas;
  state.disciplinasDisponiveis = disciplinas;

  const opcoesTurmas = turmas
    .map((t) => `<option value="${t.id}">${t.nome} (${t.ano_letivo})</option>`)
    .join('');
  const opcoesDisciplinas = disciplinas
    .map((d) => `<option value="${d.id}">${d.nome} (${d.codigo})</option>`)
    .join('');

  const alunoTurma = document.getElementById('alunoTurma');
  const gabTurma = document.getElementById('gabTurma');
  const gabDisciplina = document.getElementById('gabDisciplina');

  if (alunoTurma) alunoTurma.innerHTML = opcoesTurmas;
  if (gabTurma) gabTurma.innerHTML = opcoesTurmas;
  if (gabDisciplina) gabDisciplina.innerHTML = opcoesDisciplinas;
}

/* ==========================================================================
   FILTROS DE ALUNOS POR TURMA E DISCIPLINA
   ========================================================================== */

async function prepararFiltrosAlunos() {
  const barra = document.getElementById('filtrosAlunosBar');
  const selectTurma = document.getElementById('filtroAlunoTurma');
  const selectDisc = document.getElementById('filtroAlunoDisciplina');
  if (!barra || !selectTurma || !selectDisc) return;

  if (!podeGerenciar()) {
    barra.style.display = 'none';
    return;
  }

  barra.style.display = 'flex';

  try {
    const [respTurmas, respDisc, respGab] = await Promise.all([
      apiRequest('/api/turmas'),
      apiRequest('/api/disciplinas'),
      apiRequest('/api/gabaritos'),
    ]);

    state.turmasDisponiveis = normalizarLista(respTurmas);
    state.disciplinasDisponiveis = normalizarLista(respDisc);
    state.gabaritosDisponiveis = normalizarLista(respGab);

    const turmaAtual = selectTurma.value;
    const discAtual = selectDisc.value;

    selectTurma.innerHTML = [
      '<option value="">Todas as turmas</option>',
      ...state.turmasDisponiveis.map(
        (t) => `<option value="${t.id}">${t.nome} (${t.ano_letivo})</option>`
      ),
    ].join('');

    selectDisc.innerHTML = [
      '<option value="">Todas as disciplinas</option>',
      ...state.disciplinasDisponiveis.map(
        (d) => `<option value="${d.id}">${d.nome} (${d.codigo})</option>`
      ),
    ].join('');

    selectTurma.value = turmaAtual;
    selectDisc.value = discAtual;
  } catch (err) {
    exibirToast(err.message, true);
  }
}

function aplicarFiltrosAlunos() {
  if (!podeGerenciar()) {
    renderizarTabela('alunos', state.itensAtuais);
    return;
  }

  const turmaId = Number(document.getElementById('filtroAlunoTurma')?.value || 0);
  const disciplinaId = Number(document.getElementById('filtroAlunoDisciplina')?.value || 0);

  let filtrados = [...state.itensAtuais];

  if (turmaId) {
    filtrados = filtrados.filter((a) => Number(a.turma_id) === turmaId);
  }

  if (disciplinaId) {
    const turmasComDisciplina = new Set(
      state.gabaritosDisponiveis
        .filter((g) => Number(g.disciplina_id) === disciplinaId)
        .map((g) => Number(g.turma_id))
    );
    filtrados = filtrados.filter((a) => turmasComDisciplina.has(Number(a.turma_id)));
  }

  renderizarTabela('alunos', filtrados);
}

function renderizarCelulaNome(secao, id, texto) {
  if (podeGerenciar() || (isAluno() && secao === 'alunos')) {
    return `<button type="button" class="link-editar" data-editar-secao="${secao}" data-editar-id="${id}">${texto}</button>`;
  }
  return texto;
}

function renderizarTabela(secao, itens) {
  const cabecalho = document.getElementById('tabelaCabecalho');
  const corpo = document.getElementById('tabelaCorpo');

  if (!Array.isArray(itens) || itens.length === 0) {
    cabecalho.innerHTML = '';
    corpo.innerHTML = '<tr><td>Nenhum registro encontrado.</td></tr>';
    return;
  }

  if (secao === 'turmas') {
    cabecalho.innerHTML = '<tr><th>ID</th><th>Nome</th><th>Ano</th><th>Turno</th></tr>';
    corpo.innerHTML = itens
      .map(
        (t) =>
          `<tr><td>${t.id}</td><td>${renderizarCelulaNome('turmas', t.id, t.nome)}</td><td>${t.ano_letivo}</td><td>${t.turno || '-'}</td></tr>`
      )
      .join('');
  } else if (secao === 'disciplinas') {
    cabecalho.innerHTML = '<tr><th>ID</th><th>Código</th><th>Nome</th><th>Carga (h)</th></tr>';
    corpo.innerHTML = itens
      .map(
        (d) =>
          `<tr><td>${d.id}</td><td>${d.codigo}</td><td>${renderizarCelulaNome('disciplinas', d.id, d.nome)}</td><td>${d.carga_horaria || '-'}</td></tr>`
      )
      .join('');
  } else if (secao === 'alunos') {
    cabecalho.innerHTML = '<tr><th>Matrícula</th><th>Nome</th><th>E-mail</th><th>Turma</th></tr>';
    corpo.innerHTML = itens
      .map(
        (a) =>
          `<tr><td>${a.matricula}</td><td>${renderizarCelulaNome('alunos', a.id, a.nome)}</td><td>${a.email}</td><td>${a.turma_nome}</td></tr>`
      )
      .join('');
  } else if (secao === 'gabaritos') {
    cabecalho.innerHTML =
      '<tr><th>ID</th><th>Título</th><th>Turma</th><th>Disciplina</th><th>Questões</th><th>Anuladas</th><th>Nota Máx.</th></tr>';
    corpo.innerHTML = itens
      .map(
        (g) =>
          `<tr><td>${g.id}</td><td>${renderizarCelulaNome('gabaritos', g.id, g.titulo)}</td><td>${g.turma_nome}</td><td>${g.disciplina_nome}</td><td>${g.total_questoes}</td><td>${g.total_anuladas}</td><td>${g.nota_maxima}</td></tr>`
      )
      .join('');
  }

  corpo.querySelectorAll('.link-editar').forEach((btn) => {
    btn.addEventListener('click', () => {
      abrirEdicao(btn.dataset.editarSecao, Number(btn.dataset.editarId));
    });
  });
}

async function carregarSecao(secao) {
  const secaoEfetiva = isAluno() ? 'alunos' : secao;
  state.secaoAtual = secaoEfetiva;

  const config = MAPA_SECAO[secaoEfetiva];
  document.getElementById('tituloSecao').textContent = isAluno() ? 'Meu Cadastro' : config.titulo;

  document.querySelectorAll('.menu-btn').forEach((btn) => {
    btn.classList.toggle('ativo', btn.dataset.secao === secaoEfetiva);
  });

  const barraFiltrosAlunos = document.getElementById('filtrosAlunosBar');
  if (barraFiltrosAlunos) {
    barraFiltrosAlunos.style.display = secaoEfetiva === 'alunos' && podeGerenciar() ? 'flex' : 'none';
  }

  try {
    const resposta = await apiRequest(config.endpoint);
    let dados = normalizarLista(resposta);

    if (isAluno()) {
      dados = dados.filter((a) => Number(a.usuario_id) === Number(state.usuario?.id));
    }

    state.itensAtuais = dados;

    if (secaoEfetiva === 'alunos') {
      if (podeGerenciar()) {
        await prepararFiltrosAlunos();
        aplicarFiltrosAlunos();
      } else {
        renderizarTabela('alunos', dados);
      }
    } else {
      renderizarTabela(secaoEfetiva, dados);
    }
  } catch (err) {
    exibirToast(err.message, true);
  }
}

function prepararNovoCadastro(modalId) {
  if (!podeGerenciar()) return;

  abrirModal(modalId, async () => {
    if (modalId === 'modalTurma') {
      document.getElementById('formTurma')?.reset();
      document.getElementById('turmaId').value = '';
      document.getElementById('tituloModalTurma').textContent = 'Cadastro de Turma';
      document.getElementById('btnExcluirTurma').style.display = 'none';
    } else if (modalId === 'modalDisciplina') {
      document.getElementById('formDisciplina')?.reset();
      document.getElementById('discId').value = '';
      document.getElementById('tituloModalDisciplina').textContent = 'Cadastro de Disciplina';
      document.getElementById('btnExcluirDisciplina').style.display = 'none';
    } else if (modalId === 'modalAluno') {
      state.alunoSelecionado = null;
      document.getElementById('formAluno')?.reset();
      document.getElementById('alunoId').value = '';
      document.getElementById('tituloModalAluno').textContent = 'Cadastro de Aluno';
      document.getElementById('alunoNome').disabled = false;
      document.getElementById('alunoMatricula').disabled = false;
      document.getElementById('alunoEmail').disabled = false;
      document.getElementById('alunoTurma').disabled = false;
      document.getElementById('labelAlunoSenha').textContent =
        'Senha (padrão 123456 na criação; deixe em branco para manter na edição)';
      document.getElementById('btnExcluirAluno').style.display = 'none';
      document.getElementById('blocoAcaoRespostasAluno').style.display = 'none';
      await popularSelectsAuxiliares();

      const filtroTurma = document.getElementById('filtroAlunoTurma')?.value;
      if (filtroTurma) {
        document.getElementById('alunoTurma').value = filtroTurma;
      }
    } else if (modalId === 'modalGabarito') {
      document.getElementById('formGabarito')?.reset();
      document.getElementById('gabId').value = '';
      document.getElementById('tituloModalGabarito').textContent = 'Cadastro de Gabarito (Múltipla Escolha)';
      document.getElementById('btnExcluirGabarito').style.display = 'none';
      await popularSelectsAuxiliares();
      document.getElementById('gabQtd').value = 5;
      renderizarCamposQuestoes();
    }
  });
}

async function abrirEdicao(secao, id) {
  if (!podeGerenciar() && !(isAluno() && secao === 'alunos')) return;

  try {
    if (secao === 'turmas') {
      const turma = state.itensAtuais.find((t) => Number(t.id) === id);
      if (!turma) return;
      abrirModal('modalTurma', () => {
        document.getElementById('turmaId').value = turma.id;
        document.getElementById('tituloModalTurma').textContent = 'Editar Turma';
        document.getElementById('turmaNome').value = turma.nome;
        document.getElementById('turmaAno').value = turma.ano_letivo;
        document.getElementById('turmaTurno').value = turma.turno || 'noite';
        document.getElementById('btnExcluirTurma').style.display = 'inline-flex';
      });
    } else if (secao === 'disciplinas') {
      const disc = state.itensAtuais.find((d) => Number(d.id) === id);
      if (!disc) return;
      abrirModal('modalDisciplina', () => {
        document.getElementById('discId').value = disc.id;
        document.getElementById('tituloModalDisciplina').textContent = 'Editar Disciplina';
        document.getElementById('discNome').value = disc.nome;
        document.getElementById('discCodigo').value = disc.codigo;
        document.getElementById('discCarga').value = disc.carga_horaria || '';
        document.getElementById('btnExcluirDisciplina').style.display = 'inline-flex';
      });
    } else if (secao === 'alunos') {
      const aluno = state.itensAtuais.find((a) => Number(a.id) === id);
      if (!aluno) return;
      state.alunoSelecionado = aluno;

      if (podeGerenciar()) {
        await popularSelectsAuxiliares();
      } else {
        const selectTurma = document.getElementById('alunoTurma');
        if (selectTurma) {
          selectTurma.innerHTML = `<option value="${aluno.turma_id}">${aluno.turma_nome || 'Minha Turma'}</option>`;
        }
      }

      abrirModal('modalAluno', () => {
        const alunoModoProprio = isAluno();

        document.getElementById('alunoId').value = aluno.id;
        document.getElementById('tituloModalAluno').textContent = alunoModoProprio
          ? 'Meu Cadastro (Alterar Senha)'
          : 'Editar Aluno';
        document.getElementById('alunoNome').value = aluno.nome;
        document.getElementById('alunoMatricula').value = aluno.matricula;
        document.getElementById('alunoEmail').value = aluno.email;
        document.getElementById('alunoTurma').value = aluno.turma_id;
        document.getElementById('alunoSenha').value = '';

        document.getElementById('alunoNome').disabled = alunoModoProprio;
        document.getElementById('alunoMatricula').disabled = alunoModoProprio;
        document.getElementById('alunoEmail').disabled = alunoModoProprio;
        document.getElementById('alunoTurma').disabled = alunoModoProprio;

        document.getElementById('labelAlunoSenha').textContent = alunoModoProprio
          ? 'Nova Senha (mín. 4 caracteres; deixe em branco para manter a atual)'
          : 'Senha (padrão 123456 na criação; deixe em branco para manter na edição)';

        document.getElementById('btnExcluirAluno').style.display = podeGerenciar()
          ? 'inline-flex'
          : 'none';
        document.getElementById('blocoAcaoRespostasAluno').style.display = podeGerenciar()
          ? 'flex'
          : 'none';
      });
    } else if (secao === 'gabaritos') {
      await popularSelectsAuxiliares();
      const respGab = await apiRequest(`/api/gabaritos/${id}`);
      const gabaritoDetalhado = normalizarObjeto(respGab);
      abrirModal('modalGabarito', () => {
        document.getElementById('gabId').value = gabaritoDetalhado.id;
        document.getElementById('tituloModalGabarito').textContent = 'Editar Gabarito';
        document.getElementById('gabTitulo').value = gabaritoDetalhado.titulo;
        document.getElementById('gabTurma').value = gabaritoDetalhado.turma_id;
        document.getElementById('gabDisciplina').value = gabaritoDetalhado.disciplina_id;
        document.getElementById('gabNotaMax').value = gabaritoDetalhado.nota_maxima;
        const qtd = gabaritoDetalhado.questoes?.length || gabaritoDetalhado.total_questoes || 5;
        document.getElementById('gabQtd').value = qtd;
        renderizarCamposQuestoes(gabaritoDetalhado.questoes);
        document.getElementById('btnExcluirGabarito').style.display = 'inline-flex';
      });
    }
  } catch (err) {
    exibirToast(err.message, true);
  }
}

/* ==========================================================================
   FLUXO DE CADASTRO E ATUALIZAÇÃO DE RESPOSTAS DO ALUNO (CORREÇÃO MANUAL)
   ========================================================================== */

function obterAlternativasValidasGabarito(gabarito) {
  const bruto = String(gabarito?.alternativas_validas || 'A,B,C,D,E');
  return bruto
    .split(',')
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
}

function renderizarQuestoesAluno(gabaritoDetalhado, respostasExistentes = []) {
  const container = document.getElementById('listaQuestoesAluno');
  const infoBox = document.getElementById('infoGabaritoSelecionado');
  if (!container) return;

  container.innerHTML = '';

  if (!gabaritoDetalhado) {
    if (infoBox) infoBox.style.display = 'none';
    container.innerHTML = '<p class="texto-auxiliar">Selecione um gabarito para preencher as respostas.</p>';
    return;
  }

  const questoes = Array.isArray(gabaritoDetalhado.questoes) ? gabaritoDetalhado.questoes : [];
  const alternativasValidas = obterAlternativasValidasGabarito(gabaritoDetalhado);
  const qtd = questoes.length || Number(gabaritoDetalhado.total_questoes) || 0;

  if (infoBox) {
    const anuladas = questoes.filter((q) => Boolean(q.anulada) || q.resposta_correta === '*').length;
    infoBox.style.display = 'flex';
    infoBox.innerHTML = `
      <span><strong>Questões:</strong> ${qtd} (${anuladas} anulada${anuladas === 1 ? '' : 's'})</span>
      <span><strong>Alternativas:</strong> ${alternativasValidas.join(', ')}</span>
      <span><strong>Nota Máxima:</strong> ${gabaritoDetalhado.nota_maxima}</span>
    `;
  }

  const mapaQuestoesGab = new Map();
  questoes.forEach((q) => mapaQuestoesGab.set(Number(q.numero_questao), q));

  const mapaRespAnterior = new Map();
  if (Array.isArray(respostasExistentes)) {
    respostasExistentes.forEach((r) => mapaRespAnterior.set(Number(r.numero_questao), r));
  }

  for (let i = 1; i <= qtd; i += 1) {
    const qGab = mapaQuestoesGab.get(i);
    const isAnuladaGab = qGab ? Boolean(qGab.anulada) || qGab.resposta_correta === '*' : false;
    const anterior = mapaRespAnterior.get(i);

    const valorAnterior = anterior
      ? String(anterior.resposta_marcada ?? anterior.resposta_dada ?? '').trim().toUpperCase()
      : '';
    const isEmBranco = anterior
      ? Boolean(anterior.em_branco) ||
        valorAnterior === '' ||
        valorAnterior === '-' ||
        valorAnterior === 'BRANCO'
      : false;
    const valorInput = isEmBranco || valorAnterior === '*' ? '' : valorAnterior;

    const div = document.createElement('div');
    div.className = `questao-item${isAnuladaGab ? ' questao-anulada-gabarito' : ''}`;
    div.innerHTML = `
      <span>
        <strong>Q${i}</strong>
        ${isAnuladaGab ? '<span class="badge-anulada" title="Questão anulada no gabarito (*)">Anulada *</span>' : ''}
      </span>
      <input
        type="text"
        maxlength="1"
        class="input-letra-aluno"
        data-q="${i}"
        value="${valorInput}"
        placeholder="${alternativasValidas[0] || 'A'}"
        aria-label="Resposta da questão ${i}"
        ${isEmBranco ? 'disabled' : ''}
      />
      <label class="check-branco-label" title="Marque se o aluno deixou esta questão em branco (conta como errada)">
        <input type="checkbox" class="check-branco-aluno" data-q="${i}" ${isEmBranco ? 'checked' : ''} />
        Em branco
      </label>
    `;

    const inputLetra = div.querySelector('.input-letra-aluno');
    const checkBranco = div.querySelector('.check-branco-aluno');

    inputLetra.addEventListener('input', () => {
      div.classList.remove('questao-invalida');
      const limpo = inputLetra.value.replace(/[^a-zA-Z]/g, '').toUpperCase();
      inputLetra.value = limpo.slice(0, 1);
      if (inputLetra.value) {
        checkBranco.checked = false;
      }
    });

    checkBranco.addEventListener('change', () => {
      div.classList.remove('questao-invalida');
      if (checkBranco.checked) {
        inputLetra.value = '';
        inputLetra.disabled = true;
      } else {
        inputLetra.disabled = false;
        inputLetra.focus();
      }
    });

    container.appendChild(div);
  }
}

async function carregarDetalhesGabaritoERespostaExistente(gabaritoId) {
  const alunoId = Number(document.getElementById('respAlunoId').value);
  if (!gabaritoId || !alunoId) {
    state.gabaritoAtualDetalhes = null;
    renderizarQuestoesAluno(null, []);
    return;
  }

  try {
    const respGab = await apiRequest(`/api/gabaritos/${gabaritoId}`);
    const gabaritoDetalhado = normalizarObjeto(respGab);
    state.gabaritoAtualDetalhes = gabaritoDetalhado;

    const selectDisc = document.getElementById('respDisciplina');
    if (selectDisc && gabaritoDetalhado.disciplina_id) {
      selectDisc.value = String(gabaritoDetalhado.disciplina_id);
    }

    let respostasAnteriores = [];
    try {
      const respCorrecoes = await apiRequest(
        `/api/correcoes?aluno_id=${alunoId}&gabarito_id=${gabaritoId}`
      );
      const listaCorrecoes = normalizarLista(respCorrecoes);
      const correcaoExistente = listaCorrecoes.find(
        (c) => Number(c.aluno_id) === alunoId && Number(c.gabarito_id) === Number(gabaritoId)
      );

      if (correcaoExistente) {
        const respDetalhe = await apiRequest(`/api/correcoes/${correcaoExistente.id}`);
        const detalhe = normalizarObjeto(respDetalhe);
        respostasAnteriores = detalhe?.respostas || detalhe?.itens || [];
      }
    } catch {
      respostasAnteriores = [];
    }

    renderizarQuestoesAluno(gabaritoDetalhado, respostasAnteriores);
  } catch (err) {
    exibirToast(err.message, true);
  }
}

function filtrarSelectGabaritosPorDisciplina(disciplinaId, gabaritoPreferencialId = null) {
  const selectGab = document.getElementById('respGabarito');
  if (!selectGab) return;

  const idDiscNum = Number(disciplinaId);
  const filtrados = idDiscNum
    ? state.gabaritosDisponiveis.filter((g) => Number(g.disciplina_id) === idDiscNum)
    : state.gabaritosDisponiveis;

  if (filtrados.length === 0) {
    selectGab.innerHTML = '<option value="">Nenhum gabarito para esta disciplina</option>';
    state.gabaritoAtualDetalhes = null;
    renderizarQuestoesAluno(null, []);
    return;
  }

  selectGab.innerHTML = filtrados
    .map(
      (g) =>
        `<option value="${g.id}">${g.titulo} — ${g.turma_nome} (${g.total_questoes} questões)</option>`
    )
    .join('');

  if (
    gabaritoPreferencialId &&
    filtrados.some((g) => Number(g.id) === Number(gabaritoPreferencialId))
  ) {
    selectGab.value = String(gabaritoPreferencialId);
  }

  carregarDetalhesGabaritoERespostaExistente(Number(selectGab.value));
}

async function abrirModalRespostaDoAluno() {
  if (!podeGerenciar()) return;

  const aluno = state.alunoSelecionado;
  if (!aluno) {
    exibirToast('Salve o aluno antes de cadastrar suas respostas.', true);
    return;
  }

  try {
    const [respDisc, respGab] = await Promise.all([
      apiRequest('/api/disciplinas'),
      apiRequest('/api/gabaritos'),
    ]);

    const disciplinas = normalizarLista(respDisc);
    const gabaritos = normalizarLista(respGab);

    if (gabaritos.length === 0) {
      exibirToast('Cadastre ao menos um gabarito antes de lançar respostas.', true);
      return;
    }

    state.disciplinasDisponiveis = disciplinas;
    state.gabaritosDisponiveis = gabaritos;

    const selectDisc = document.getElementById('respDisciplina');
    selectDisc.innerHTML = [
      '<option value="">Todas as disciplinas</option>',
      ...disciplinas.map((d) => `<option value="${d.id}">${d.nome} (${d.codigo})</option>`),
    ].join('');

    const filtroDiscAtual = document.getElementById('filtroAlunoDisciplina')?.value;
    const gabaritosDaTurma = gabaritos.filter((g) => Number(g.turma_id) === Number(aluno.turma_id));
    const gabaritoInicial =
      (filtroDiscAtual &&
        gabaritosDaTurma.find((g) => Number(g.disciplina_id) === Number(filtroDiscAtual))) ||
      gabaritosDaTurma[0] ||
      gabaritos[0];

    if (gabaritoInicial?.disciplina_id) {
      selectDisc.value = String(gabaritoInicial.disciplina_id);
    }

    fecharTodosModais();
    abrirModal('modalRespostaAluno', () => {
      document.getElementById('respAlunoId').value = aluno.id;
      document.getElementById('respAlunoMatricula').value = aluno.matricula;
      document.getElementById('tituloModalRespostaAluno').textContent = 'Respostas do Aluno';
      document.getElementById('subtituloAlunoResposta').textContent =
        `Aluno: ${aluno.nome} | Matrícula: ${aluno.matricula} | Turma: ${aluno.turma_nome || ''}`;

      filtrarSelectGabaritosPorDisciplina(selectDisc.value, gabaritoInicial?.id || null);
    });
  } catch (err) {
    exibirToast(err.message, true);
  }
}

async function executarExclusao(endpointBase, id, nomeSecao, secaoDestino) {
  if (!podeGerenciar() || !id) return;
  const confirmou = window.confirm(`Tem certeza que deseja excluir este registro de ${nomeSecao}?`);
  if (!confirmou) return;

  try {
    await apiRequest(`${endpointBase}/${id}`, { method: 'DELETE' });
    fecharTodosModais();
    exibirToast(`${nomeSecao} excluído(a) com sucesso!`);
    if (state.secaoAtual === secaoDestino) {
      await carregarSecao(secaoDestino);
    }
  } catch (err) {
    exibirToast(err.message, true);
  }
}

function registrarFormulariosEExclusoes() {
  // TURMA
  document.getElementById('formTurma')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('turmaId').value;
    const isEdicao = Boolean(id);
    try {
      await apiRequest(isEdicao ? `/api/turmas/${id}` : '/api/turmas', {
        method: isEdicao ? 'PUT' : 'POST',
        body: JSON.stringify({
          nome: document.getElementById('turmaNome').value.trim(),
          ano_letivo: Number(document.getElementById('turmaAno').value),
          turno: document.getElementById('turmaTurno').value,
        }),
      });
      fecharTodosModais();
      exibirToast(isEdicao ? 'Turma atualizada com sucesso!' : 'Turma salva com sucesso!');
      if (state.secaoAtual === 'turmas') carregarSecao('turmas');
    } catch (err) {
      exibirToast(err.message, true);
    }
  });

  document.getElementById('btnExcluirTurma')?.addEventListener('click', () => {
    executarExclusao('/api/turmas', document.getElementById('turmaId').value, 'Turma', 'turmas');
  });

  // DISCIPLINA
  document.getElementById('formDisciplina')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('discId').value;
    const isEdicao = Boolean(id);
    try {
      await apiRequest(isEdicao ? `/api/disciplinas/${id}` : '/api/disciplinas', {
        method: isEdicao ? 'PUT' : 'POST',
        body: JSON.stringify({
          nome: document.getElementById('discNome').value.trim(),
          codigo: document.getElementById('discCodigo').value.trim(),
          carga_horaria: document.getElementById('discCarga').value
            ? Number(document.getElementById('discCarga').value)
            : null,
        }),
      });
      fecharTodosModais();
      exibirToast(isEdicao ? 'Disciplina atualizada com sucesso!' : 'Disciplina salva com sucesso!');
      if (state.secaoAtual === 'disciplinas') carregarSecao('disciplinas');
    } catch (err) {
      exibirToast(err.message, true);
    }
  });

  document.getElementById('btnExcluirDisciplina')?.addEventListener('click', () => {
    executarExclusao('/api/disciplinas', document.getElementById('discId').value, 'Disciplina', 'disciplinas');
  });

  // ALUNO
  document.getElementById('formAluno')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('alunoId').value;
    const isEdicao = Boolean(id);
    const senhaDigitada = document.getElementById('alunoSenha').value;

    try {
      const payload = isAluno()
        ? {
            senha: senhaDigitada || undefined,
          }
        : {
            nome: document.getElementById('alunoNome').value.trim(),
            matricula: document.getElementById('alunoMatricula').value.trim(),
            email: document.getElementById('alunoEmail').value.trim(),
            turma_id: Number(document.getElementById('alunoTurma').value),
            senha: senhaDigitada || undefined,
          };

      if (isAluno() && !payload.senha) {
        fecharTodosModais();
        exibirToast('Nenhuma alteração de senha informada.');
        return;
      }

      await apiRequest(isEdicao ? `/api/alunos/${id}` : '/api/alunos', {
        method: isEdicao ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      fecharTodosModais();
      exibirToast(
        isAluno()
          ? 'Senha atualizada com sucesso!'
          : isEdicao
            ? 'Aluno atualizado com sucesso!'
            : 'Aluno salvo com sucesso!'
      );
      if (state.secaoAtual === 'alunos') carregarSecao('alunos');
    } catch (err) {
      exibirToast(err.message, true);
    }
  });

  document.getElementById('btnExcluirAluno')?.addEventListener('click', () => {
    executarExclusao('/api/alunos', document.getElementById('alunoId').value, 'Aluno', 'alunos');
  });

  // GABARITO
  document.getElementById('formGabarito')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('gabId').value;
    const isEdicao = Boolean(id);
    try {
      const questoes = Array.from(document.querySelectorAll('#listaQuestoesGabarito .questao-item')).map(
        (item) => {
          const numeroQuestao = Number(item.querySelector('.q-resposta').dataset.q);
          const anulada = item.querySelector('.q-anulada').checked;
          const resposta = item.querySelector('.q-resposta').value;
          return {
            numero_questao: numeroQuestao,
            anulada,
            resposta_correta: anulada ? '*' : resposta,
          };
        }
      );

      await apiRequest(isEdicao ? `/api/gabaritos/${id}` : '/api/gabaritos', {
        method: isEdicao ? 'PUT' : 'POST',
        body: JSON.stringify({
          titulo: document.getElementById('gabTitulo').value.trim(),
          turma_id: Number(document.getElementById('gabTurma').value),
          disciplina_id: Number(document.getElementById('gabDisciplina').value),
          nota_maxima: Number(document.getElementById('gabNotaMax').value),
          alternativas_validas: 'A,B,C,D,E',
          questoes,
        }),
      });

      fecharTodosModais();
      exibirToast(
        isEdicao
          ? 'Gabarito atualizado e pesos recalculados!'
          : 'Gabarito salvo com redistribuição de peso!'
      );
      if (state.secaoAtual === 'gabaritos') carregarSecao('gabaritos');
    } catch (err) {
      exibirToast(err.message, true);
    }
  });

  document.getElementById('btnExcluirGabarito')?.addEventListener('click', () => {
    executarExclusao('/api/gabaritos', document.getElementById('gabId').value, 'Gabarito', 'gabaritos');
  });

  // RESPOSTAS DO ALUNO (CORREÇÃO MANUAL)
  document.getElementById('btnAbrirRespostaAluno')?.addEventListener('click', abrirModalRespostaDoAluno);

  document.getElementById('btnVoltarAluno')?.addEventListener('click', () => {
    const aluno = state.alunoSelecionado;
    fecharTodosModais();
    if (aluno) {
      abrirEdicao('alunos', Number(aluno.id));
    }
  });

  document.getElementById('respDisciplina')?.addEventListener('change', (e) => {
    filtrarSelectGabaritosPorDisciplina(e.target.value);
  });

  document.getElementById('respGabarito')?.addEventListener('change', (e) => {
    carregarDetalhesGabaritoERespostaExistente(Number(e.target.value));
  });

  document.getElementById('formRespostaAluno')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!podeGerenciar()) return;

    const alunoId = Number(document.getElementById('respAlunoId').value);
    const matricula = document.getElementById('respAlunoMatricula').value.trim();
    const gabaritoId = Number(document.getElementById('respGabarito').value);

    if (!alunoId || !gabaritoId || !state.gabaritoAtualDetalhes) {
      exibirToast('Selecione uma disciplina e um gabarito válido.', true);
      return;
    }

    const alternativasValidas = obterAlternativasValidasGabarito(state.gabaritoAtualDetalhes);
    const itensDom = Array.from(document.querySelectorAll('#listaQuestoesAluno .questao-item'));

    if (itensDom.length === 0) {
      exibirToast('Nenhuma questão carregada para este gabarito.', true);
      return;
    }

    const respostas = [];
    for (const item of itensDom) {
      item.classList.remove('questao-invalida');
      const inputLetra = item.querySelector('.input-letra-aluno');
      const checkBranco = item.querySelector('.check-branco-aluno');
      const numeroQuestao = Number(inputLetra.dataset.q);
      const emBranco = checkBranco.checked;
      const letra = inputLetra.value.trim().toUpperCase();

      if (!emBranco && !letra) {
        item.classList.add('questao-invalida');
        inputLetra.focus();
        exibirToast(
          `Questão ${numeroQuestao}: preencha uma letra (${alternativasValidas.join(', ')}) ou marque "Em branco".`,
          true
        );
        return;
      }

      if (!emBranco && !alternativasValidas.includes(letra)) {
        item.classList.add('questao-invalida');
        inputLetra.focus();
        exibirToast(
          `Questão ${numeroQuestao}: alternativa "${letra}" inválida. Use ${alternativasValidas.join(', ')} ou marque "Em branco".`,
          true
        );
        return;
      }

      respostas.push({
        numero_questao: numeroQuestao,
        em_branco: emBranco,
        resposta_marcada: emBranco ? '' : letra,
      });
    }

    try {
      const resultadoResp = await apiRequest('/api/correcoes/manual', {
        method: 'POST',
        body: JSON.stringify({
          aluno_id: alunoId,
          matricula,
          gabarito_id: gabaritoId,
          respostas,
        }),
      });

      const resultado = normalizarObjeto(resultadoResp);
      fecharTodosModais();

      const notaTexto =
        resultado && resultado.nota_final !== undefined
          ? ` Nota calculada: ${Number(resultado.nota_final).toFixed(2)}.`
          : '';
      exibirToast(`Respostas salvas e corrigidas com sucesso!${notaTexto}`);
    } catch (err) {
      exibirToast(err.message, true);
    }
  });
}

function aplicarVisibilidadePorPerfil() {
  if (!isAluno()) return;

  const tituloMenu = document.getElementById('tituloMenuCadastros');
  if (tituloMenu) {
    tituloMenu.textContent = 'Área do Aluno';
  }

  document.querySelectorAll('[data-menu-gestao]').forEach((li) => {
    const secao = li.dataset.menuGestao;
    li.style.display = secao === 'alunos' ? 'block' : 'none';
  });

  const btnNovoCadastro = document.getElementById('btnNovoCadastro');
  if (btnNovoCadastro) {
    btnNovoCadastro.style.display = 'none';
  }

  document.querySelectorAll('[data-abrir-modal]').forEach((el) => {
    el.style.display = 'none';
  });
}

(async function iniciar() {
  registrarEventosModais();
  registrarFormulariosEExclusoes();

  document.querySelectorAll('.menu-btn').forEach((btn) => {
    btn.addEventListener('click', () => carregarSecao(btn.dataset.secao));
  });

  document.querySelectorAll('[data-abrir-modal]').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      prepararNovoCadastro(el.dataset.abrirModal);
    });
  });

  document.getElementById('btnNovoCadastro')?.addEventListener('click', () => {
    prepararNovoCadastro(MAPA_SECAO[state.secaoAtual].modal);
  });

  document.getElementById('gabQtd')?.addEventListener('change', () => {
    renderizarCamposQuestoes();
  });

  document.getElementById('filtroAlunoTurma')?.addEventListener('change', aplicarFiltrosAlunos);
  document.getElementById('filtroAlunoDisciplina')?.addEventListener('change', aplicarFiltrosAlunos);
  document.getElementById('btnLimparFiltrosAluno')?.addEventListener('click', () => {
    const selectTurma = document.getElementById('filtroAlunoTurma');
    const selectDisc = document.getElementById('filtroAlunoDisciplina');
    if (selectTurma) selectTurma.value = '';
    if (selectDisc) selectDisc.value = '';
    aplicarFiltrosAlunos();
  });

  document.getElementById('btnLogout')?.addEventListener('click', realizarLogout);

  try {
    const sessaoResp = await obterSessao();
    const usuario = sessaoResp?.usuario || sessaoResp;
    if (!usuario) throw new Error('Sessão inválida');

    state.usuario = usuario;
    document.getElementById('nomeUsuario').textContent = usuario.nome;
    document.getElementById('badgeTipo').textContent = usuario.tipo;

    aplicarVisibilidadePorPerfil();

    await carregarSecao(isAluno() ? 'alunos' : 'turmas');
  } catch {
    window.location.href = '/login.html';
  }
})();