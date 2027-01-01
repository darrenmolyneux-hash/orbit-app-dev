export default {
  toggle: async (part, on) => {
  try {
    await qry_asset_set_missing.run({
      part: part,
      on: on
    });
    if (part === 'storage') showAlert('Missing-storage record withdrawn – the asset is data-bearing again and needs erasure or shred.', 'warning'); else showAlert(on ? 'Recorded as received without RAM.' : 'No-RAM flag removed.', 'success');
    await qry_GetAssetById.run();
    try {
      await qry_grade_form.run();
    } catch (e) {}
  } catch (e) {
    showAlert(String(e && e.message || e).replace(/^[\s\S]*?(Tick to|Enter the|Missing storage)/, '$1').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, ''), 'error');
    resetWidget(part === 'storage' ? 'NoHDDSwitch' : 'NoRamSwitch', true);
  }
},
  switchStorage: async () => {
  if (NoHDDSwitch.isSwitchedOn) {
    await storeValue('ms_req', null);
    showModal('Storage_Confirm');
  } else {
    await MissingParts.toggle('storage', false);
  }
},
  confirmStorage: async () => {
  const r = (StorageConfirmWidget.model || ({})).req || ({});
  try {
    await qry_asset_set_missing.run({
      part: 'storage',
      on: true,
      who: r.who,
      note: r.note,
      checked: r.checked
    });
    closeModal('Storage_Confirm');
    showAlert('Missing storage confirmed by ' + (appsmith.store.userName || r.who) + ' – asset is now non-data-bearing. Recorded on the Data tab.', 'success');
    await qry_GetAssetById.run();
    try {
      await qry_grade_form.run();
    } catch (e) {}
  } catch (e) {
    showAlert(String(e && e.message || e).replace(/^[\s\S]*?(Tick to|Enter the|Missing storage)/, '$1').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, ''), 'error');
  }
},
  cancelStorage: async () => {
  closeModal('Storage_Confirm');
  resetWidget('NoHDDSwitch', true);
  try {
    await qry_grade_form.run();
  } catch (e) {}
}
}