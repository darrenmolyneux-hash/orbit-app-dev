export default {
  say: async (text, err) => {
  await storeValue('ck_msg', {
    at: Date.now(),
    text: text,
    err: !!err
  });
},
  advance: async () => {
  const STAGES = ['Booked', 'Collected', 'Received', 'Booking In', 'All Assets Booked', 'Processing/Pricing', 'Complete'];
  const current = (qry_collection_get.data[0] || ({})).status;
  const i = STAGES.indexOf(current);
  const next = i >= 0 && i < STAGES.length - 1 ? STAGES[i + 1] : null;
  if (!next) {
    showAlert('Could not work out the next status', 'error');
    return;
  }
  const ck = (qry_checks_get.data && qry_checks_get.data[0] && qry_checks_get.data[0].c) || {};
  if (next === 'Received' && !ck.received_at) { showAlert('Record the receipt first: fill in "Record receipt at MBH" in Completion checks below.', 'warning'); await this.say('Record the receipt here: who received the load and the count.', true); await qry_collection_get.run(); return; }
  await storeValue('newStatus', next);
  try {
    await qry_collection_status_update.run();
    showAlert('Status updated to ' + next, 'success');
  } catch (e) {
    const m = String(e && e.message || e).replace(/^[\s\S]*?(Compliance: |Not authorised|Give a reason|Say who)/, '$1').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, '');
    showAlert(m.indexOf('Compliance:') === 0 ? m.replace('Compliance: ', '') + ' See Completion checks below.' : 'Failed to update status – ' + m, 'error');
  }
  await qry_collection_get.run();
  await qry_checks_get.run();
  try {
    await qry_collection_notes_get.run();
  } catch (e) {}
},
  openAsset: async () => {
  const id = ((ChecksWidget.model || ({})).req || ({})).assetId;
  if (id) navigateTo('Asset_Page', {
    asset_id: id
  }, 'SAME_WINDOW');
},
  signoff: async () => {
  const r = (ChecksWidget.model || ({})).req || ({});
  try {
    await qry_checks_signoff.run({
      kind: r.kind,
      reason: r.reason
    });
    await ChecksActions.say('Sign-off recorded on the audit trail.');
  } catch (e) {
    await ChecksActions.say(String(e && e.message || e).replace(/^[\s\S]*?(Compliance: |Not authorised|Give a reason|Say who)/, '$1').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, ''), true);
  }
  await qry_checks_get.run();
  try {
    await qry_collection_notes_get.run();
  } catch (e) {}
},
  deadline: async () => {
  const r = (ChecksWidget.model || ({})).req || ({});
  try {
    await qry_checks_deadline.run({
      date: r.date || '',
      reason: r.reason || ''
    });
    await ChecksActions.say(r.date ? 'Customer-agreed deadline saved.' : 'Customer-agreed deadline removed.');
  } catch (e) {
    await ChecksActions.say(String(e && e.message || e).replace(/^[\s\S]*?(Compliance: |Not authorised|Give a reason|Say who)/, '$1').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, ''), true);
  }
  await qry_checks_get.run();
  try {
    await qry_collection_notes_get.run();
  } catch (e) {}
},
  receive: async () => {
  const r = (ChecksWidget.model || {}).req || {};
  try {
    const x = ((await qry_checks_receive.run({ p: r }))[0] || {}).r || {};
    const diff = r.method === 'items' && x.expected > 0 && Number(r.count) !== x.expected;
    await this.say('Receipt recorded – status is now Received.' + (diff ? ' Count differs from expected (' + x.expected + '); book-in will confirm the final figure.' : ''), diff);
  } catch (e) { await this.say(String((e && e.message) || e).replace(/^[\s\S]*?(Compliance: |Enter |Say why|This collection|Collection not)/, '$1').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, ''), true); }
  await qry_collection_get.run(); await qry_checks_get.run(); try { await qry_collection_notes_get.run(); } catch (e) {}
}
}