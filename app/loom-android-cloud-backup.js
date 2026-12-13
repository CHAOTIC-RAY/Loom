/** The packaged app receives only account labels and encrypted backup envelopes. */
export function createAndroidCloudBackupClient(bridge = globalThis.LoomBackupNative) {
  if (typeof bridge?.postMessage !== 'function' || typeof bridge?.addEventListener !== 'function') return null;
  let seq = 0;
  const pending = new Map(), accountListeners = new Set();
  const client = {
    project: null, currentUser: null,
    async load(resumeUid) { applyAccount(await invoke('status', {resumeUid})); },
    async signIn() { applyAccount(await invoke('signIn')); },
    async idToken(uid) {
      try { return (await invoke('aiToken', {uid}))?.token??null; }
      catch(error) {
        if(error.code!=='native/account-changed')throw error;
        await client.load();
        return null;
      }
    },
    async signOut() { applyAccount(await invoke('signOut')); },
    rememberAutomaticSession(uid) { return invoke('rememberAutomaticSession', {uid}); },
    forgetAutomaticSession() { return invoke('forgetAutomaticSession'); },
    rememberAi(uid) { return invoke('aiRemember', {uid}); },
    forgetAi() { return invoke('aiForget'); },
    watchAccount(callback) { accountListeners.add(callback); return ()=>accountListeners.delete(callback); },
    read(role) { return invoke('read', {role, uid: client.currentUser?.uid}); },
    write(role, uid, expectedSalt, envelope) { return invoke(envelope ? 'write' : 'delete', {role, uid, expectedSalt, envelope}); },
  };
  function applyAccount(state) {
    if (typeof state?.project !== 'string' || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/u.test(state.project)) {
      throw Object.assign(new Error(), {code: 'native/config'});
    }
    if (client.project && client.project !== state.project) throw Object.assign(new Error(), {code: 'native/config'});
    client.project = state.project;
    client.currentUser = typeof state.uid === 'string' && state.uid.length <= 128 && state.uid
      ? {uid:state.uid, email:typeof state.email === 'string' ? state.email : null}
      : null;
    for(const callback of accountListeners) callback(client.currentUser?.uid??null);
  }
  bridge.addEventListener('message', event => {
    let data;
    try {
      if (typeof event.data !== 'string' || event.data.length > 1_100_000) return;
      data = JSON.parse(event.data);
    } catch { return; }
    const request = pending.get(data?.id);
    if (!request) return;
    pending.delete(data.id);
    clearTimeout(request.timer);
    if (data.ok === true) request.resolve(data.value);
    else request.reject(Object.assign(new Error(), {code: String(data.code || 'native/failed')}));
  });
  function invoke(op, values = {}) {
    return new Promise((resolve, reject) => {
      const id = 'backup-' + (++seq);
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(Object.assign(new Error(), {code: 'unavailable'}));
      }, 120_000);
      pending.set(id, {resolve, reject, timer});
      try { bridge.postMessage(JSON.stringify({id, op, ...values})); }
      catch {
        clearTimeout(timer); pending.delete(id);
        reject(Object.assign(new Error(), {code:'native/failed'}));
      }
    });
  }
  return client;
}
