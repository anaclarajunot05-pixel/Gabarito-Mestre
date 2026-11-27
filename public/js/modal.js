export function abrirModal(modalId, onBeforeOpen = null) {
  const backdrop = document.getElementById(modalId);
  if (!backdrop) return;

  if (typeof onBeforeOpen === 'function') {
    onBeforeOpen(backdrop);
  }

  backdrop.classList.add('aberto');
  backdrop.setAttribute('aria-hidden', 'false');
}

export function fecharModal(backdrop) {
  if (!backdrop) return;
  backdrop.classList.remove('aberto');
  backdrop.setAttribute('aria-hidden', 'true');
  const form = backdrop.querySelector('form');
  if (form) form.reset();
}

export function fecharTodosModais() {
  document.querySelectorAll('.modal-backdrop.aberto').forEach((backdrop) => {
    fecharModal(backdrop);
  });
}

export function registrarEventosModais() {
  document.querySelectorAll('[data-fechar-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fecharModal(btn.closest('.modal-backdrop'));
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        fecharModal(backdrop);
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      fecharTodosModais();
    }
  });
}