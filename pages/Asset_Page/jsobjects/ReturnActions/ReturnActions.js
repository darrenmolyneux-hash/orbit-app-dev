export default {
  open: async () => {
  await storeValue('returnErr', null);
  await storeValue('returnView', null);
  await storeValue('returnMode', 'new');
  await qry_asset_sale_info.run();
  showModal('Return_Modal');
},
  view: async (id) => {
  await storeValue('returnErr', null);
  await storeValue('returnMode', 'view');
  const list = (qry_asset_returns.data?.[0]?.r) || [];
  await storeValue('returnView', id || (list[0] && list[0].return_id) || null);
  showModal('Return_Modal');
},
  close: () => {
  storeValue('returnErr', null);
  closeModal('Return_Modal');
},
  submit: async () => {
  const req = ReturnWidget.model && ReturnWidget.model.req || ({});
  await storeValue('returnErr', null);
  try {
    const res = await qry_asset_return.run({
      p: Object.assign({}, req, {
        asset_id: Number(appsmith.URL.queryParams.asset_id),
        by: appsmith.store.userName || appsmith.user.name || ''
      })
    });
    const r = res && res[0] && res[0].r || ({});
    await qry_asset_returns.run();
    await storeValue('returnView', r.return_id);
    await qry_GetAssetById.run();
    Promise.all([qry_asset_notes.run(), qry_asset_history.run(), qry_grade_form.run()]).catch(() => {});
    showAlert('Return ' + (r.return_ref || '') + ' logged – asset unlocked', 'success');
  } catch (e) {
    const msg = String(qry_asset_return.data && qry_asset_return.data.pluginErrorDetails && qry_asset_return.data.pluginErrorDetails.downstreamErrorMessage || e && e.message || e).replace(/^ERROR:\s*/, '').replace(/\s*Where:[\s\S]*$/, '');
    await storeValue('returnErr', {
      msg,
      at: Date.now()
    });
  }
},
  openComplete: async () => {
  await storeValue('returnErr', null);
  await qry_asset_returns.run();
  const list = (qry_asset_returns.data?.[0]?.r) || [];
  const open = list.find(r => r.status === 'open');
  if (!open) { showAlert('No open repair return on this asset', 'warning'); return; }
  await storeValue('returnView', open.return_id);
  await storeValue('returnMode', 'complete');
  showModal('Return_Modal');
},
  complete: async () => {
  const req = (ReturnWidget.model && ReturnWidget.model.req) || {};
  await storeValue('returnErr', null);
  try {
    const res = await qry_return_complete.run({ p: Object.assign({}, req, {
      return_id: appsmith.store.returnView,
      by: appsmith.store.userName || appsmith.user.name || ''
    }) });
    const r = (res && res[0] && res[0].r) || {};
    await qry_asset_returns.run();
    await storeValue('returnMode', 'view');
    await qry_GetAssetById.run();
    Promise.all([qry_asset_notes.run(), qry_asset_history.run(), qry_grade_form.run()]).catch(() => {});
    showAlert('Repaired and sent back – ' + (r.return_ref || '') + ' closed, asset locked as sold', 'success');
  } catch (e) {
    const msg = String((qry_return_complete.data && qry_return_complete.data.pluginErrorDetails && qry_return_complete.data.pluginErrorDetails.downstreamErrorMessage) || (e && e.message) || e).replace(/^ERROR:\s*/, '').replace(/\s*Where:[\s\S]*$/, '');
    await storeValue('returnErr', { msg, at: Date.now() });
  }
}
}