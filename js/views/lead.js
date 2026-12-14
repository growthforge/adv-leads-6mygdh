import { buildContactHrefs } from '../data.js';
import { el, formatFollowUpDate, iconButton, svgIcon } from '../dom.js';

function contactAction(label, href, icon, className, leadName, external = false) {
  return el('a', {
    className: `contact-action ${className}`,
    attrs: {
      href, 'aria-label': `${label} ${leadName}`,
      target: external ? '_blank' : null,
      rel: external ? 'noopener noreferrer' : null
    }
  }, [svgIcon(icon), el('span', { text: label })]);
}

function emailText(item) {
  const wrap = el('div', { className: 'email-wrap' });
  const subject = el('p', { className: 'email-subject', text: `Subject: ${item.title}` });
  const body = el('div', { className: 'email-body is-collapsed', text: item.text });
  wrap.append(subject, body);
  requestAnimationFrame(() => {
    if (body.scrollHeight <= body.clientHeight + 2) return;
    const toggle = el('button', { className: 'email-toggle', text: 'Read full email', attrs: { type: 'button', 'aria-expanded': 'false' } });
    toggle.addEventListener('click', () => {
      const expanded = body.classList.toggle('is-collapsed') === false;
      toggle.textContent = expanded ? 'Show less' : 'Read full email';
      toggle.setAttribute('aria-expanded', String(expanded));
    });
    wrap.append(toggle);
  });
  return wrap;
}

function timelineEvent(item) {
  const event = el('li', { className: `timeline-event timeline-${item.kind}`, attrs: { 'data-kind': item.kind } });
  const icon = el('span', { className: 'timeline-icon', attrs: { 'aria-hidden': 'true' } }, [svgIcon(item.kind)]);
  const content = el('div', { className: 'timeline-content' });
  const when = `${item.day}${item.time ? `, ${item.time}` : ''}`;
  content.append(el('div', { className: 'event-meta' }, [
    el('span', { className: 'event-channel', text: item.channel }),
    el('span', { className: 'event-date', text: when })
  ]));
  if (item.kind === 'email_out' || item.kind === 'email_in') {
    content.append(emailText(item));
  } else {
    content.append(el('h3', { className: 'event-title', text: item.title }), el('p', { className: 'event-text', text: item.text }));
  }
  event.append(icon, content);
  return event;
}

