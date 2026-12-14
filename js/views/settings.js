import { el, iconButton, svgIcon } from '../dom.js';

export function mountSettings(dialog, { onLock, onClear, onInstall }) {
  const panel = el('div', { className: 'sheet-panel' });
  const handle = el('div', { className: 'sheet-handle', attrs: { 'aria-hidden': 'true' } });
  const headingRow = el('div', { className: 'sheet-heading-row' });
  const close = iconButton('Close settings', 'close', () => dialog.close(), 'icon-button close-settings');
  headingRow.append(el('h2', { text: 'Settings', attrs: { id: 'settings-title' } }), close);
  const main = el('div', { className: 'settings-main' });
  const actions = el('div', { className: 'settings-actions' });
  const lock = el('button', { className: 'settings-action lock-phone', attrs: { type: 'button' } }, [svgIcon('lock'), el('span', { text: 'Lock this phone' })]);
  const clear = el('button', { className: 'settings-action clear-followups', attrs: { type: 'button' } }, [svgIcon('trash'), el('span', { text: 'Clear my follow-up notes' })]);
  const install = el('button', { className: 'settings-action install-app', attrs: { type: 'button', hidden: true } }, [svgIcon('install'), el('span', { text: 'Install' })]);
  actions.append(lock, clear, install);
  const about = el('section', { className: 'about-section' }, [
    el('h3', { text: 'About this app' }),
    el('p', { className: 'about-copy', text: 'Lead information comes from the sales@ mailbox and HighLevel and is refreshed daily. Your follow-up ticks and notes stay on this device only.' })
  ]);
  main.append(actions, about);
  const confirmation = el('section', { className: 'clear-confirmation', attrs: { hidden: true, 'aria-labelledby': 'clear-title' } }, [
    el('h3', { text: 'Clear your follow-ups?', attrs: { id: 'clear-title' } }),
    el('p', { text: 'This removes all your ticks and notes from this phone. Your leads will stay available.' })
  ]);
  const confirmActions = el('div', { className: 'confirm-actions' });
  const cancel = el('button', { className: 'button button-secondary cancel-clear', text: 'Keep follow-ups', attrs: { type: 'button' } });
  const confirm = el('button', { className: 'button button-primary confirm-clear', text: 'Clear everything', attrs: { type: 'button' } });
  confirmActions.append(cancel, confirm);
  confirmation.append(confirmActions);
  panel.append(handle, headingRow, main, confirmation);
  dialog.replaceChildren(panel);

  lock.addEventListener('click', () => { dialog.close(); onLock(); });
  clear.addEventListener('click', () => {
    main.hidden = true;
    confirmation.hidden = false;
    cancel.focus();
  });
  cancel.addEventListener('click', () => {
    confirmation.hidden = true;
    main.hidden = false;
    clear.focus();
  });
  confirm.addEventListener('click', () => {
    confirmation.hidden = true;
    main.hidden = false;
    dialog.close();
    onClear();
  });
  install.addEventListener('click', async () => {
    install.disabled = true;
    try { await onInstall(); } finally {
      install.disabled = false;
      install.hidden = true;
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => document.body.classList.remove('sheet-open'));
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });

  return {
    open() {
      confirmation.hidden = true;
      main.hidden = false;
      if (!dialog.open) {
        document.body.classList.add('sheet-open');
        dialog.showModal();
      }
    },
    close() { dialog.close(); },
    setInstallAvailable(available) { install.hidden = !available; },
    destroy() { if (dialog.open) dialog.close(); }
  };
}
