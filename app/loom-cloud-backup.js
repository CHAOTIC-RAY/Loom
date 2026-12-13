import { createAndroidCloudBackupClient } from './loom-android-cloud-backup.js';
import { backupSummary, parseBackup } from './backup.js';
import { validateConnection } from './partner-connection-backup.js';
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
export class CloudBackupError extends Error {}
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
function additionalData(project, uid, role) {
  if (typeof project !== 'string' || typeof uid !== 'string' || !project || !uid) {
    fail('Sign in again before using a cloud backup.');
  }
  return encoder.encode(JSON.stringify(['loom-cloud-backup', version, project, uid, ...(role ? ['partner-connection', role] : [])]));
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
export async function encryptCloudBackup(journal, passphrase, { project, uid, role }) {
  const checked = role ? validateConnection(journal, role) : parseBackup(JSON.stringify(journal));
  const raw = encoder.encode(JSON.stringify(checked));
  try {
    if (raw.byteLength > maxBytes) {
      fail('This journal is too large for cloud backup. Use the local JSON backup instead.');
    }
    const extra = additionalData(project, uid, role);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt, 'encrypt');
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: extra, tagLength: 128 }, key, raw
    );
    return { version, salt: b64(salt), iv: b64(iv), ciphertext: b64(new Uint8Array(encrypted)) };
  } finally { raw.fill(0); }
}
export async function decryptCloudBackup(envelope, passphrase, { project, uid, role }) {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) || envelope.version !== version ||
      Object.keys(envelope).some(k => !['version','salt','iv','ciphertext','updatedAt'].includes(k))) {
    fail('This cloud backup has an unsupported format.');
  }
  const salt = unb64(envelope.salt, 24), iv = unb64(envelope.iv, 16);
  const ciphertext = unb64(envelope.ciphertext, maxCipherChars);
  if (salt.byteLength !== 16 || iv.byteLength !== 12 || ciphertext.byteLength <= 16 ||
      ciphertext.byteLength > maxBytes + 16) fail('This cloud backup has an unsupported format.');
  const extra = additionalData(project, uid, role);
  const key = await deriveKey(passphrase, salt, 'decrypt');
  let raw;
  try { raw = new Uint8Array(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: extra, tagLength: 128 }, key, ciphertext
  )); }
  catch { fail('The passphrase does not match, or this backup could not be verified. Nothing was restored.'); }
  try { return role ? validateConnection(JSON.parse(decoder.decode(raw)), role) : parseBackup(decoder.decode(raw)); }
  finally { raw.fill(0); }
}

const validConfig = c => typeof c?.projectId === 'string' && /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/u.test(c.projectId) &&
  c.authDomain === c.projectId + '.firebaseapp.com' &&
  typeof c.apiKey === 'string' && /^AIza[A-Za-z0-9_-]{30,40}$/u.test(c.apiKey) &&
  typeof c.appId === 'string' && /^1:\d+:web:[a-f0-9]{8,}$/iu.test(c.appId);
