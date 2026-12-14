const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff: '<path d="m4 4 16 16M9.5 6.4A10 10 0 0 1 12 6c6 0 9.5 6 9.5 6a15 15 0 0 1-2.2 2.8M6.2 7.5A16 16 0 0 0 2.5 12s3.5 6 9.5 6a10 10 0 0 0 4-.8M10 10a2.8 2.8 0 0 0 4 4"/>',
  back: '<path d="m14.5 5-7 7 7 7"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  phone: '<path d="M7 3.5h2.5l1.4 4-2 1.3a13 13 0 0 0 6.3 6.3l1.3-2 4 1.4V17a2 2 0 0 1-2.2 2A16 16 0 0 1 5 5.7 2 2 0 0 1 7 3.5Z"/>',
  whatsapp: '<path d="M4 20l1.3-3.7A8 8 0 1 1 8 19l-4 1Z"/><path d="M9 8.5c.5 3 2.5 5 5.5 5.5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  tick: '<path d="m5 12.5 4.2 4.2L19 7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  trash: '<path d="M4 7h16M9 3.5h6L16 7H8l1-3.5ZM7 7l1 14h8l1-14M10 11v6M14 11v6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>',
  install: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  enquiry: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/><circle cx="12" cy="12" r="3"/>',
  call: '<path d="M7 3.5h2.5l1.4 4-2 1.3a13 13 0 0 0 6.3 6.3l1.3-2 4 1.4V17a2 2 0 0 1-2.2 2A16 16 0 0 1 5 5.7 2 2 0 0 1 7 3.5Z"/>',
  email_out: '<rect x="3" y="6" width="15" height="12" rx="2"/><path d="m4 8 6.5 5L17 8M15 3h6M18.5.5 21 3l-2.5 2.5"/>',
  email_in: '<rect x="6" y="6" width="15" height="12" rx="2"/><path d="m7 8 6.5 5L20 8M3 3h6M6.5.5 9 3 6.5 5.5"/>',
  note: '<path d="M5 3.5h14v17H5zM8.5 8h7M8.5 12h7M8.5 16h4"/>',
  record: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  follow: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>'
};

export function el(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = String(options.text);
  for (const [name, value] of Object.entries(options.attrs ?? {})) {
    if (value === false || value === null || value === undefined) continue;
    if (value === true) node.setAttribute(name, '');
    else node.setAttribute(name, String(value));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === null || child === undefined) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function svgIcon(name, className = '') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  if (className) svg.setAttribute('class', className);
  const template = document.createElementNS(SVG_NS, 'g');
  const paths = ICONS[name] ?? ICONS.info;
  for (const match of paths.matchAll(/<(path|rect|circle)\b([^>]*)\/>/g)) {
    const element = document.createElementNS(SVG_NS, match[1]);
    for (const attribute of match[2].matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) element.setAttribute(attribute[1], attribute[2]);
    template.append(element);
  }
  svg.append(template);
  return svg;
}

export function iconButton(label, icon, onClick, className = 'icon-button') {
  const node = el('button', { className, attrs: { type: 'button', 'aria-label': label, title: label } }, [svgIcon(icon)]);
  node.addEventListener('click', onClick);
  return node;
}

export function formatUpdated(payload, envelope) {
  if (payload.meta.as_of) return payload.meta.as_of;
  const date = new Date(`${envelope.updated}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

export function formatFollowUpDate(at) {
  if (!at) return '';
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
}

export function announce(message) {
  const region = document.getElementById('announcer');
  if (!region) return;
  region.textContent = '';
  requestAnimationFrame(() => { region.textContent = message; });
}
