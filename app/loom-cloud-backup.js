import { backupSummary, parseBackup } from './backup.js';
import { loomFirebaseConfig } from './loom-firebase-config.js';

// v1 is fixed: PBKDF2 SHA-256, 600,000 iterations, AES-GCM 256-bit key, 128-bit tag.
const version = 1;
const maxBytes = 720 * 1024;
const maxCipherChars = 4 * Math.ceil((maxBytes + 16) / 3);
const sdkUrl = 'https://www.gstatic.com/firebasejs/13.4.0/';
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
let client;
let loading;
class CloudBackupError extends Error {}
const fail = message => { throw new CloudBackupError(message); };

function b64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}
function unb64(value, max) {
  if (typeof value !== 'string' || !value || value.length > max || value.length % 4 ||
      /[^A-Za-z0-9+/=]/u.test(value)) fail('This cloud backup has an unsupported format.');
  let bytes;
  try { bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0)); }
  catch { fail('This cloud backup has an unsupported format.'); }
  if (b64(bytes) !== value) fail('This cloud backup has an unsupported format.');
  return bytes;
}
function additionalData(project, uid) {
  if (typeof project !== 'string' || typeof uid !== 'string' || !project || !uid) {
    fail('Sign in again before using a cloud backup.');
  }
  return encoder.encode(JSON.stringify(['loom-cloud-backup', version, project, uid]));
}
async function deriveKey(passphrase, salt, usage) {
  if (typeof passphrase !== 'string' || passphrase.trim().length < 16 || passphrase.length > 256) {
    fail('Use a separate backup passphrase between 16 and 256 characters.');
  }
  const secret = encoder.encode(passphrase);
  try {
    const material = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600_000 }, material,
      { name: 'AES-GCM', length: 256 }, false, [usage]
    );
  } finally { secret.fill(0); }
}
export async function encryptCloudBackup(journal, passphrase, { project, uid }) {
  const checked = parseBackup(JSON.stringify(journal));
  const raw = encoder.encode(JSON.stringify(checked));
  try {
    if (raw.byteLength > maxBytes) {
      fail('This journal is too large for cloud backup. Use the local JSON backup instead.');
    }
    const extra = additionalData(project, uid);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt, 'encrypt');
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: extra, tagLength: 128 }, key, raw
    );
    return { version, salt: b64(salt), iv: b64(iv), ciphertext: b64(new Uint8Array(encrypted)) };
  } finally { raw.fill(0); }
}
export async function decryptCloudBackup(envelope, passphrase, { project, uid }) {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) || envelope.version !== version ||
      Object.keys(envelope).some(k => !['version','salt','iv','ciphertext','updatedAt'].includes(k))) {
    fail('This cloud backup has an unsupported format.');
  }
  const salt = unb64(envelope.salt, 24), iv = unb64(envelope.iv, 16);
  const ciphertext = unb64(envelope.ciphertext, maxCipherChars);
  if (salt.byteLength !== 16 || iv.byteLength !== 12 || ciphertext.byteLength <= 16 ||
      ciphertext.byteLength > maxBytes + 16) fail('This cloud backup has an unsupported format.');
  const extra = additionalData(project, uid);
  const key = await deriveKey(passphrase, salt, 'decrypt');
  let raw;
  try { raw = new Uint8Array(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: extra, tagLength: 128 }, key, ciphertext
  )); }
  catch { fail('The passphrase does not match, or this backup could not be verified. Nothing was restored.'); }
  try { return parseBackup(decoder.decode(raw)); }
  finally { raw.fill(0); }
}

const validConfig = c => typeof c?.projectId === 'string' && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/u.test(c.projectId) &&
  c.authDomain === c.projectId + '.firebaseapp.com' &&
  typeof c.apiKey === 'string' && /^AIza[A-Za-z0-9_-]{30,40}$/u.test(c.apiKey) &&
  typeof c.appId === 'string' && /^1:\d+:web:[a-f0-9]{8,}$/iu.test(c.appId);
function loadClient() {
  if (!loading) loading = Promise.all([
    import(sdkUrl + 'firebase-app.js'),
    import(sdkUrl + 'firebase-auth.js'),
    import(sdkUrl + 'firebase-firestore.js'),
  ]).then(([apps, accounts, store]) => {
    const app = apps.initializeApp(loomFirebaseConfig, 'loom-encrypted-backup');
    const auth = accounts.initializeAuth(app, {
      persistence: accounts.inMemoryPersistence,
      popupRedirectResolver: accounts.browserPopupRedirectResolver,
    });
    const database = store.initializeFirestore(app, { localCache: store.memoryLocalCache() });
    client = { auth, accounts, store, database };
    return client;
  }).catch(error => {
    loading = undefined;
    throw error;
  });
  return loading;
}
function cloudError(error) {
  if (error instanceof CloudBackupError || error?.message?.startsWith('Invalid Loom backup:')) {
    return error.message;
  }
  switch (error?.code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request': return 'Sign-in was cancelled.';
    case 'auth/popup-blocked': return 'Allow pop-ups for Loom and try Google sign-in again.';
    case 'auth/unauthorized-domain': return 'This Loom address is not enabled for Google sign-in.';
    case 'auth/network-request-failed':
    case 'unavailable': return 'Cloud backup is offline or temporarily unavailable. Your local journal is unchanged.';
    default: return 'Cloud backup could not finish. Try again when you’re online.';
  }
}

