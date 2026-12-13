import { createCloudBackupSettings, CloudBackupError } from './loom-cloud-backup.js';
import { readPartnerConnection, restorePartnerConnection } from './partner-connection-backup.js';
import { exchangeNativePartner } from './loom-partner-native.js';
import { decryptUpdate, parseCode } from './partner-crypto.js';

async function checkActive({ slot, key }) {
  if (globalThis.LoomAndroid) {
    const {status, data} = await exchangeNativePartner('read',slot);
    if (status === 404) throw new CloudBackupError('This connection has expired or was turned off.');
    if (status !== 200) throw new CloudBackupError('Could not verify this connection. Try again when you’re online.');
    if (data.snapshot) await decryptUpdate({slot,key},data.snapshot);
    return;
  }
  const response = await fetch('/api/partner-share', {
    method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error',
    signal: AbortSignal.timeout(9000), headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'read', slot }),
  });
  if (response.status === 404) throw new CloudBackupError('This connection has expired or was turned off.');
  if (!response.ok) throw new CloudBackupError('Could not verify this connection. Try again when you’re online.');
  const result = await response.json();
  if (result.snapshot) await decryptUpdate({ slot, key }, result.snapshot);
}

export function createPartnerBackupSettings(role) {
  let restored = false;
  const pane = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = role === 'publisher' ? 'Back up my sharing connection' : 'Back up or restore a received connection';
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'quiet';
  open.hidden = true;
  open.textContent = role === 'reader' ? 'Open partner view' : 'Refresh partner settings';
  open.onclick = () => { if (restored) location.reload(); };
  pane.append(summary);
  // Mount on demand so a second backup panel never opens an auth popup on its own.
  pane.addEventListener('toggle', () => {
    if (!pane.open || pane.children.length !== 1) return;
    pane.append(createPartnerBackupPanel(role, {onRestored:()=>{restored=true;open.hidden=false;}}),open);
  });
  return pane;
}

export function createPartnerBackupPanel(role, {walkthrough=false, restoreOnly=false, active, onNoBackup, onRestored}={}) {
  return createCloudBackupSettings({
      role, walkthrough, restoreOnly, active, onNoBackup,
      getJournal: async () => {
        const saved = readPartnerConnection(localStorage, role);
        if (saved) await checkActive(parseCode(saved.code));
        return saved;
      },
      restoreJournal: async (value, stillActive) => {
        try { await restorePartnerConnection(localStorage, value, role, checkActive, stillActive); }
        catch (e) {
          if (e instanceof CloudBackupError) throw e;
          // Surface explicit restore conflicts without returning provider or data details.
          if (/^(Disconnect the current partner connection|The connection on this device changed)/u.test(e.message)) {
            throw new CloudBackupError(e.message);
          }
          throw e;
        }
        onRestored?.();
      },
    });
}
