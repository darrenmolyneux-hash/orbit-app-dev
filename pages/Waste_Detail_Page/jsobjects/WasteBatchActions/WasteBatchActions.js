export default {
  load: async () => { await storeValue('wb_busy', 'load'); try { await qry_wb_view.run(); } catch (e) { await storeValue('wb_msg', { at: Date.now(), err: true, text: 'Could not load batches: ' + String((e && e.message) || e).replace(/^[\s\S]*?ERROR:\s*/, '').replace(/\s*(Where|CONTEXT):[\s\S]*$/, '') }); } await storeValue('wb_busy', ''); },
  act: async () => {
  const p = (WasteBatchesWidget.model || {}).wbReq || {};
  if (!p.action) return;
  await storeValue('wb_busy', p.action);
  try {
    const r = ((await qry_wb_action.run({ p: p }))[0] || {}).r || {};
    const t = { create: 'Batch ' + r.ref + ' created with ' + r.pallets + ' pallet(s).', add: 'Added to ' + r.ref + '.', remove: 'Pallet removed from ' + r.ref + '.', update: r.ref + ' saved.', delete: 'Batch ' + r.ref + ' deleted. Its pallets are back in the ready list.', collect: r.ref + ' marked as collected – ' + r.pallets + ' pallet(s) now collected.' }[p.action] || 'Done.';
    await storeValue('wb_msg', { at: Date.now(), err: false, text: t, ok: p.action });
    await qry_wb_view.run();
    if (p.action === 'collect' || p.action === 'create' || p.action === 'delete') { try { await WastePaging.reload(); } catch (e) {} }
  } catch (e) { await storeValue('wb_msg', { at: Date.now(), err: true, text: String((e && e.message) || e).replace(/^[\s\S]*?ERROR:\s*/, '').replace(/\s*(Where|CONTEXT):[\s\S]*$/, '') }); }
  await storeValue('wb_busy', '');
}
}