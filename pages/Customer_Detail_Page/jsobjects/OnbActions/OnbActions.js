export default {
  sync: async (silent) => {
  try {
    const t = await qry_onb_tracker.run();
    const b = typeof t === 'string' ? JSON.parse(t) : t;
    if (!b || !b.ok) throw new Error((b && b.error) || 'The onboarding tracker did not respond');
    await qry_onb_sync.run({ data: { onboarding: b.onboarding, activity: b.activity, surveys: b.surveys, dial: b.dial } });
    await qry_onb_status.run();
    if (!silent) await storeValue('onbMsg', { at: Date.now(), text: 'Synced from the onboarding tracker.' });
  } catch (e) {
    await storeValue('onbMsg', { at: Date.now(), err: true, text: 'Sync failed: ' + String((e && e.message) || e).replace(/key=[A-Za-z0-9]+/g, 'key=…').replace(/https?:\/\/\S+/g, '[onboarding app]') });
  }
},
  pageLoad: async () => { await this.sync(true); },
  call: async () => {
  const p = (OnboardingWidget.model.req || {});
  try {
    const r = await qry_onb_call.run({ action: p.action, data: p.data });
    const b = typeof r === 'string' ? JSON.parse(r) : r;
    if (!b || !b.ok) throw new Error((b && b.error) || 'The onboarding app did not respond');
    if (b.token) await qry_onb_link.run({ kind: 'record', ref: b.token });
    await this.sync(true);
    const msg = p.action === 'start' ? 'Onboarding sent to ' + (b.to || p.data.email) + '.' : p.action === 'survey' ? 'Site survey sent to ' + (b.to || p.data.email) + '.' : p.action === 'dial' ? 'DIAL link sent.' : 'Site survey for ' + (p.data.site || 'the site') + ' sent.';
    await storeValue('onbMsg', { at: Date.now(), text: msg });
  } catch (e) {
    await storeValue('onbMsg', { at: Date.now(), err: true, text: String((e && e.message) || e).replace(/key=[A-Za-z0-9]+/g, 'key=…').replace(/https?:\/\/\S+/g, '[onboarding app]') });
  }
},
  link: async () => {
  const p = (OnboardingWidget.model.req || {});
  try {
    await qry_onb_link.run({ kind: p.kind, ref: p.ref, siteId: p.siteId || '' });
    await qry_onb_status.run(); await qry_get_customer.run();
    await storeValue('onbMsg', { at: Date.now(), text: 'Linked.' });
  } catch (e) {
    await storeValue('onbMsg', { at: Date.now(), err: true, text: 'Could not link: ' + String((e && e.message) || e).replace(/key=[A-Za-z0-9]+/g, 'key=…').replace(/https?:\/\/\S+/g, '[onboarding app]') });
  }
}
}