export function mountLead(container, { onBack, onSettings, onToggle, onNote }) {
  let state;
  const root = el('section', { className: 'lead-detail view detail-view' });

  const show = (nextState) => {
    state = nextState;
    const { lead } = state;
    root.replaceChildren();
    const header = el('header', { className: 'app-header detail-header' });
    const inner = el('div', { className: 'header-inner' });
    const back = el('button', { className: 'back-button', attrs: { type: 'button', 'aria-label': 'Back to all leads' } }, [svgIcon('back'), el('span', { text: 'Back' })]);
    back.addEventListener('click', onBack);
    const settings = iconButton('Open settings', 'settings', () => onSettings(), 'icon-button settings-button');
    inner.append(back, el('span', { className: 'detail-header-title', text: 'Atelier Leads' }), settings);
    header.append(inner);

    const content = el('article', { className: 'detail-content', attrs: { 'aria-labelledby': 'detail-name' } });
    content.append(el('h1', { className: 'detail-name', text: lead.name, attrs: { id: 'detail-name' } }));
    content.append(el('p', { className: 'lead-metadata', text: `${lead.source} · Came in ${lead.came} · ${lead.cat_label}` }));
    if (lead.in_hl === false) content.append(el('p', { className: 'not-hl', text: 'Not in HighLevel' }));
    content.append(el('section', { className: 'jake-summary' }, [
      el('p', { className: 'eyebrow', text: 'What Jake said' }),
      el('p', { className: 'summary-text', text: lead.status })
    ]));

    const hrefs = buildContactHrefs(lead);
    const actions = el('nav', { className: 'contact-actions', attrs: { 'aria-label': `Contact ${lead.name}` } });
    if (hrefs.tel) actions.append(contactAction('Call', hrefs.tel, 'phone', 'action-call', lead.name));
    if (hrefs.whatsapp) actions.append(contactAction('WhatsApp', hrefs.whatsapp, 'whatsapp', 'action-whatsapp', lead.name, true));
    if (hrefs.mailto) actions.append(contactAction('Email', hrefs.mailto, 'mail', 'action-email', lead.name));
    content.append(actions);
    if (lead.phone_bad) content.append(el('p', { className: 'phone-warning', text: 'Calls to this number were logged as “wrong number”.' }));

    content.append(el('section', { className: 'detail-section asked-section' }, [
      el('h2', { className: 'section-heading', text: 'What they asked' }),
      el('p', { className: 'section-copy', text: lead.ask })
    ]));
    const pending = el('section', { className: 'detail-section pending-section' }, [el('h2', { className: 'section-heading', text: 'Waiting on' })]);
    if (lead.pending.length) {
      const list = el('ul', { className: 'pending-list' });
      for (const item of lead.pending) list.append(el('li', { text: item }));
      pending.append(list);
    } else {
      pending.append(el('p', { className: 'section-copy', text: 'Nothing outstanding.' }));
    }
    content.append(pending);
    content.append(el('section', { className: 'next-step' }, [
      el('p', { className: 'eyebrow', text: 'Suggested next step for you' }),
      el('p', { className: 'next-step-copy', text: lead.next })
    ]));

    const timelineSection = el('section', { className: 'detail-section timeline-section' }, [el('h2', { className: 'section-heading', text: 'What has been said' })]);
    if (lead.timeline.length) {
      const timeline = el('ol', { className: 'timeline' });
      for (const item of lead.timeline) timeline.append(timelineEvent(item));
      timelineSection.append(timeline);
    } else {
      timelineSection.append(el('p', { className: 'section-copy', text: 'No activity recorded.' }));
    }
    content.append(timelineSection);

    const follow = el('section', { className: 'follow-up-section' }, [el('h2', { className: 'section-heading', text: 'Your follow-up' })]);
    const followedText = state.followUp.done ? `Followed up ${formatFollowUpDate(state.followUp.at)}`.trim() : 'Mark followed up';
    const toggle = el('button', { className: `follow-up-toggle${state.followUp.done ? ' is-done' : ''}`, attrs: { type: 'button', 'aria-pressed': String(state.followUp.done) } }, [svgIcon('follow'), el('span', { text: followedText })]);
    toggle.addEventListener('click', () => onToggle(!state.followUp.done));
    const noteLabel = el('label', { className: 'note-label', text: 'Private note (optional)', attrs: { for: 'follow-up-note' } });
    const note = el('textarea', { className: 'follow-up-note', attrs: { id: 'follow-up-note', placeholder: 'Add a note for yourself', autocomplete: 'off', spellcheck: 'true' } });
    note.value = state.followUp.note;
    const saveStatus = el('p', {
      className: 'note-save-status',
      text: state.persistent ? 'Your tick and note are saved on this phone only.' : 'Your ticks and notes stay while this page is open on this phone. They are not saved after you close it.',
      attrs: { role: 'status' }
    });
    note.addEventListener('input', () => {
      const updated = onNote(note.value);
      if (updated) state.followUp = updated;
      saveStatus.textContent = state.persistent ? 'Note saved on this phone only.' : 'This note is not saved after you close the page.';
    });
    follow.append(toggle, noteLabel, note, saveStatus);
    content.append(follow);

    const footnote = el('footer', { className: 'detail-footnote' }, [
      el('div', { className: 'footnote-row' }, [el('span', { className: 'footnote-label', text: 'Shows' }), el('p', { text: state.footnote.shows })]),
      el('div', { className: 'footnote-row' }, [el('span', { className: 'footnote-label', text: 'May miss' }), el('p', { text: state.footnote.missing })])
    ]);
    content.append(footnote);
    root.append(header, content);
    container.replaceChildren(root);
  };

  return { show, element: root, setPersistent(value) {
    state.persistent = value;
    if (!value) {
      const status = root.querySelector('.note-save-status');
      if (status) status.textContent = 'Your ticks and notes stay while this page is open on this phone. They are not saved after you close it.';
    }
  }, destroy() {} };
}
