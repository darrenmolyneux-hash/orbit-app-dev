export default {
  sync: async () => {
  try {
    const t = await qry_onb_tracker.run(); const b = typeof t === 'string' ? JSON.parse(t) : t;
    if (!b || !b.ok) throw new Error((b && b.error) || 'The onboarding tracker did not respond');
    await qry_onb_sync.run({ data: { onboarding: b.onboarding, activity: b.activity, surveys: b.surveys, dial: b.dial } });
    await Promise.all([qry_onb_dash.run(), qry_onb_unlinked.run()]);
    await storeValue('onbDashMsg', { at: Date.now(), text: 'Synced from the onboarding tracker.' });
  } catch (e) { await storeValue('onbDashMsg', { at: Date.now(), err: true, text: 'Sync failed: ' + String((e && e.message) || e) }); }
},
  open: () => { navigateTo('Customer_Detail_Page', { customer_id: Custom2.model.openId }, 'SAME_WINDOW'); }
}