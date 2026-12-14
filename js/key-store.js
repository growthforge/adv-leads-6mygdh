const DB_NAME = 'atelier-leads-keys-v1';
const STORE_NAME = 'keys';
const RECORD_ID = 'current';

export class KeyStoreError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'KeyStoreError';
    this.code = code;
  }
}

function validSalt(salt) {
  if (typeof salt !== 'string') return false;
  try {
    return atob(salt).length === 16;
  } catch {
    return false;
  }
}

function validateRecord(record) {
  const key = record?.key;
  const valid = key?.type === 'secret'
    && key?.algorithm?.name === 'AES-GCM'
    && key?.algorithm?.length === 256
    && key?.extractable === false
    && Array.isArray(key?.usages)
    && key.usages.length === 1
    && key.usages[0] === 'decrypt'
    && validSalt(record?.salt);
  if (!valid) throw new KeyStoreError('invalid', 'The remembered key is not valid for this app.');
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    let request;
    try {
      request = indexedDB.open(DB_NAME, 1);
    } catch {
      reject(new KeyStoreError('unavailable', 'Remembered-key storage is unavailable.'));
      return;
    }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new KeyStoreError('unavailable', 'Remembered-key storage could not be opened.'));
    request.onblocked = () => reject(new KeyStoreError('unavailable', 'Remembered-key storage is blocked.'));
  });
}

export async function loadKeyRecord() {
  let database;
  try {
    database = await openDatabase();
    const record = await new Promise((resolve, reject) => {
      const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(RECORD_ID);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(new KeyStoreError('unavailable', 'The remembered key could not be read.'));
    });
    if (!record) return null;
    validateRecord(record);
    return { key: record.key, salt: record.salt };
  } catch (error) {
    if (error instanceof KeyStoreError) throw error;
    throw new KeyStoreError('unavailable', 'The remembered key could not be read.');
  } finally {
    database?.close();
  }
}

export async function saveKeyRecord(record) {
  validateRecord(record);
  let database;
  try {
    database = await openDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put({ key: record.key, salt: record.salt }, RECORD_ID);
      transaction.oncomplete = resolve;
      transaction.onerror = transaction.onabort = () => reject(new KeyStoreError('unavailable', 'The key could not be remembered.'));
    });
  } finally {
    database?.close();
  }
}

export async function deleteKeyRecord() {
  let database;
  try {
    database = await openDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).delete(RECORD_ID);
      transaction.oncomplete = resolve;
      transaction.onerror = transaction.onabort = () => reject(new KeyStoreError('unavailable', 'The remembered key could not be deleted.'));
    });
  } finally {
    database?.close();
  }
}

export async function requestPersistentStorage(storage = globalThis.navigator?.storage) {
  if (!storage || typeof storage.persisted !== 'function' || typeof storage.persist !== 'function') return null;
  try {
    if (await storage.persisted()) return true;
    return Boolean(await storage.persist());
  } catch {
    return null;
  }
}
