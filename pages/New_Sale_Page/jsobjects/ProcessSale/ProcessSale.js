export default {
  busy: false,
  run: async function () {
  if (qry_bulk_sell.isLoading || ProcessSale.busy) return;
  const platform = appsmith.store.selectedPlatform;
  if (!platform) { showAlert('Please select a sale platform before processing', 'warning'); return; }
  const items = appsmith.store.saleList || [];
  if (items.length === 0) { showAlert('No items in sale', 'warning'); return; }
  ProcessSale.busy = true;
  try {
    const res = await qry_bulk_sell.run({ p: {
      platform: platform,
      order_ref: (Custom2.model && Custom2.model.orderRef) || '',
      items: items.map(i => ({ asset_id: i.asset_id, price: i.sell_price })),
      by: appsmith.store.userName || appsmith.user.name || '',
      email: appsmith.store.userEmail || appsmith.user.email || ''
    } });
    const r = (res && res[0] && res[0].r) || {};
    await storeValue('saleList', []);
    await storeValue('selectedPlatform', '');
    showAlert('Sale processed: ' + r.sale_ref + ' (' + r.items + ' item' + (r.items === 1 ? '' : 's') + ')', 'success');
    navigateTo('SaleDetails', { sale_id: r.sale_id });
    return r.sale_ref;
  } catch (e) {
    const msg = String((qry_bulk_sell.data && qry_bulk_sell.data.pluginErrorDetails && qry_bulk_sell.data.pluginErrorDetails.downstreamErrorMessage) || (e && e.message) || e).replace(/^ERROR:\s*/, '').replace(/\s*Where:[\s\S]*$/, '');
    showAlert('Sale not processed – nothing was saved. ' + msg, 'error');
  } finally {
    ProcessSale.busy = false;
  }
}
}