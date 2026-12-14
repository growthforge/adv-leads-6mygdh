import { el, svgIcon } from '../dom.js';

export function mountUnlock(container, { onOpen }) {
  let busy = false;
  let shakeTimer;
  const section = el('section', { className: 'unlock-view view', attrs: { 'aria-labelledby': 'unlock-title' } });
  const monogram = el('div', { className: 'monogram', text: 'AdV', attrs: { 'aria-hidden': 'true' } });
  const brand = el('p', { className: 'eyebrow', text: 'Atelier di Venice' });
  const title = el('h1', { text: 'Atelier Leads', attrs: { id: 'unlock-title' } });
  const intro = el('p', { className: 'unlock-intro', text: 'Your private client book. Enter your code to see what Jake has told each lead.' });
  const form = el('form', { className: 'unlock-form', attrs: { novalidate: true } });
  const label = el('label', { text: 'Your code', attrs: { for: 'passcode' } });
  const input = el('input', {
    attrs: {
      id: 'passcode', name: 'passcode', type: 'password', inputmode: 'text', autocomplete: 'current-password',
      autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-describedby': 'unlock-privacy'
    }
  });
  const eye = el('button', { className: 'passcode-visibility', attrs: { type: 'button', 'aria-label': 'Show passcode', 'aria-pressed': 'false', title: 'Show passcode' } }, [svgIcon('eye')]);
  const inputWrap = el('div', { className: 'passcode-wrap' }, [input, eye]);
  const progress = el('p', { className: 'unlock-progress', text: 'Unlocking…', attrs: { role: 'status', hidden: true } });
  const error = el('p', { className: 'unlock-error', attrs: { role: 'alert', hidden: true } });
  const notice = el('p', { className: 'remember-notice', attrs: { hidden: true } });
  const open = el('button', { className: 'button button-primary open-button', text: 'Open', attrs: { type: 'submit' } });
  const privacy = el('p', { className: 'privacy-note', text: 'Your code is never saved. This phone can remember only a protected decryption key.', attrs: { id: 'unlock-privacy' } }, []);
  privacy.prepend(svgIcon('lock'));
  form.append(label, inputWrap, progress, error, notice, open);
  section.append(monogram, brand, title, intro, form, privacy);
  container.replaceChildren(section);

  const setError = (message = '') => {
    error.textContent = message;
    error.hidden = !message;
  };
  const setBusy = (value) => {
    busy = Boolean(value);
    open.disabled = busy;
    input.readOnly = busy;
    eye.disabled = busy;
    open.textContent = busy ? 'Opening…' : 'Open';
    progress.hidden = !busy;
    form.setAttribute('aria-busy', String(busy));
  };
  eye.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    const labelText = showing ? 'Show passcode' : 'Hide passcode';
    eye.setAttribute('aria-label', labelText);
    eye.setAttribute('title', labelText);
    eye.setAttribute('aria-pressed', String(!showing));
    eye.replaceChildren(svgIcon(showing ? 'eye' : 'eyeOff'));
    input.focus({ preventScroll: true });
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    setError();
    setBusy(true);
    try {
      await onOpen(input.value);
    } catch {
      setError("That code didn't work. Please try again.");
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        form.classList.remove('is-shaking');
        void form.offsetWidth;
        form.classList.add('is-shaking');
        clearTimeout(shakeTimer);
        shakeTimer = setTimeout(() => form.classList.remove('is-shaking'), 280);
      }
      input.focus({ preventScroll: true });
    } finally {
      setBusy(false);
    }
  });
  queueMicrotask(() => input.focus({ preventScroll: true }));
  return {
    setBusy,
    setError,
    setNotice(message = '') {
      notice.textContent = message;
      notice.hidden = !message;
    },
    clearPasscode() { input.value = ''; },
    focus() { input.focus({ preventScroll: true }); },
    destroy() { clearTimeout(shakeTimer); }
  };
}