function element(tag, text, cls) {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (cls) result.className = cls;
  return result;
}
function button(text, run, cls = 'quiet') {
  const result = element('button', text, cls);
  result.type = 'button';
  result.addEventListener('click', run);
  return result;
}
function passwordField(text, autofill) {
  const label = element('label', null, 'field');
  const input = element('input');
  Object.assign(input, { type:'password', minLength:16, maxLength:256, autocomplete:autofill, required:true });
  label.append(element('span', text), input);
  return { label, input };
}
function dataRef(c, uid) {
  return c.store.doc(c.database, 'loomCloudBackups', uid);
}

/**
 * This settings section does not start Firebase until the user asks for it.
 * getJournal returns validated local data; restoreJournal commits one already validated snapshot.
 */
export function createCloudBackupSettings({ getJournal, restoreJournal, saveLocalBackup } = {}) {
  const section = element('section', null, 'stack');
  section.setAttribute('aria-label', 'Encrypted cloud backup');
  const body = element('div', null, 'stack');
  const status = element('p', null, 'muted');
  status.setAttribute('role', 'status');
  section.append(element('h3', 'Encrypted cloud backup'), body, status);
  if (globalThis.LoomAndroid) {
    body.append(element('p', 'Google backup is available in the web app only. You can still export a local backup here.', 'muted'));
    return section;
  }
  if (!validConfig(loomFirebaseConfig) || !globalThis.isSecureContext || !globalThis.crypto?.subtle ||
      typeof getJournal !== 'function' || typeof restoreJournal !== 'function') {
    body.append(element('p', 'Cloud backup is not available here yet. Your journal stays on this device.', 'muted'));
    return section;
  }

  let loaded = Boolean(client), busy = false, known = false, saved, task, choice;
  function say(text) { status.textContent = text; }
  function toggleControls(disabled) {
    for (const control of body.querySelectorAll('input,button')) control.disabled = disabled;
  }
  function account() {
    const uid = client?.auth.currentUser?.uid;
    if (!uid) fail('Sign in again before using a cloud backup.');
    return { uid, project: loomFirebaseConfig.projectId, ref: dataRef(client, uid) };
  }
  function stillActive(uid) {
    if (!section.isConnected || client.auth.currentUser?.uid !== uid) {
      fail('The backup screen closed or the account changed.');
    }
  }
  async function refresh() {
    const { uid, ref } = account();
    known = false;
    const snap = await client.store.getDocFromServer(ref);
    stillActive(uid);
    saved = snap.exists() ? snap.data() : undefined;
    known = true;
  }
  async function run(doing, operation) {
    if (busy) return;
    busy = true; toggleControls(true); say(doing);
    try { say(await operation() || ''); }
    catch (error) { say(cloudError(error)); }
    finally {
      busy = false;
      if (section.isConnected) render();
    }
  }
  function lockedTask(next) {
    task = next;
    choice = undefined;
    say('');
    render();
    body.querySelector('input,button')?.focus();
  }
  const cancel = () => button('Cancel', () => lockedTask(undefined));
  function mutateBackup(acct, action, encrypted) {
    return client.store.runTransaction(client.database, async tx => {
      stillActive(acct.uid);
      const current = await tx.get(acct.ref);
      stillActive(acct.uid);
      // Avoid replacing or deleting an unseen backup that arrived from another device.
      if (current.exists() !== Boolean(saved) || (saved && current.data().salt !== saved.salt)) {
        known = false;
        fail('The cloud backup changed on another device. Check the latest backup and try again.');
      }
      if (action === 'delete') tx.delete(acct.ref);
      else tx.set(acct.ref, { ...encrypted, updatedAt: client.store.serverTimestamp() });
    });
  }

  function render() {
    body.replaceChildren();
    if (!loaded) {
      body.append(element('p', 'This is optional. Set up Google to store an encrypted copy you can restore on another device. Loom never backs up automatically.', 'muted'));
      body.append(button('Set up Google backup', () => run('Opening backup settings…', async () => {
        await loadClient();
        loaded = true;
        if (client.auth.currentUser && section.isConnected) await refresh();
      })));
      return;
    }
    if (!client.auth.currentUser) {
      body.append(element('p', 'Google signs you in only. Choose a separate passphrase for the backup itself.', 'muted'));
      body.append(button('Continue with Google', () => run('Waiting for Google sign-in…', async () => {
        const provider = new client.accounts.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await client.accounts.signInWithPopup(client.auth, provider);
        if (!section.isConnected) return;
        await refresh();
        return 'Signed in for this session.';
      }),'primary'));
      return;
    }

    const email = client.auth.currentUser?.email;
    body.append(element('p', email ? 'Signed in as ' + email : 'Signed in with Google.', 'muted'));
    if (!known) {
      body.append(button('Check cloud backup', () => run('Looking for your backup…', refresh)));
    } else if (!task) {
      const time = saved?.updatedAt?.toDate?.();
      body.append(element('p', saved ? 'One encrypted backup saved' + (time ? ' on ' + time.toLocaleString() : '') + '.'
        : 'No encrypted backup is saved yet.', 'muted'));
      body.append(button(saved ? 'Replace cloud backup' : 'Make an encrypted backup', () => lockedTask('save')));
      if (saved) {
        body.append(button('Open backup to restore', () => lockedTask('decrypt')),
          button('Delete cloud backup', () => lockedTask('delete')));
      }
    } else if (task === 'save' || task === 'decrypt') {
      const saving = task === 'save';
      const pass = passwordField(saving ? 'Separate backup passphrase' : 'Your backup passphrase', saving ? 'new-password' : 'off');
      const confirm = saving ? passwordField('Confirm backup passphrase', 'new-password') : null;
      const form = element('form', null, 'stack');
      const action = element('button', saving ? (saved ? 'Encrypt and replace backup' : 'Encrypt and save backup') : 'Decrypt locally and review', 'primary');
      action.type = 'submit';
      form.append(pass.label);
      if (confirm) form.append(confirm.label);
      form.append(element('p', saving
        ? (saved ? 'This replaces the previous cloud copy. ' : '') + 'Use at least four randomly chosen words you can keep safe. If you lose this passphrase, Loom and Google cannot recover the backup.'
        : 'Nothing changes on this device until you review and confirm the restore.', 'muted'), action, cancel());
      form.addEventListener('submit', event => {
        event.preventDefault();
        if (busy) return;
        let phrase = pass.input.value;
        const matches = !confirm || phrase === confirm.input.value;
        pass.input.value = '';
        if (confirm) confirm.input.value = '';
        if (!matches) { say('The passphrases do not match.'); pass.input.focus(); return; }
        void run(saving ? 'Encrypting on this device…' : 'Decrypting on this device…', async () => {
          try {
            const acct = account();
            if (saving) {
              const encrypted = await encryptCloudBackup(await getJournal(), phrase, acct);
              stillActive(acct.uid);
              say('Saving only the encrypted backup…');
              await mutateBackup(acct, 'save', encrypted);
              task = undefined;
              await refresh();
              return 'Encrypted backup saved.';
            }
            // Re-read the current cloud copy instead of restoring a stale one.
            await refresh();
            if (!saved) { task = undefined; fail('There is no cloud backup to restore.'); }
            const journal = await decryptCloudBackup(saved, phrase, acct);
            stillActive(acct.uid);
            choice = { uid: acct.uid, journal };
            task = 'restore';
            return 'Backup decrypted. Review it before replacing your local journal.';
          } finally { phrase = ''; }
        });
      });
      body.append(form);
    } else if (task === 'restore' && choice) {
      body.append(element('p', backupSummary(choice.journal)),
        element('p', 'Restoring replaces this device’s journal and settings. It does not merge entries.', 'muted'));
      if (typeof saveLocalBackup === 'function') body.append(button('Save current journal first', saveLocalBackup));
      body.append(button('Replace this device’s journal', () => run('Restoring your journal…', async () => {
        if (!choice) return;
        stillActive(choice.uid);
        const checked = parseBackup(JSON.stringify(choice.journal));
        await restoreJournal(checked);
        task = choice = undefined;
        return 'Cloud backup restored to this device.';
      }), 'primary'), cancel());
    } else if (task === 'delete') {
      body.append(element('p', 'This permanently deletes only the encrypted Firebase copy. It does not delete your local journal.', 'muted'),
        button('Confirm cloud backup deletion', () => run('Deleting the cloud copy…', async () => {
          const acct = account();
          await mutateBackup(acct, 'delete');
          saved = task = choice = undefined;
          return 'Cloud backup deleted. Your local journal is unchanged.';
        }), 'danger'), cancel());
    }
    body.append(button('Sign out of Google backup', () => run('Signing out…', async () => {
      await client.accounts.signOut(client.auth);
      known = false;
      saved = task = choice = undefined;
      return 'Signed out. Your local journal is unchanged.';
    })));
  }
  render();
  if (loaded && client.auth.currentUser) {
    queueMicrotask(() => { if (section.isConnected) void run('Looking for your backup…', refresh); });
  }
  return section;
}
