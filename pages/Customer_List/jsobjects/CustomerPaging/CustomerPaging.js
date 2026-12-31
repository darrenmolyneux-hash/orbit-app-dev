export default {
  init: async () => { const s = Object.assign({ q: '', f: 'All', page: 0 }, appsmith.store.pg_customers || {}); return this.load(s); },
  go: async () => { const m = Custom2.model.paging || {}; const prev = appsmith.store.pg_customers || {}; return this.load({ q: m.q != null ? String(m.q) : (prev.q || ''), f: m.f || prev.f || 'All', page: Number(m.page) || 0 }); },
  load: async (s) => { await storeValue('pg_customers', s); await Promise.all([GetCustomers.run({ q: s.q, f: s.f, offset: String((s.page || 0) * 50) }), qry_customer_counts.run({ q: s.q })]); }
}