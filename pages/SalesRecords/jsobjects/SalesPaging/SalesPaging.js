export default {
  init: async () => { const s = Object.assign({ q: '', platform: '', from: '', to: '', page: 0 }, appsmith.store.pg_sales || {}); return this.load(s); },
  go: async () => { const m = Custom2.model.paging || {}; return this.load({ q: String(m.q || ''), platform: String(m.platform || ''), from: String(m.from || ''), to: String(m.to || ''), page: Number(m.page) || 0 }); },
  load: async (s) => { await storeValue('pg_sales', s); await GetSales.run({ q: s.q, platform: s.platform, from: s.from, to: s.to, offset: String((s.page || 0) * 50) }); }
}