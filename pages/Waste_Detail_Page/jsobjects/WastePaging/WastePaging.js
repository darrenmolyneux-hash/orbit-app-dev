export default {
  init: async () => { const s = Object.assign({ f: 'open', page: 0 }, appsmith.store.pg_waste || {}); return this.load(s); },
  go: async () => { const m = WastePalletsWidget.model.paging || {}; return this.load({ f: m.f || 'open', page: Number(m.page) || 0 }); },
  reload: async () => { const s = Object.assign({ f: 'open', page: 0 }, appsmith.store.pg_waste || {}); return this.load(s); },
  load: async (s) => { await storeValue('pg_waste', s); await Promise.all([qry_get_waste_pallets.run({ f: s.f, offset: String((s.page || 0) * 50) }), qry_waste_counts.run()]); }
}