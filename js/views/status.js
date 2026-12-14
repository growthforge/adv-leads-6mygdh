import { el } from '../dom.js';

const STATES = {
  loading: { title: 'Atelier Leads', message: 'Opening your client book…', retry: false },
  pending: { title: 'Your leads are loading soon', message: 'There’s nothing to open just yet. Please check back a little later.', retry: true },
  offline: { title: 'You’re offline', message: 'We couldn’t reach your leads and there’s no saved update on this phone yet. Reconnect and try again.', retry: true },
  server: { title: 'We couldn’t reach your leads', message: 'There’s a problem with the daily update. Please try again shortly.', retry: true },
  envelope: { title: 'This update couldn’t be opened', message: 'The update may still be being prepared. Try again in a moment.', retry: true },
  payload: { title: 'This update couldn’t be opened', message: 'The opened information wasn’t in the expected shape. Please try the next update.', retry: true },
  unsupported: { title: 'This browser can’t open your leads', message: 'Please open this link in a current browser with secure encryption enabled.', retry: false }
};

export function showStatus(container, { kind = 'loading', onRetry } = {}) {
  const state = STATES[kind] ?? STATES.envelope;
  const section = el('section', { className: `status-screen status-${kind} view`, attrs: { 'aria-labelledby': 'status-title' } });
  section.append(
    el('div', { className: 'monogram', text: 'AdV', attrs: { 'aria-hidden': 'true' } }),
    el('p', { className: 'eyebrow', text: 'Atelier di Venice' }),
    el('h1', { text: state.title, attrs: { id: 'status-title' } }),
    el('p', { className: 'status-copy', text: state.message, attrs: { role: 'status' } })
  );
  if (state.retry) {
    const retry = el('button', { className: 'button button-primary retry-button', text: 'Try again', attrs: { type: 'button' } });
    retry.addEventListener('click', () => onRetry?.());
    section.append(retry);
  }
  container.replaceChildren(section);
  return section;
}
