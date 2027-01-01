export default {
  send: async () => {
  if (CustodyActions.current()) return CustodyActions.refresh();
  await storeValue('cc_busy', 'send');
  try {
    const p = ((await qry_custody_payload.run())[0] || ({})).p;
    if (!p) throw new Error('Collection not found.');
    const b = CustodyActions.reply(await qry_onb_call.run({
      action: 'col_create',
      data: p
    }));
    await qry_custody_link.run({
      id: b.id,
      status: b.status || 'Booked'
    });
    await storeValue('cc_busy', '');
    await CustodyActions.refresh(true);
    await CustodyActions.say((b.existing ? 'Already in the collection app as ' : 'Sent to the collection app as ') + b.id + '.' + ((b.gaps || []).length ? ' Still to fill in there before the driver goes: ' + b.gaps.join(', ') + '.' : ''), (b.gaps || []).length > 0);
  } catch (e) {
    await storeValue('cc_busy', '');
    await CustodyActions.say('Could not send: ' + String(e && e.message || e).replace(/key=[A-Za-z0-9]+/g, 'key=…').replace(/https?:\/\/\S+/g, '[onboarding app]'), true);
  }
},
  reply: res => {
  const b = typeof res === 'string' ? JSON.parse(res) : res;
  if (!b || !b.ok) throw new Error(b && b.error === 'Unknown action' ? 'The onboarding app needs deploying again before Orbit can reach the collection app.' : b && b.error || 'No reply from the collection app');
  return b;
},
  say: async (text, err) => {
  await storeValue('cc_msg', {
    at: Date.now(),
    text: text,
    err: !!err
  });
},
  pageLoad: async () => {
  await storeValue('cc_msg', null);
  await storeValue('cc_busy', '');
  const r = await qry_custody_get.run();
  const cc = r && r[0] && r[0].cc;
  if (cc && (cc.app_status !== 'Received' || !cc.sigs || !cc.sigs.driver)) await CustodyActions.refresh(true);
},
  current: () => qry_custody_get.data && qry_custody_get.data[0] && qry_custody_get.data[0].cc || null,
  refresh: async silent => {
  const cc = CustodyActions.current();
  const cid = String(appsmith.URL.queryParams.collectionId || '');
  await storeValue('cc_busy', 'refresh');
  try {
    const b = CustodyActions.reply(await qry_onb_call.run({
      action: 'col_sync',
      data: cc ? {
        ids: [cc.app_id]
      } : {
        orbitIds: [cid]
      }
    }));
    if ((b.jobs || []).length) {
      await qry_custody_sync.run({
        p: {
          jobs: b.jobs
        }
      });
      if (!silent) await CustodyActions.say('Updated from the collection app.');
    } else if (!silent) await CustodyActions.say(cc ? 'This job was not found in the collection app.' : 'This collection is not in the collection app yet.', !!cc);
    await qry_custody_get.run();
    await qry_collection_get.run(); try { await qry_checks_get.run(); } catch (e) {}
    try {
      await qry_collection_notes_get.run();
    } catch (e) {}
  } catch (e) {
    if (!silent) await CustodyActions.say('Could not refresh: ' + String(e && e.message || e).replace(/key=[A-Za-z0-9]+/g, 'key=…').replace(/https?:\/\/\S+/g, '[onboarding app]'), true);
  }
  await storeValue('cc_busy', '');
}
}