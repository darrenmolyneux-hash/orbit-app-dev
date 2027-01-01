export default {
  onChSearch: async () => {
  const m = CreateCustomerWidget.model || {};
  try {
    const r = await qry_onb_call.run({ action: 'ch', data: { q: m.chQuery || '' } });
    const b = typeof r === 'string' ? JSON.parse(r) : r;
    if (!b || !b.ok) {
      const err = b && b.error === 'Unknown action' ? "Companies House lookup isn't switched on yet: the onboarding app needs redeploying." : ((b && b.error) || 'Companies House lookup failed. Try again.');
      await storeValue('cc_ch', { req: m.chReq, error: err });
    } else {
      await storeValue('cc_ch', { req: m.chReq, items: b.items || [] });
    }
  } catch (e) {
    await storeValue('cc_ch', { req: m.chReq, error: 'Companies House lookup failed: ' + String((e && e.message) || e).replace(/key=[A-Za-z0-9]+/g, 'key=…').replace(/https?:\/\/\S+/g, '[onboarding app]') });
  }
},
  onCreateCustomer: async () => {
  const f = (CreateCustomerWidget.model || {}).form || {};
  if (!f.customer_name || !f.contact_name || !f.email) { showAlert('Enter the company name, contact name and email.', 'warning'); return; }
  try {
    const ex = await qry_customer_exists.run({ name: f.customer_name, no: f.company_no || '' });
    if (ex && ex.length) { showAlert(ex[0].customer_name + ' is already in Orbit. Open it from Customers instead.', 'warning'); await storeValue('cc_done', Date.now()); return; }
    const c = await qry_customer_create.run({ f });
    const customerId = c[0].customer_id;
    if (f.address1 || f.postcode || f.site_name) await qry_site_create.run({ f, customerId });
    if (f.startOnboarding) {
      const r = await qry_onb_call.run({ action: 'start', data: { by: appsmith.store.userName || '', company: f.customer_name, jurisdiction: f.registered_in || 'England & Wales', companyNo: f.company_no || '', notices: f.notices_email || f.email, name: f.contact_name, email: f.email, collection: '', address: f.registered_address || '' } });
      const b = typeof r === 'string' ? JSON.parse(r) : r;
      if (!b || !b.ok) { showAlert('Customer saved, but onboarding did not start: ' + ((b && b.error) || 'no reply from the onboarding app') + '. You can start it from the customer page.', 'warning'); }
      else {
        if (b.token) await qry_onb_link_save.run({ token: b.token, customerId, f });
        showAlert(f.customer_name + ' saved. Onboarding sent to ' + (b.to || f.email) + '.', 'success');
      }
    } else {
      showAlert(f.customer_name + ' saved.', 'success');
    }
    navigateTo('Customer_Detail_Page', { customer_id: customerId }, 'SAME_WINDOW');
  } catch (e) {
    showAlert('Could not save the customer: ' + String((e && e.message) || e).replace(/key=[A-Za-z0-9]+/g, 'key=…').replace(/https?:\/\/\S+/g, '[onboarding app]'), 'error');
    await storeValue('cc_done', Date.now());
  }
}
}