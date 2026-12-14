export function parseRoute(hash) {
  if (hash === '' || hash === '#' || hash === '#/') return { name: 'home' };
  if (typeof hash !== 'string' || !hash.startsWith('#/')) return { name: 'unknown' };
  const parts = hash.slice(2).split('/');
  if (parts.length !== 2 || parts[0] !== 'lead' || !parts[1]) return { name: 'unknown' };
  try {
    const id = decodeURIComponent(parts[1]);
    return id ? { name: 'lead', id } : { name: 'unknown' };
  } catch {
    return { name: 'unknown' };
  }
}

export function leadHash(id) {
  return `#/lead/${encodeURIComponent(String(id))}`;
}

export function createRouter({ onRoute, targetWindow = window }) {
  let current = parseRoute(targetWindow.location.hash);
  let canPop = false;
  let homeScroll = 0;
  const notify = () => {
    const previous = current;
    current = parseRoute(targetWindow.location.hash);
    onRoute(current);
    if (current.name === 'home' && previous.name === 'lead') {
      targetWindow.requestAnimationFrame(() => targetWindow.scrollTo(0, homeScroll));
    }
  };
  const goHome = ({ replace = false } = {}) => {
    canPop = false;
    if (replace) {
      targetWindow.history.replaceState(null, '', `${targetWindow.location.pathname}${targetWindow.location.search}#/`);
      notify();
    } else if (targetWindow.location.hash === '#/') {
      notify();
    } else {
      targetWindow.location.hash = '#/';
    }
  };
  const onHashChange = () => {
    const next = parseRoute(targetWindow.location.hash);
    if (next.name === 'home') canPop = false;
    notify();
  };
  return {
    start() {
      targetWindow.addEventListener('hashchange', onHashChange);
      if (!targetWindow.location.hash) {
        targetWindow.history.replaceState(null, '', `${targetWindow.location.pathname}${targetWindow.location.search}#/`);
      }
      notify();
    },
    goHome,
    goLead(id) {
      if (current.name === 'home') homeScroll = targetWindow.scrollY;
      canPop = current.name === 'home';
      const hash = leadHash(id);
      if (targetWindow.location.hash === hash) notify();
      else targetWindow.location.hash = hash;
    },
    back() {
      if (canPop) {
        canPop = false;
        targetWindow.history.back();
      } else {
        goHome({ replace: true });
      }
    },
    destroy() {
      targetWindow.removeEventListener('hashchange', onHashChange);
    }
  };
}
