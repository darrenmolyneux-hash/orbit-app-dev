export default {
  onCustomerSelected: async () => {
  const m = CreateCollectionWidget.model;
  await storeValue('col_customer_id', m.col_customer_id);
  await storeValue('col_site_id', null);
  await Promise.all([qry_sites_for_customer.run(), qry_compliance.run(), qry_site_survey_status.run()]);
},
  onCancel: () => {
  navigateTo('Upcoming_Collection', {}, 'SAME_WINDOW');
},
  onSiteSelected: async () => {
  await storeValue('col_site_id', CreateCollectionWidget.model.col_site_id);
  await qry_site_survey_status.run();
},
  onGoToSurvey: () => {
  const customerId = CreateCollectionWidget.model.col_customer_id;
  navigateTo('Customer_Detail_Page', {
    customer_id: customerId
  }, 'SAME_WINDOW');
},
  onSaveCollection: async () => {
  const m = CreateCollectionWidget.model;
  await storeValue('col_customer_id', m.col_customer_id);
  await storeValue('col_site_id', m.col_site_id);
  await storeValue('col_job_type', m.col_job_type);
  await storeValue('col_date', m.col_date);
  await storeValue('col_instructions', m.col_instructions);
  await storeValue('col_notes', m.col_notes);
  await storeValue('col_dial', m.col_dial);
  await storeValue('col_dial_expiry', m.col_dial_expiry);
  await storeValue('col_msa', m.col_msa);
  await storeValue('col_site_contact', m.col_site_contact);
  await storeValue('col_contact_number', m.col_contact_number);
  await storeValue('col_contact_email', m.col_contact_email);
  await storeValue('col_address1', m.col_address1);
  await storeValue('col_address2', m.col_address2);
  await storeValue('col_city', m.col_city);
  await storeValue('col_postcode', m.col_postcode);
  await storeValue('col_crew_size', m.col_crew_size);
  await storeValue('col_tail_lift_required', m.col_tail_lift_required);
  await storeValue('col_oversized_items', m.col_oversized_items);
  await storeValue('col_oversized_items_notes', m.col_oversized_items_notes);
  await storeValue('col_equipment_location_floor', m.col_equipment_location_floor);
  await storeValue('col_items_one_location', m.col_items_one_location);
  await storeValue('col_items_location_notes', m.col_items_location_notes);
  await storeValue('col_different_site_contact', m.col_different_site_contact);
  await storeValue('col_contact_override_name', m.col_contact_override_name);
  await storeValue('col_contact_override_number', m.col_contact_override_number);
  let assets = m.col_expected_assets;
  if (!assets || assets === 'null') {
    assets = '[]';
  } else if (typeof assets === 'object') {
    assets = JSON.stringify(assets);
  }
  await storeValue('col_expected_assets', assets);
  try {
    await qry_collection_create.run();
    const newId = qry_collection_create.data[0].collection_id;
    storeValue('newCollectionId', newId);
    await qry_create_col_asset_ref.run();
    const sent = await this.sendToCollectionApp(newId);
    navigateTo('Home', {}, 'SAME_WINDOW');
    if (sent.ok) showAlert('Collection ' + newId + ' created and sent to the collection app ✓' + (sent.gaps.length ? ' Still to fill in there: ' + sent.gaps.join(', ') + '.' : ''), sent.gaps.length ? 'warning' : 'success');
    else showAlert('Collection ' + newId + ' created, but it could not be sent to the collection app (' + sent.error + '). Open the job and use "Send to collection app".', 'warning');
  } catch (err) {
    showAlert(String(err.message || err).indexOf('Compliance:') >= 0 ? String(err.message).replace(/^[\s\S]*?Compliance: /, '') : 'Failed to create collection: ' + err.message, 'error');
  }
},
  onPageLoad: async () => {
  await storeValue('col_customer_id', null);
},
  onOverride: async () => {
  const r = CreateCollectionWidget.model.req || ({});
  try {
    await qry_override_create.run({
      customerId: r.customerId,
      siteId: r.siteId,
      checks: r.checks,
      missing: r.missing,
      reason: r.reason
    });
    await qry_site_survey_status.run();
    showAlert('Override recorded. You can book this collection today.', 'success');
  } catch (e) {
    showAlert(String(e && e.message || e).replace(/^[\s\S]*?(Not authorised|Give a reason|Tick which)/, '$1'), 'error');
    await qry_site_survey_status.run();
  }
},
  onRequestOverride: async () => {
  const r = CreateCollectionWidget.model.req || ({});
  try {
    await qry_override_request_log.run({
      customerId: r.customerId,
      siteId: r.siteId,
      missing: r.missing,
      note: r.note
    });
    const site = (qry_sites_for_customer.data || []).find(s => s.site_id === r.siteId) || ({});
    const res = await qry_onb_call.run({
      action: 'override',
      data: {
        company: (qry_site_survey_status.data[0] || ({})).customer_name || '',
        site: [site.address1, site.city, site.postcode].filter(Boolean).join(', '),
        date: r.date || '',
        missing: r.missing,
        by: appsmith.store.userName || '',
        note: r.note || '',
        link: 'https://orbit.mbhglobal.co.uk'
      }
    });
    const b = typeof res === 'string' ? JSON.parse(res) : res;
    if (!b || !b.ok) showAlert('Request logged, but the email did not send (' + (b && b.error || 'no reply') + '). Let Darren know directly.', 'warning'); else showAlert('Override requested. Darren has been emailed.', 'success');
  } catch (e) {
    showAlert('Could not send the request: ' + String(e && e.message || e), 'error');
  }
},
  sendToCollectionApp: async (id) => {
  try {
    const p = ((await qry_custody_payload.run({ id: id }))[0] || {}).p;
    if (!p) throw new Error('collection not found');
    const res = await qry_onb_call.run({ action: 'col_create', data: p });
    const b = typeof res === 'string' ? JSON.parse(res) : res;
    if (!b || !b.ok) throw new Error(b && b.error === 'Unknown action' ? 'the onboarding app needs deploying again' : ((b && b.error) || 'no reply'));
    await qry_custody_link.run({ appId: b.id, id: id, status: b.status || 'Booked' });
    return { ok: true, id: b.id, gaps: b.gaps || [] };
  } catch (e) { return { ok: false, gaps: [], error: String((e && e.message) || e).replace(/key=[A-Za-z0-9]+/g, 'key=…').replace(/https?:\/\/\S+/g, '[onboarding app]') }; }
}
}