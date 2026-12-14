const CATEGORIES = [
  ['call', 'Call now'],
  ['wait', 'Waiting'],
  ['closed', 'Closed']
];
const TIMELINE_KINDS = new Set(['enquiry', 'call', 'email_out', 'email_in', 'note', 'record']);

export class DataError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'DataError';
    this.code = code;
  }
}

function decodeBase64(value, label) {
  if (typeof value !== 'string' || !value || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    throw new DataError('envelope', `Invalid ${label} encoding.`);
  }
  try {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    throw new DataError('envelope', `Invalid ${label} encoding.`);
  }
}

export function parseEnvelopeJson(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new DataError('envelope', 'The encrypted update has an invalid shape.');
  }
  if (value.v !== 1 || value.alg !== 'AES-256-GCM' || value.kdf !== 'PBKDF2-SHA256' || value.iter !== 600000) {
    throw new DataError('envelope', 'The encrypted update uses an unsupported format.');
  }
  if (typeof value.updated !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.updated)) {
    throw new DataError('envelope', 'The encrypted update has an invalid date.');
  }
  const saltBytes = decodeBase64(value.salt, 'salt');
  const iv = decodeBase64(value.iv, 'IV');
  const ct = decodeBase64(value.ct, 'ciphertext');
  if (saltBytes.length !== 16) throw new DataError('envelope', 'Invalid salt length.');
  if (iv.length !== 12) throw new DataError('envelope', 'Invalid IV length.');
  if (ct.length < 17) throw new DataError('envelope', 'Invalid ciphertext length.');
  return {
    v: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iter: 600000,
    salt: value.salt,
    iv,
    ct,
    updated: value.updated
  };
}

function requireString(value, label) {
  if (typeof value !== 'string') throw new DataError('payload', `Invalid ${label}.`);
}

export function validatePayload(value) {
  if (!value || typeof value !== 'object' || !value.meta || typeof value.meta !== 'object' || !Array.isArray(value.leads)) {
    throw new DataError('payload', 'The opened update has an invalid shape.');
  }
  requireString(value.meta.as_of, 'update label');
  if (!value.footnote || typeof value.footnote !== 'object') throw new DataError('payload', 'Invalid footnote.');
  requireString(value.footnote.shows, 'footnote');
  requireString(value.footnote.missing, 'footnote');
  for (const lead of value.leads) {
    if (!lead || typeof lead !== 'object') throw new DataError('payload', 'Invalid lead entry.');
    for (const field of ['id', 'name', 'cat', 'cat_label', 'source', 'came', 'ask', 'status', 'next', 'phone', 'phone_display', 'wa', 'email', 'last_contact', 'since']) {
      requireString(lead[field], `lead ${field}`);
    }
    if (!lead.id || !CATEGORIES.some(([category]) => category === lead.cat)) throw new DataError('payload', 'Invalid lead category or id.');
    if (!Array.isArray(lead.pending) || lead.pending.some((item) => typeof item !== 'string')) throw new DataError('payload', 'Invalid pending list.');
    if (!Array.isArray(lead.timeline)) throw new DataError('payload', 'Invalid timeline.');
    for (const item of lead.timeline) {
      if (!item || typeof item !== 'object') throw new DataError('payload', 'Invalid timeline item.');
      for (const field of ['day', 'time', 'channel', 'kind', 'title', 'text']) requireString(item[field], `timeline ${field}`);
      if (!TIMELINE_KINDS.has(item.kind)) throw new DataError('payload', 'Invalid timeline kind.');
    }
  }
  return value;
}

export async function fetchEnvelope(url = './data.json', fetchImpl = globalThis.fetch) {
  let response;
  try {
    response = await fetchImpl(url, { cache: 'no-cache', headers: { Accept: 'application/json' } });
  } catch {
    throw new DataError('offline', 'The update could not be reached.');
  }
  if (response.status === 404) throw new DataError('pending', 'The update is not ready.');
  if (!response.ok) throw new DataError('server', 'The update server returned an error.');
  let text;
  try {
    text = await response.text();
  } catch {
    throw new DataError('offline', 'The update could not be read.');
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new DataError('pending', 'The update is not ready.');
  }
  if (json && json.pending === true) throw new DataError('pending', 'The update is not ready.');
  const envelope = parseEnvelopeJson(json);
  return { envelope, source: response.headers.get('X-Atelier-Source') === 'offline-cache' ? 'offline-cache' : 'network' };
}

function searchText(value) {
  return value.normalize('NFKC').toLocaleLowerCase('en-GB');
}

export function groupLeads(leads, query = '') {
  const needle = searchText(String(query).trim());
  const filtered = needle ? leads.filter((lead) => searchText(`${lead.name}\n${lead.ask}`).includes(needle)) : [...leads];
  return CATEGORIES.map(([cat, label]) => {
    const matches = filtered.filter((lead) => lead.cat === cat);
    return { cat, label, count: matches.length, leads: matches };
  }).filter((group) => group.count > 0);
}

export function buildContactHrefs(lead) {
  const phone = typeof lead.phone === 'string' ? lead.phone.trim() : '';
  const wa = typeof lead.wa === 'string' ? lead.wa.replace(/\D/g, '') : '';
  const email = typeof lead.email === 'string' ? lead.email.trim() : '';
  return {
    tel: phone ? `tel:${phone}` : null,
    whatsapp: wa ? `https://wa.me/${wa}` : null,
    mailto: email ? `mailto:${email}` : null
  };
}
