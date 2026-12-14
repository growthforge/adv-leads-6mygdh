export async function deriveDecryptionKey(passcode, envelope) {
  if (typeof passcode !== 'string') throw new TypeError('Passcode must be a string.');
  const salt = Uint8Array.from(atob(envelope.salt), (character) => character.charCodeAt(0));
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passcode), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: envelope.iter },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
}

export async function decryptEnvelope(envelope, key) {
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: envelope.iv, tagLength: 128 }, key, envelope.ct);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(plaintext);
  return JSON.parse(text);
}
