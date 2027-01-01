export default {
  build: async () => {
  const kind = ((ReportWidget.model || {}).req || {}).kind || 'final';
  try { const r = ((await qry_report_get.run())[0] || {}).r; await storeValue('rp', { at: Date.now(), kind: kind, data: r, by: appsmith.store.userName || '' }); }
  catch (e) { showAlert('Could not build the report: ' + String((e && e.message) || e), 'error'); }
}
}