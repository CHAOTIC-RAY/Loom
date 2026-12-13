// Coordinates one opt-in, device-local unlock with the existing encrypted backup protocol.
const sameAccount = (client, config) =>
  client?.project === config.project && client.currentUser?.uid === config.uid;
const conflict = () => Object.assign(new Error(), {code:'backup/conflict'});
const inactive = () => Object.assign(new Error(), {code:'backup/inactive'});
const different = () => Object.assign(new Error(), {code:'backup/different'});
const lockName = 'loom-private-cloud-backup-v1';
function ordered(value) {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, ordered(value[key])]));
  return value;
}

export function createAutomaticBackup({read, replace, load, encrypt, decrypt,
  locks = globalThis.navigator?.locks, canRun = () => true, id = () => crypto.randomUUID(), now = Date.now} = {}) {
  const supported = typeof locks?.request === 'function';
  const exclusive = fn => locks.request(lockName, fn);
  let timer, running, again = false;
  const listeners = new Set();
  let status = '';
  const notify = message => {
    status = message;
    listeners.forEach(listener => listener(message));
  };
  async function enable({account, key, active, expectedExistingSalt}) {
    if (!supported) throw inactive();
    return exclusive(async () => {
      const {config, revision, journal} = await read(true);
      if (config || !journal || !active()) throw inactive();
      const client = await load();
      if (!sameAccount(client, account) || !active()) throw inactive();
      let envelope = await client.read();
      if (expectedExistingSalt!==undefined && envelope?.salt!==expectedExistingSalt) throw conflict();
      if (envelope) {
        const previous = await decrypt(envelope, key, account);
        if (JSON.stringify(ordered(previous)) !== JSON.stringify(ordered(journal))) throw different();
      } else {
        envelope = await encrypt(journal, key, account);
        if (!sameAccount(client, account) || !active()) throw inactive();
        await client.write(undefined, account.uid, null, envelope);
      }
      if (!sameAccount(client, account) || !active()) throw inactive();
      const enabled = await replace(undefined, {
        id:id(), project:account.project, uid:account.uid, key, salt:envelope.salt,
        revision, confirmedAt:now(), blocked:false
      },revision);
      if (!enabled) throw inactive();
      notify('Automatic backups are on. Your encrypted copy is up to date.');
    });
  }

  async function adopt({account,key,envelope,revision,active}) {
    if (!supported) return false;
    return exclusive(async () => {
      const {config,journal,revision:latest}=await read(true);
      const client=await load();
      if (config || !journal || latest!==revision || !active() || !sameAccount(client,account)) return false;
      const current=await client.read();
      if (!active() || !sameAccount(client,account) || current?.salt!==envelope.salt || current?.iv!==envelope.iv) return false;
      return replace(undefined, {id:id(),project:account.project,uid:account.uid,key,salt:envelope.salt,
        revision,confirmedAt:now(),blocked:false},revision);
    });
  }

  async function sync() {
    if (!supported || !canRun()) return;
    if (running) { again = true; return running; }
    running = exclusive(async () => {
      const {config, revision, journal} = await read(true);
      if (!config || !journal || config.blocked || !canRun()) return;
      const client = await load();
      if (!sameAccount(client, config)) {
        notify('Automatic backups are paused. Sign in with the Google account you used to set them up.');
        return;
      }
      if (revision === config.revision) {
        notify('Last automatic backup: ' + new Date(config.confirmedAt).toLocaleString() + '.');
        return;
      }
      notify('Saving an encrypted backup.');
      try {
        const envelope = await encrypt(journal, config.key, config);
        const {config:current} = await read(false);
        if (current?.id !== config.id || current?.salt !== config.salt || !sameAccount(client, config) || !canRun()) return;
        const fresh=await read(true);
        if (!fresh.journal || fresh.revision!==revision || fresh.config?.id!==config.id || !canRun()) {again=true;return;}
        await client.write(undefined, config.uid, config.salt, envelope);
        if (await replace(config, {...config, revision, salt:envelope.salt, confirmedAt:now()})) {
          notify('Last automatic backup: ' + new Date(now()).toLocaleString() + '.');
        }
      } catch (error) {
        if (error?.code === 'backup/conflict') {
          if (await replace(config, {...config, blocked:true})) {
            notify('Automatic backups are paused because the cloud copy changed. Check the latest backup before turning them on again.');
          }
        } else {
          notify('Automatic backup didn’t finish. Your entries are saved on this device.');
        }
      }
    }).catch(() => notify('Automatic backup is unavailable. Your entries stay on this device.'));
    try { await running; }
    finally {
      running = null;
      if (again) { again = false; queue(); }
    }
  }
  function queue(delay=1500) {
    if (!supported) return;
    clearTimeout(timer);
    timer = setTimeout(() => { void sync(); }, delay);
  }
  async function disable() {
    clearTimeout(timer);
    return exclusive(async () => {
      const {config} = await read(false);
      if (config && !(await replace(config, undefined))) throw conflict();
      notify('');
    });
  }

  return {supported, adopt, enable, disable, sync, queue, read,
    get status() { return status; },
    watch(listener) { listeners.add(listener); return () => listeners.delete(listener); }};
}
