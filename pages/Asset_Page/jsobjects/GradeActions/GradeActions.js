export default {
  save: async () => {
  const r = (Custom_Grading.model || {}).req || {};
  try { await qry_grade_save.run({ answers: r.answers, faults: r.faults, notes: r.notes }); await qry_grade_form.run(); await qry_GetAssetById.run(); }
  catch (e) { showAlert('Could not save grading: ' + String((e && e.message) || e), 'error'); }
},
  lock: async () => {
  const r = (Custom_Grading.model || {}).req || {};
  try { await qry_grade_lock.run({ lock: r.lock, on: r.on }); showAlert((r.on ? 'Lock set' : 'Lock cleared') + ' – status and grade updated.', r.on ? 'warning' : 'success'); }
  catch (e) { showAlert('Could not update lock: ' + String((e && e.message) || e).replace(/^[\s\S]*?ERROR:\s*/, ''), 'error'); }
  await qry_GetAssetById.run(); await qry_grade_form.run();
},
  missing: async () => {
  const r = (Custom_Grading.model || {}).req || {};
  if (r.part === 'storage' && r.on) { await storeValue('ms_req', null); showModal('Storage_Confirm'); return; }
  await MissingParts.toggle(r.part, r.on);
  await qry_grade_form.run();
}
}