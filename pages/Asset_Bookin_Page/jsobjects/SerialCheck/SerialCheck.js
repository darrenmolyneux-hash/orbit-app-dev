export default {
  bookNew: async () => {
  const sc = appsmith.store.serialCheck || {};
  const prev = (sc.matches || []).find(m => !m.same_collection);
  closeModal('Serial_Check');
  const ok = await jsAddAsset.addAsset({ asset: sc.asset, checked: true, linkTo: prev ? prev.asset_id : 0 });
  if (ok) showAlert('Booked in as a new record, linked to ' + (prev ? prev.asset_ref : 'its history'), 'success');
  await storeValue('serialCheck', null);
},
  open: (id) => {
  navigateTo('Asset_Page', { asset_id: id }, 'NEW_WINDOW');
},
  cancel: async () => {
  closeModal('Serial_Check');
  await storeValue('serialCheck', null);
}
}