export function cloudBackupSupported(){
  const bridge = globalThis.LoomBackupNative;
  const configured = globalThis.LoomAndroid
    ? typeof bridge?.postMessage === 'function' && typeof bridge?.addEventListener === 'function'
    : validConfig(loomFirebaseConfig);
  return Boolean(configured && globalThis.isSecureContext && globalThis.crypto?.subtle);
}
function loadClient() {
  if (!loading && globalThis.LoomAndroid) {
    const native = createAndroidCloudBackupClient();
    if (!native) return Promise.reject(Object.assign(new Error(), {code:'native/config'}));
    loading = native.load().then(() => (client = native)).catch(error => { loading = undefined; throw error; });
  }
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
    client = {
      project: loomFirebaseConfig.projectId,
      get currentUser() { return auth.currentUser; },
      async idToken() { return auth.currentUser?.getIdToken()??null; },
      async signIn() {
        const provider = new accounts.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await accounts.signInWithPopup(auth, provider);
      },
      signOut() { return accounts.signOut(auth); },
      async read(role) {
        const snap = await store.getDocFromServer(dataRef({store,database}, auth.currentUser?.uid, role));
        return snap.exists() ? snap.data() : undefined;
      },
      write(role, uid, expectedSalt, encrypted) {
        return store.runTransaction(database, async tx => {
          if (auth.currentUser?.uid !== uid) fail('The backup account changed.');
          const ref = dataRef({store,database}, uid, role);
          const current = await tx.get(ref);
          if (auth.currentUser?.uid !== uid) fail('The backup account changed.');
          if ((current.exists() ? current.data().salt : null) !== expectedSalt) {
            throw Object.assign(new Error(), {code:'backup/conflict'});
          }
          if (!encrypted) tx.delete(ref);
          else tx.set(ref, { ...encrypted, updatedAt:store.serverTimestamp() });
        });
      },
    };
    return client;
  }).catch(error => {
    loading = undefined;
    throw error;
  });
  return loading;
}
let googleAiLoading;
export async function prepareGoogleAiAccount(){
 if(globalThis.LoomAndroid){
  const session=await loadClient();
  await session.load();
  return {
   uid:()=>session.currentUser?.uid??null,signIn:()=>session.signIn(),
   token:uid=>session.idToken(uid),remember:uid=>session.rememberAi(uid),
   forget:()=>session.forgetAi(),signOut:()=>session.signOut(),
   watch:callback=>session.watchAccount(callback),
  };
 }
 // A separate Firebase app keeps backup-only sign-ins entirely in memory.
 if(!googleAiLoading)googleAiLoading=Promise.all([
  import(sdkUrl+'firebase-app.js'),import(sdkUrl+'firebase-auth.js'),
 ]).then(async ([apps,accounts])=>{
  const name='loom-shared-ai';
  const app=apps.getApps().find(candidate=>candidate.name===name)??apps.initializeApp(loomFirebaseConfig,name);
  const auth=accounts.initializeAuth(app,{
   persistence:[accounts.browserLocalPersistence,accounts.inMemoryPersistence],
   popupRedirectResolver:accounts.browserPopupRedirectResolver,
  });
  await auth.authStateReady();
  const uid=()=>auth.currentUser?.uid??null;
  const signOut=()=>accounts.signOut(auth);
  return {
   uid,signOut,forget:signOut,
   watch:callback=>accounts.onAuthStateChanged(auth,user=>callback(user?.uid??null)),
   async signIn(){
    await accounts.setPersistence(auth,accounts.inMemoryPersistence);
    const provider=new accounts.GoogleAuthProvider();
    provider.setCustomParameters({prompt:'select_account'});
    await accounts.signInWithPopup(auth,provider);
   },
   async remember(expected){
    if(uid()!==expected)throw new Error('Google account changed');
    await accounts.setPersistence(auth,accounts.browserLocalPersistence);
    if(uid()!==expected)throw new Error('Google account changed');
   },
   async token(expected){
    const user=auth.currentUser;
    if(!user||user.uid!==expected)return null;
    const token=await user.getIdToken();
    return auth.currentUser===user?token:null;
   },
  };
 }).catch(error=>{googleAiLoading=undefined;throw error;});
 return googleAiLoading;
}
function cloudError(error) {
  if (error instanceof CloudBackupError || error?.message?.startsWith('Invalid Loom backup:')) {
    return error.message;
  }
  switch (error?.code) {
    case 'native/config': return 'This Android build is not configured for Google backup.';
    case 'native/no-credential': return 'No Google account is available for this app. Check that Google Play services and an eligible account are available.';
    case 'native/cancelled': return 'Sign-in was cancelled.';
    case 'native/busy': return 'A backup request is already running. Check the backup again before making changes.';
    case 'backup/conflict': return 'The cloud backup changed on another device. Check the latest backup and try again.';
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
function dataRef(c, uid, role) {
  const path = ['loomCloudBackups', uid];
  if (role) path.push('loomCloudBackups', role);
  return c.store.doc(c.database, ...path);
}

/**
 * This settings section does not start Firebase until the user asks for it.
 * getJournal returns validated local data; restoreJournal commits one already validated snapshot.
 */
export function createCloudBackupSettings({ getJournal, restoreJournal, saveLocalBackup, role, walkthrough = false, restoreOnly = false, onSaved, active = () => true } = {}) {
  if (role && role !== 'publisher' && role !== 'reader') throw new Error('Unknown backup role');
  const label = role ? 'Encrypted partner connection backup' : restoreOnly ? 'Restore an encrypted backup' : 'Encrypted cloud backup';
  const section = element('section', null, 'stack');
  section.setAttribute('aria-label', label);
  const body = element('div', null, 'stack');
  const status = element('p', null, 'muted');
  status.setAttribute('role', 'status');
  section.append(element('h3', label), body, status);
  const native = Boolean(globalThis.LoomAndroid);
  if (!cloudBackupSupported() ||
      typeof getJournal !== 'function' || typeof restoreJournal !== 'function') {
    body.append(element('p', 'Cloud backup is not available here yet. Your journal stays on this device.', 'muted'));
    return section;
  }

  const connected = () => section.isConnected && active();
  let loaded = Boolean(client), busy = false, known = false, saved, task, choice;
  function say(text) { status.textContent = text; }
  function toggleControls(disabled) {
    for (const control of body.querySelectorAll('input,button')) control.disabled = disabled;
  }
  function account() {
    const uid = client?.currentUser?.uid;
    if (!uid) fail('Sign in again before using a cloud backup.');
    return { uid, project: client.project, role };
  }
  function stillActive(uid) {
    if (!connected() || client.currentUser?.uid !== uid) {
      fail('The backup screen closed or the account changed.');
    }
  }
  async function refresh() {
    const { uid } = account();
    known = false;
    const envelope = await client.read(role);
    stillActive(uid);
    saved = envelope || undefined;
    known = true;
  }
  async function run(doing, operation) {
    if (busy) return;
    busy = true; toggleControls(true); say(doing);
    try { say(await operation() || ''); }
    catch (error) { say(cloudError(error)); }
    finally {
      busy = false;
      if (connected()) render();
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
  const chooseGoogleAccount = () => run('Waiting for Google sign-in…', async () => {
    await client.signIn();
    if (!connected()) return;
    saved = task = choice = undefined;
    await refresh();
    return 'Signed in for this session.';
  });
  async function mutateBackup(acct, action, encrypted) {
    stillActive(acct.uid);
    try {
      await client.write(role, acct.uid, saved?.salt ?? null, action === 'delete' ? null : encrypted);
    } catch (error) {
      if (error?.code === 'backup/conflict') known = false;
      throw error;
    }
  }

  function render() {
    body.replaceChildren();
    if (!loaded) {
      body.append(element('p', restoreOnly ? 'Use the Google account you backed up with. Signing in won’t change your journal.' : role ? 'Save only the connection, not either journal or any shared updates. This is optional and never automatic.' : 'This is optional. Set up Google to store an encrypted copy you can restore on another device. Loom never backs up automatically.', 'muted'));
      body.append(button(restoreOnly ? 'Prepare Google sign-in' : 'Set up Google backup', () => run(restoreOnly ? 'Preparing Google sign-in…' : 'Opening backup settings…', async () => {
        await loadClient();
        loaded = true;
        if (client.currentUser && connected()) await refresh();
      })));
      return;
    }
    if (!client.currentUser) {
      body.append(element('p', restoreOnly
        ? 'Use the same Google account. To restore an existing backup, you’ll also need your backup passphrase.'
        : 'Google signs you in only. Choose a separate passphrase for the backup itself.', 'muted'));
      body.append(button('Continue with Google', chooseGoogleAccount,'primary'));
      return;
    }

    const email = client.currentUser?.email;
    body.append(element('p', email ? 'Signed in as ' + email : 'Signed in with Google.', 'muted'));
    if (!known) {
      body.append(button('Check cloud backup', () => run('Looking for your backup…', refresh)));
    } else if (!task) {
      const time = typeof saved?.updatedAt === 'number' ? new Date(saved.updatedAt) : saved?.updatedAt?.toDate?.();
      body.append(element('p', saved ? 'One encrypted backup saved' + (time ? ' on ' + time.toLocaleString() : '') + '.'
        : restoreOnly ? 'No encrypted backup was found for this account. You can try another account, keep setting up Loom, or reconnect with your partner’s code.' : 'No encrypted backup is saved yet.', 'muted'));
      if (!restoreOnly && (!saved || !walkthrough))body.append(button(saved ? 'Replace cloud backup' : 'Make an encrypted backup', () => lockedTask('save')));
      if (saved) {
        body.append(button('Open backup to restore', () => lockedTask('decrypt')));
        if(!restoreOnly && !walkthrough)body.append(button('Delete cloud backup', () => lockedTask('delete')));
      }
    } else if (task === 'save' || task === 'decrypt') {
      const saving = task === 'save';
      const pass = passwordField(saving ? 'Separate backup passphrase' : 'Your backup passphrase', native ? 'off' : saving ? 'new-password' : 'off');
      const confirm = saving ? passwordField('Confirm backup passphrase', native ? 'off' : 'new-password') : null;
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
              const value = await getJournal();
              if (!value && role) fail('There is no active partner connection on this device to save.');
              const encrypted = await encryptCloudBackup(value, phrase, acct);
              stillActive(acct.uid);
              say('Saving only the encrypted backup…');
              await mutateBackup(acct, 'save', encrypted);
              task = undefined;
              await refresh();
              onSaved?.();
              return 'Encrypted backup saved.';
            }
            // Re-read the current cloud copy instead of restoring a stale one.
            await refresh();
            if (!saved) { task = undefined; fail('There is no cloud backup to restore.'); }
            const journal = await decryptCloudBackup(saved, phrase, acct);
            stillActive(acct.uid);
            choice = { uid: acct.uid, journal };
            task = 'restore';
            return role ? 'Connection decrypted. Review it before restoring.' : 'Backup decrypted. Review it before replacing your local journal.';
          } finally { phrase = ''; }
        });
      });
      body.append(form);
    } else if (task === 'restore' && choice) {
      body.append(element('p', role ? 'This backup contains only a partner connection.' : backupSummary(choice.journal)),
        element('p', role ? 'Loom checks that this connection is still active. Neither journal changes.' : 'Restoring replaces this device’s journal and settings. It does not merge entries.', 'muted'));
      if (typeof saveLocalBackup === 'function') body.append(button('Save current journal first', saveLocalBackup));
      body.append(button(role ? 'Restore partner connection' : 'Replace this device’s journal', () => run('Restoring your journal…', async () => {
        if (!choice) return;
        stillActive(choice.uid);
        const {uid, journal} = choice;
        const checked = role ? validateConnection(journal, role) : parseBackup(JSON.stringify(journal));
        await restoreJournal(checked, () => stillActive(uid));
        task = choice = undefined;
        return role ? 'Partner connection restored.' : 'Cloud backup restored to this device.';
      }), 'primary'), cancel());
    } else if (task === 'delete') {
      body.append(element('p', role ? 'This deletes only the encrypted cloud copy. It does not disconnect the devices or change either journal.' : 'This permanently deletes only the encrypted Firebase copy. It does not delete your local journal.', 'muted'),
        button('Confirm cloud backup deletion', () => run('Deleting the cloud copy…', async () => {
          const acct = account();
          await mutateBackup(acct, 'delete');
          saved = task = choice = undefined;
          return 'Cloud backup deleted. Your local journal is unchanged.';
        }), 'danger'), cancel());
    }
    if(restoreOnly){
      if(!task)body.append(button('Use a different Google account', chooseGoogleAccount));
      return;
    }
    body.append(button('Sign out of Google backup', () => run('Signing out…', async () => {
      await client.signOut();
      known = false;
      saved = task = choice = undefined;
      return 'Signed out. Your local journal is unchanged.';
    })));
  }
  render();
  if (walkthrough && !loaded) {
    queueMicrotask(() => { if (connected()) body.querySelector('button')?.click(); });
  } else if (loaded && client.currentUser) {
    queueMicrotask(() => { if (connected()) void run('Looking for your backup…', refresh); });
  }
  return section;
}
