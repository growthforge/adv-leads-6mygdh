import { fetchEnvelope, validatePayload, DataError } from './data.js';
import { deriveDecryptionKey, decryptEnvelope } from './crypto.js';
import { deleteKeyRecord, loadKeyRecord, requestPersistentStorage, saveKeyRecord } from './key-store.js';
import { FollowUpStore } from './follow-ups.js';
import { createRouter } from './router.js';
import { initInstall, promptAndroidInstall } from './install.js';
import { announce } from './dom.js';
import { mountUnlock } from './views/unlock.js';
import { mountHome } from './views/home.js';
import { mountLead } from './views/lead.js';
import { mountSettings } from './views/settings.js';
import { showStatus } from './views/status.js';

export async function bootstrap() {
  const container = document.getElementById('app');
  if (!window.isSecureContext || !window.crypto?.subtle) {
    showStatus(container, { kind: 'unsupported' });
    return;
  }
  let operation = 0;
  let envelope = null;
  let source = 'network';
  let key = null;
  let payload = null;
  let route = { name: 'home' };
  let query = '';
  let routeNotice = '';
  let rememberNotice = '';
  let currentView = null;
  let unlockView = null;
  const followUps = new FollowUpStore();

  const settings = mountSettings(document.getElementById('settings'), {
    onLock: () => { void lockPhone(); },
    onClear: () => {
      followUps.clear();
      renderCurrentRoute();
      announce('Your follow-up ticks and notes have been cleared.');
    },
    onInstall: () => promptAndroidInstall()
  });
  initInstall({ onAndroidChange: (available) => settings.setInstallAvailable(available) });

  const router = createRouter({
    onRoute(nextRoute) {
      route = nextRoute;
      if (payload) renderCurrentRoute();
    }
  });

  function homeState(notice = '') {
    const notices = [rememberNotice, notice];
    if (!followUps.persistent) notices.push('Follow-up changes will stay only while this page is open.');
    return {
      payload,
      envelope,
      followUps: followUps.all,
      query,
      source,
      storagePersistent: followUps.persistent,
      sessionNotice: notices.filter(Boolean).join(' ')
    };
  }

  function renderHome() {
    currentView?.destroy();
    const notice = routeNotice;
    routeNotice = '';
    const view = mountHome(container, {
      onLead: (id) => router.goLead(id),
      onSettings: () => settings.open(),
      onSearch: (nextQuery) => {
        query = nextQuery;
        view.show(homeState());
      }
    });
    currentView = view;
    view.show(homeState(notice));
  }

  function leadState(lead) {
    return { lead, footnote: payload.footnote, followUp: followUps.get(lead.id), persistent: followUps.persistent };
  }

  function renderLead(lead) {
    currentView?.destroy();
    const view = mountLead(container, {
      onBack: () => router.back(),
      onSettings: () => settings.open(),
      onToggle: (done) => {
        followUps.setDone(lead.id, done);
        view.show(leadState(lead));
      },
      onNote: (note) => {
        const entry = followUps.setNote(lead.id, note);
        view.setPersistent(followUps.persistent);
        return entry;
      }
    });
    currentView = view;
    view.show(leadState(lead));
  }

  function renderCurrentRoute() {
    if (!payload) return;
    if (route.name === 'unknown') {
      routeNotice = 'That page is not part of this app.';
      router.goHome({ replace: true });
      return;
    }
    if (route.name === 'lead') {
      const lead = payload.leads.find((item) => item.id === route.id);
      if (!lead) {
        routeNotice = 'That lead is no longer in this update.';
        router.goHome({ replace: true });
        return;
      }
      renderLead(lead);
      return;
    }
    renderHome();
  }

  function showUnlock() {
    currentView?.destroy();
    unlockView = mountUnlock(container, { onOpen });
    currentView = unlockView;
    unlockView.setNotice(rememberNotice);
  }

  async function onOpen(passcode) {
    const ticket = operation;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const derived = await deriveDecryptionKey(passcode, envelope);
    const opened = await decryptEnvelope(envelope, derived);
    let validated;
    try {
      validated = validatePayload(opened);
    } catch {
      showStatus(container, { kind: 'payload', onRetry: refresh });
      return;
    }
    if (ticket !== operation) throw new DOMException('Session changed', 'OperationError');
    key = derived;
    payload = validated;
    unlockView?.clearPasscode();
    try {
      await saveKeyRecord({ key: derived, salt: envelope.salt });
      rememberNotice = '';
      void requestPersistentStorage();
    } catch {
      rememberNotice = 'This browser couldn’t remember your key. You can use your leads until you close this page, then you’ll need your code again.';
    }
    if (ticket === operation) renderCurrentRoute();
  }

  async function refresh() {
    const ticket = ++operation;
    key = null;
    payload = null;
    rememberNotice = '';
    showStatus(container, { kind: 'loading' });
    let result;
    try {
      result = await fetchEnvelope('./data.json');
    } catch (error) {
      if (ticket !== operation) return;
      const kind = error instanceof DataError && ['pending', 'offline', 'server', 'envelope'].includes(error.code) ? error.code : 'envelope';
      showStatus(container, { kind, onRetry: refresh });
      return;
    }
    if (ticket !== operation) return;
    envelope = result.envelope;
    source = result.source;
    let record = null;
    try {
      record = await loadKeyRecord();
    } catch {
      rememberNotice = 'This browser may ask for your code each time it opens.';
      try { await deleteKeyRecord(); } catch {}
    }
    if (ticket !== operation) return;
    if (!record) {
      showUnlock();
      return;
    }
    if (record.salt !== envelope.salt) {
      try { await deleteKeyRecord(); } catch {}
      showUnlock();
      return;
    }
    let opened;
    try {
      opened = await decryptEnvelope(envelope, record.key);
    } catch {
      try { await deleteKeyRecord(); } catch {}
      if (ticket === operation) showUnlock();
      return;
    }
    try {
      payload = validatePayload(opened);
    } catch {
      showStatus(container, { kind: 'payload', onRetry: refresh });
      return;
    }
    if (ticket !== operation) return;
    key = record.key;
    rememberNotice = '';
    renderCurrentRoute();
  }

  async function lockPhone() {
    ++operation;
    key = null;
    payload = null;
    query = '';
    routeNotice = '';
    rememberNotice = '';
    router.goHome({ replace: true });
    showStatus(container, { kind: 'loading' });
    try {
      await deleteKeyRecord();
    } catch {
      rememberNotice = 'The remembered key could not be deleted. Please clear this site’s browser data before leaving this phone.';
    }
    if (envelope) showUnlock();
    else await refresh();
  }

  router.start();
  await refresh();
}
