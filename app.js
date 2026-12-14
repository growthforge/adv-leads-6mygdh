import { bootstrap } from './js/app.js';
import { showStatus } from './js/views/status.js';

bootstrap().catch(() => {
  const container = document.getElementById('app');
  showStatus(container, { kind: 'envelope', onRetry: () => { void bootstrap(); } });
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  }, { once: true });
}
