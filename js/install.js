import { el } from './dom.js';

const DISMISS_KEY = 'atelier-leads.ios-install-dismissed.v1';
let deferredPrompt = null;
let androidCallback = null;

export function isStandalone(targetWindow = window) {
  return targetWindow.navigator.standalone === true || targetWindow.matchMedia('(display-mode: standalone)').matches;
}

export function shouldShowIosHint(environment) {
  const { userAgent, platform, maxTouchPoints, standalone, displayMode, dismissed = false } = environment;
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Android/.test(userAgent);
  return ios && !otherBrowser && /Safari/.test(userAgent) && !standalone && !displayMode && !dismissed;
}

function defaultEnvironment(targetWindow) {
  const navigator = targetWindow.navigator;
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone: isStandalone(targetWindow),
    displayMode: targetWindow.matchMedia('(display-mode: standalone)').matches
  };
}

function showIosSheet(targetWindow, storage, onIosHint) {
  let dismissed = false;
  let hint;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    try { storage?.setItem(DISMISS_KEY, 'true'); } catch {}
    hint?.close();
    hint?.remove();
  };
  if (onIosHint) {
    onIosHint({ dismiss });
    return dismiss;
  }
  hint = el('dialog', { className: 'sheet install-hint', attrs: { 'aria-labelledby': 'install-hint-title' } });
  const panel = el('div', { className: 'sheet-panel' }, [
    el('div', { className: 'sheet-handle', attrs: { 'aria-hidden': 'true' } }),
    el('h2', { text: 'Keep Atelier Leads close', attrs: { id: 'install-hint-title' } }),
    el('p', { className: 'install-hint-main', text: 'Tap Share, then Add to Home Screen' }),
    el('p', { className: 'install-hint-detail', text: 'You may need to tap Page Menu first. On newer iOS versions, leave Open as Web App turned on.' })
  ]);
  const button = el('button', { className: 'button button-primary dismiss-install-hint', text: 'Got it', attrs: { type: 'button' } });
  button.addEventListener('click', dismiss);
  panel.append(button);
  hint.append(panel);
  targetWindow.document.body.append(hint);
  hint.addEventListener('cancel', (event) => { event.preventDefault(); dismiss(); });
  hint.showModal();
  return dismiss;
}

export function initInstall({ targetWindow = window, storage, environment, onIosHint, onAndroidChange } = {}) {
  if (!storage) {
    try { storage = targetWindow.localStorage; } catch { storage = null; }
  }
  let dismissed = false;
  try { dismissed = storage?.getItem(DISMISS_KEY) === 'true'; } catch {}
  const currentEnvironment = environment ?? defaultEnvironment(targetWindow);
  if (shouldShowIosHint({ ...currentEnvironment, dismissed })) showIosSheet(targetWindow, storage, onIosHint);

  const beforeInstall = (event) => {
    event.preventDefault();
    deferredPrompt = event;
    androidCallback = onAndroidChange;
    onAndroidChange?.(true);
  };
  const installed = () => {
    deferredPrompt = null;
    onAndroidChange?.(false);
    if (androidCallback === onAndroidChange) androidCallback = null;
  };
  targetWindow.addEventListener('beforeinstallprompt', beforeInstall);
  targetWindow.addEventListener('appinstalled', installed);
  return {
    destroy() {
      targetWindow.removeEventListener('beforeinstallprompt', beforeInstall);
      targetWindow.removeEventListener('appinstalled', installed);
    }
  };
}

export async function promptAndroidInstall() {
  if (!deferredPrompt || typeof deferredPrompt.prompt !== 'function') return 'unavailable';
  const event = deferredPrompt;
  deferredPrompt = null;
  androidCallback?.(false);
  androidCallback = null;
  try {
    const result = await event.prompt();
    if (result?.outcome) return result.outcome;
    const choice = event.userChoice ? await event.userChoice : result;
    return choice?.outcome ?? 'dismissed';
  } catch {
    return 'unavailable';
  }
}
