import { buildContactHrefs, groupLeads } from '../data.js';
import { el, formatUpdated, iconButton, svgIcon } from '../dom.js';

function leadRow(lead, followUp, onLead) {
  const row = el('li', { className: 'lead-row' });
  const open = el('button', { className: 'lead-open', attrs: { type: 'button', 'data-lead-id': lead.id, 'aria-label': `Open ${lead.name}` } });
  const nameLine = el('span', { className: 'lead-name-line' }, [el('span', { className: 'lead-name', text: lead.name })]);
  if (followUp?.done) {
    nameLine.append(el('span', { className: 'follow-indicator', attrs: { title: 'Followed up' } }, [svgIcon('tick'), el('span', { className: 'visually-hidden', text: 'Followed up' })]));
  }
  const contact = lead.since || (lead.last_contact ? `Last contact ${lead.last_contact}` : 'No contact date recorded');
  open.append(
    nameLine,
    el('span', { className: 'lead-ask', text: lead.ask }),
    el('span', { className: 'lead-meta', text: contact }),
    svgIcon('chevron', 'lead-chevron')
  );
  open.addEventListener('click', () => onLead(lead.id));
  row.append(open);
  const { tel } = buildContactHrefs(lead);
  if (lead.cat === 'call' && tel) {
    const call = el('a', { className: 'row-call', attrs: { href: tel, 'aria-label': `Call ${lead.name}`, title: `Call ${lead.name}` } }, [svgIcon('phone')]);
    row.append(call);
  }
  return row;
}

export function mountHome(container, { onLead, onSettings, onSearch }) {
  let state;
  const root = el('section', { className: 'home-view view', attrs: { 'aria-label': 'Atelier Leads home' } });
  const header = el('header', { className: 'app-header' });
  const headerInner = el('div', { className: 'header-inner' });
  const brand = el('h1', { className: 'header-brand', text: 'Atelier Leads' });
  const settings = iconButton('Open settings', 'settings', () => onSettings(), 'icon-button settings-button');
  settings.classList.add('settings-button');
  headerInner.append(el('span', { className: 'header-monogram', text: 'AdV', attrs: { 'aria-hidden': 'true' } }), brand, settings);
  header.append(headerInner);

  const content = el('div', { className: 'home-content' });
  const meta = el('div', { className: 'home-meta' });
  const updated = el('p', { className: 'updated-line' });
  const badge = el('p', { className: 'follow-up-badge' });
  meta.append(updated, badge);
  const offline = el('p', { className: 'offline-banner', text: 'You’re offline — showing the last saved update on this phone.', attrs: { role: 'status', hidden: true } });
  const sessionBanner = el('p', { className: 'session-banner', attrs: { role: 'status', hidden: true } });
  const searchLabel = el('label', { className: 'visually-hidden', text: 'Search leads by name, place or project', attrs: { for: 'lead-search' } });
  const searchWrap = el('div', { className: 'search-wrap' });
  const input = el('input', { attrs: { id: 'lead-search', type: 'search', placeholder: 'Name, place or project', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Search leads' } });
  const clear = iconButton('Clear search', 'close', () => {
    input.value = '';
    onSearch('');
    input.focus({ preventScroll: true });
  }, 'icon-button search-clear');
  clear.hidden = true;
  searchWrap.append(svgIcon('search', 'search-icon'), input, clear);
  const results = el('div', { className: 'lead-results', attrs: { 'aria-live': 'polite', 'aria-atomic': 'false' } });
  content.append(meta, offline, sessionBanner, searchLabel, searchWrap, results);
  root.append(header, content);
  container.replaceChildren(root);

  input.addEventListener('input', () => onSearch(input.value));
  input.addEventListener('search', () => onSearch(input.value));

  const show = (nextState) => {
    state = nextState;
    if (input.value !== state.query) input.value = state.query;
    clear.hidden = !state.query;
    updated.textContent = `Updated ${formatUpdated(state.payload, state.envelope)}`;
    const count = Object.values(state.followUps ?? {}).filter((entry) => entry.done).length;
    badge.replaceChildren(svgIcon('tick'), document.createTextNode(`${count} followed up`));
    offline.hidden = state.source !== 'offline-cache';
    sessionBanner.textContent = state.sessionNotice ?? '';
    sessionBanner.hidden = !state.sessionNotice;
    const groups = groupLeads(state.payload.leads, state.query);
    results.replaceChildren();
    if (!groups.length) {
      const empty = el('div', { className: 'empty-state' }, [
        el('h2', { text: 'No leads found' }),
        el('p', { text: 'Try a different name, place or project.' })
      ]);
      const clearEmpty = el('button', { className: 'button button-secondary', text: 'Clear search', attrs: { type: 'button' } });
      clearEmpty.addEventListener('click', () => {
        input.value = '';
        onSearch('');
        input.focus({ preventScroll: true });
      });
      empty.append(clearEmpty);
      results.append(empty);
      return;
    }
    for (const group of groups) {
      const section = el('section', { className: `lead-group lead-group-${group.cat}`, attrs: { 'aria-labelledby': `group-${group.cat}` } });
      const heading = el('div', { className: 'group-heading' }, [
        el('h2', { text: group.label, attrs: { id: `group-${group.cat}` } }),
        el('span', { className: 'group-count', text: group.count, attrs: { 'aria-label': `${group.count} leads` } })
      ]);
      const list = el('ul', { className: 'lead-list' });
      for (const lead of group.leads) list.append(leadRow(lead, state.followUps?.[lead.id], onLead));
      section.append(heading, list);
      results.append(section);
    }
  };
  return { show, searchInput: input, element: root, destroy() {} };
}
