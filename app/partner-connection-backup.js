import { getCode, parseCode } from './partner-crypto.js';
import {expiredKey} from './partner-auto-sharing.js';

const keys = Object.freeze({
  publisher: 'loom-partner-publisher-v1',
  reader: 'loom-partner-reader-v1',
});

export function validateConnection(value, role) {
  if (!Object.hasOwn(keys, role) || value?.version !== 1 || value.role !== role) {
    throw new Error('This is not a backup for this kind of partner connection.');
  }
  const connection = parseCode(value.code);
  if (!connection || (role === 'publisher' && !/^[A-Za-z0-9_-]{43}$/u.test(value.owner ?? ''))) {
    throw new Error('The saved partner connection is incomplete.');
  }
  return { version: 1, role, code: getCode(connection), ...(role === 'publisher' ? { owner: value.owner } : {}) };
}

export function readPartnerConnection(storage, role) {
  const raw = storage.getItem(keys[role]);
  if (!raw) return null;
  try {
    if (role === 'reader') return validateConnection({ version: 1, role, code: raw }, role);
    const connection = JSON.parse(raw);
    return validateConnection({ version: 1, role, code: getCode(connection), owner: connection.owner }, role);
  } catch {
    return null;
  }
}

// Expired or revoked codes are never restored. A different connection on this
// device must be explicitly disconnected before another can take its place.
export async function restorePartnerConnection(storage, value, role, verifyActive, stillActive) {
  const checked = validateConnection(value, role);
  const matches = local => !(role==='publisher'&&storage.getItem(expiredKey))&&
    (!local || (local.code === checked.code && local.owner === checked.owner));
  if (!matches(readPartnerConnection(storage, role))) {
    throw new Error('Disconnect the current partner connection before restoring a different one.');
  }
  await verifyActive(parseCode(checked.code));
  stillActive?.();
  if (!matches(readPartnerConnection(storage, role))) {
    throw new Error('The connection on this device changed. Nothing was restored.');
  }
  if(role==='publisher'&&readPartnerConnection(storage,role))return;
  storage.setItem(keys[role], role === 'reader' ? checked.code :
    JSON.stringify({...parseCode(checked.code), owner: checked.owner, resumeOnly: true}));
}
