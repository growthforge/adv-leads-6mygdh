const STORAGE_KEY = 'atelier-leads.follow-ups.v1';
const EMPTY = Object.freeze({ done: false, note: '', at: null });

function copyEntry(entry) {
  return { done: entry.done, note: entry.note, at: entry.at };
}

export class FollowUpStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.map = {};
    this.persistent = true;
    this.load();
  }

  load() {
    let raw;
    try {
      raw = this.storage?.getItem(STORAGE_KEY) ?? null;
    } catch {
      this.persistent = false;
      return;
    }
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new TypeError('Invalid map');
      for (const [id, entry] of Object.entries(parsed)) {
        if (!entry || typeof entry !== 'object' || typeof entry.done !== 'boolean' || typeof entry.note !== 'string' || !(typeof entry.at === 'string' || entry.at === null)) continue;
        this.map[id] = copyEntry(entry);
      }
    } catch {
      this.map = {};
    }
  }

  get all() {
    return Object.fromEntries(Object.entries(this.map).map(([id, entry]) => [id, copyEntry(entry)]));
  }

  get(id) {
    return this.map[id] ? copyEntry(this.map[id]) : copyEntry(EMPTY);
  }

  update(id, entry) {
    this.map[id] = copyEntry(entry);
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.map));
    } catch {
      this.persistent = false;
    }
    return copyEntry(entry);
  }

  setDone(id, done, at) {
    const current = this.get(id);
    const nextAt = done ? (at ?? current.at ?? new Date().toISOString()) : null;
    return this.update(id, { ...current, done: Boolean(done), at: nextAt });
  }

  setNote(id, note) {
    return this.update(id, { ...this.get(id), note: String(note) });
  }

  clear() {
    this.map = {};
    try {
      this.storage?.removeItem(STORAGE_KEY);
    } catch {
      this.persistent = false;
    }
  }
}
