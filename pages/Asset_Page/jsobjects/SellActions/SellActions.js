export default {
  cancel: () => {
  storeValue('sellErr', null);
  closeModal('Sell_Modal');
},
  sell: async () => {
  const req = SellWidget.model && SellWidget.model.req || ({});
  await storeValue('sellErr', null);
  try {
    const res = await qry_asset_sell.run({
      p: {
        asset_id: Number(appsmith.URL.queryParams.asset_id),
        platform: req.platform,
        price: req.price,
        order_ref: req.order_ref,
        buyer: req.buyer, fee: req.fee,
        by: appsmith.store.userName || appsmith.user.name || '',
        email: appsmith.store.userEmail || appsmith.user.email || ''
      }
    });
    const r = res && res[0] && res[0].r || ({});
    closeModal('Sell_Modal');
    await qry_GetAssetById.run();
    Promise.all([qry_asset_notes.run(), qry_asset_history.run(), qry_grade_form.run()]).catch(() => {});
    showAlert('Sold – asset locked. Invoice ' + (r.sale_ref || '') + ' created.', 'success');
  } catch (e) {
    const msg = String(qry_asset_sell.data && qry_asset_sell.data.pluginErrorDetails && qry_asset_sell.data.pluginErrorDetails.downstreamErrorMessage || e && e.message || e).replace(/^ERROR:\s*/, '').replace(/\s*Where:[\s\S]*$/, '');
    await storeValue('sellErr', {
      msg,
      at: Date.now()
    });
  }
},
  open: () => {
  storeValue('sellErr', null);
  showModal('Sell_Modal');
},
  viewInvoice: () => {
  const r = (qry_GetAssetById.data || [])[0] || ({});
  if (!r.sale_id) {
    showAlert('No sale linked to this asset', 'warning');
    return;
  }
  navigateTo('SaleDetails', {
    sale_id: r.sale_id
  }, 'SAME_WINDOW');
}
}