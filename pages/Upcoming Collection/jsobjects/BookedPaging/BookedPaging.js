export default {
  init: async () => {
    const s = Object.assign({ q: '', f: 'Booked', page: 0 }, appsmith.store.pg_booked || {});
    return this.load(s);
  },
  go: async () => {
    const m = Custom2.model.paging || {};
    const prev = appsmith.store.pg_booked || {};
    const s = { q: m.q != null ? String(m.q) : (prev.q || ''), f: m.f || prev.f || 'Booked', page: Number(m.page) || 0 };
    return this.load(s);
  },
  load: async (s) => {
    await storeValue('pg_booked', s);
    await Promise.all([
      getBookedCollections.run({ q: s.q, f: s.f, offset: String((s.page || 0) * 50) }),
      qry_booked_counts.run({ q: s.q })
    ]);
  }
}