export default {
  IDLE_MS: 900000,
  ssoEmail: () => {
    const em = (appsmith.user && appsmith.user.email) || '';
    return em && em !== 'anonymousUser' && em.indexOf('@') > 0 ? em.toLowerCase() : '';
  },
  deviceId: async () => {
    let id = appsmith.store.orbitDeviceId;
    if (!id) {
      id = 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
      await storeValue('orbitDeviceId', id, true);
    }
    return id;
  },
  publicIp: async () => {
    if (appsmith.store.orbitIp && Date.now() - Number(appsmith.store.orbitIpAt || 0) < 3600000) return appsmith.store.orbitIp;
    try {
      const r = await fetch('https://api.ipify.org?format=json');
      const j = await r.json();
      await storeValue('orbitIp', j.ip || '');
      await storeValue('orbitIpAt', Date.now());
      return j.ip || '';
    } catch (e) {
      return '';
    }
  },
  logEvent: async (event, email, detail, devInfo) => {
  try {
    const info = devInfo && devInfo.ua ? devInfo : (Custom1.model && Custom1.model.deviceInfo && Custom1.model.deviceInfo.ua ? Custom1.model.deviceInfo : (appsmith.store.orbitDeviceInfo || ({})));
    if (info && info.ua && (!appsmith.store.orbitDeviceInfo || appsmith.store.orbitDeviceInfo.ua !== info.ua)) await storeValue('orbitDeviceInfo', info, true);
    await qry_log_login_event.run({
      device_id: await AuthActions.deviceId(),
      ua: info.ua || '',
      ip: await AuthActions.publicIp(),
      email: email || '',
      google: AuthActions.ssoEmail(),
      event: event,
      detail: detail || ''
    });
  } catch (e) {}
},
  clearSession: async () => {
    await removeValue('userEmail');
    await removeValue('userName');
    await removeValue('userRole');
    await removeValue('userId');
    await removeValue('requirePasswordChange');
  },
  ssoLogin: async () => {
    const em = this.ssoEmail();
    await storeValue('ssoEmail', em);
    if (appsmith.mode === 'EDIT') return;
    const lastUser = appsmith.store.orbitLastUser || '';
    if (lastUser && appsmith.store.userEmail === '') {
      await this.logEvent('sign_out', lastUser);
      await removeValue('userEmail');
    } else if (lastUser && !appsmith.store.userEmail && String(appsmith.store.loginErrorMessage || '').indexOf('inactivity') >= 0 && appsmith.store.idleLoggedFor !== appsmith.store.orbitLastActive) {
      await this.logEvent('idle_lock', lastUser);
      await storeValue('idleLoggedFor', appsmith.store.orbitLastActive);
    }
    const last = Number(appsmith.store.orbitLastActive || 0);
    const same = appsmith.store.userEmail && (!em || String(appsmith.store.userEmail).toLowerCase() === em);
    if (same && !appsmith.store.requirePasswordChange && Date.now() - last < this.IDLE_MS) {
      navigateTo('Home', {}, 'SAME_WINDOW');
      return;
    }
    if (appsmith.store.userEmail) await this.clearSession();
  },
  checkAuth: () => {
    const em = this.ssoEmail();
    if (!appsmith.store.userEmail || (em && String(appsmith.store.userEmail).toLowerCase() !== em)) {
      navigateTo('Login_Page', {}, 'SAME_WINDOW');
    }
  },
  onLoginSubmit: async () => {
  const devInfo = (Custom1.model && Custom1.model.deviceInfo) || null;
  try {
    const typed = String(Custom1.model.loginEmail || '').trim();
    const em = AuthActions.ssoEmail();
    if (em && typed && typed.toLowerCase() !== em) {
      await storeValue('loginErrorMessage', 'You are signed in to Google as ' + em + '. Use the Orbit password for that account.');
      return;
    }
    const email = em || typed;
    const password = Custom1.model.loginPassword;
    const loginRows = await qry_get_login_user.run({
      email: email
    });
    const user = loginRows && loginRows[0];
    if (!user) {
      await AuthActions.logEvent('no_account', email);
      await storeValue('loginErrorMessage', 'No Orbit account found for ' + email + '. Ask an admin to add you in Admin → Users.');
      return;
    }
    if (!user.is_active) {
      await AuthActions.logEvent('inactive_account', email);
      await storeValue('loginErrorMessage', 'Your account has been deactivated. Contact your administrator.');
      return;
    }
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const minsLeft = Math.ceil((new Date(user.locked_until) - new Date()) / 60000);
      await AuthActions.logEvent('locked_out', email, 'Tried while locked');
      await storeValue('loginErrorMessage', 'Account locked after too many wrong passwords. Try again in ' + minsLeft + ' minute(s), or ask an admin to reset it.');
      return;
    }
    if (!user.password_hash) {
      await storeValue('loginErrorMessage', 'This account has no password set. Ask an admin to reset it.');
      return;
    }
    const pwRows = await qry_verify_password.run({
      email: email,
      password: password
    });
    const verified = pwRows && pwRows[0];
    if (!verified) {
      const failRows = await qry_record_failed_login.run({
        email: email
      });
      const f = failRows && failRows[0] || ({});
      const nowLocked = f.locked_until && new Date(f.locked_until) > new Date();
      await AuthActions.logEvent(nowLocked ? 'locked_out' : 'failed_password', email, 'Attempt ' + (f.failed_login_attempts || '?'));
      if (nowLocked) {
        await storeValue('loginErrorMessage', 'Too many wrong passwords. Your account is locked for 15 minutes.');
      } else {
        const left = Math.max(0, 5 - Number(f.failed_login_attempts || 0));
        await storeValue('loginErrorMessage', 'Incorrect password. ' + left + ' attempt(s) left before your account is locked for 15 minutes.');
      }
      return;
    }
    await storeValue('userLastLogin', user.last_login || null);
    await qry_record_successful_login.run({
      userId: user.user_id
    });
    await storeValue('loginErrorMessage', '');
    await storeValue('userEmail', user.email);
    await storeValue('userName', user.full_name);
    await storeValue('userRole', user.role);
    await storeValue('userId', user.user_id);
    await storeValue('orbitLastActive', Date.now());
    await storeValue('orbitLastUser', user.email);
    await AuthActions.logEvent('sign_in', user.email, '', devInfo);
    if (user.must_change_password) {
      await storeValue('requirePasswordChange', true);
      return;
    }
    navigateTo('Home', {}, 'SAME_WINDOW');
  } catch (err) {
    await storeValue('loginErrorMessage', 'Sign-in failed: ' + err.message);
  }
},
  onSetNewPassword: async () => {
    try {
      const newPassword = Custom1.model.newPassword;
      const userId = appsmith.store.userId;
      await qry_set_new_password.run({ userId: Number(userId), newPassword: newPassword, mustChange: false });
      await storeValue('changePwErrorMessage', '');
      await storeValue('requirePasswordChange', false);
      await storeValue('orbitLastActive', Date.now());
      await this.logEvent('password_changed', appsmith.store.userEmail);
      showAlert('Password updated', 'success');
      navigateTo('Home', {}, 'SAME_WINDOW');
    } catch (err) {
      await storeValue('changePwErrorMessage', 'Failed to set password: ' + err.message);
    }
  }
}