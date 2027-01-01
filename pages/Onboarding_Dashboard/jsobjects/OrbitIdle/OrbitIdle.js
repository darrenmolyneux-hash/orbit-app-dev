export default {
  IDLE_MS: 900000,
  start: async () => {
    if (appsmith.mode === 'EDIT') return;
    const last = Number(appsmith.store.orbitLastActive || 0);
    if (!appsmith.store.userEmail) { await this.lock(''); return; }
    if (!last || Date.now() - last > this.IDLE_MS) { await this.lock('You were signed out after 15 minutes of inactivity. Enter your password to continue.'); return; }
    await storeValue('orbitLastActive', Date.now());
    setInterval(() => { this.check(); }, 30000, 'orbitIdle');
  },
  touch: async () => {
    if (appsmith.store.userEmail) await storeValue('orbitLastActive', Date.now());
  },
  check: async () => {
    const last = Number(appsmith.store.orbitLastActive || 0);
    if (!appsmith.store.userEmail || Date.now() - last > this.IDLE_MS) {
      clearInterval('orbitIdle');
      await this.lock(appsmith.store.userEmail ? 'You were signed out after 15 minutes of inactivity. Enter your password to continue.' : '');
    }
  },
  lock: async (msg) => {
    await removeValue('userEmail');
    await removeValue('userName');
    await removeValue('userRole');
    await removeValue('userId');
    await storeValue('loginErrorMessage', msg || '');
    navigateTo('Login_Page', {}, 'SAME_WINDOW');
  }
}