export default {
  say: async (text, err, field) => { await storeValue('spec_msg', { at: Date.now(), text: text, err: !!err, field: field || '' }); },
  save: async () => {
  const r = (AssetSpecWidget.model || {}).req || {};
  try {
    await qry_spec_save.run({ field: r.field, value: r.value });
    await this.say('Saved', false, r.field);
    await qry_GetAssetById.run();
    if (r.field === 'battery_health_manual' || r.field === 'ram') { try { await qry_grade_form.run(); } catch (e) {} }
    try { await qry_asset_history.run(); } catch (e) {}
  } catch (e) { await this.say(String((e && e.message) || e).replace(/^[\s\S]*?ERROR:\s*/, '').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, ''), true, r.field); }
},
  addNote: async () => {
  const r = (AssetSpecWidget.model || {}).req || {};
  try { await qry_note_add.run({ text: r.text }); await qry_asset_notes.run(); await this.say('Note added', false, 'note'); }
  catch (e) { await this.say(String((e && e.message) || e).replace(/^[\s\S]*?ERROR:\s*/, '').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, ''), true, 'note'); }
},
  missing: async () => {
  const r = (AssetSpecWidget.model || {}).req || {};
  if (r.part === 'storage' && r.on) { showModal('Storage_Confirm'); return; }
  await MissingParts.toggle(r.part, r.on);
  await qry_asset_notes.run();
},
  action: async () => {
  const a = ((AssetSpecWidget.model || {}).req || {}).action;
  if (a === 'blancco') await BlanccoParser.fetchAndSave();
  else if (a === 'full') await SickW.fullCheck();
  else if (a === 'locks') await SickW.lockCheck();
  try { await qry_asset_notes.run(); await qry_grade_form.run(); } catch (e) {}
}
}