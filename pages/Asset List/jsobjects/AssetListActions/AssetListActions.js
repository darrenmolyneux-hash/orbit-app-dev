export default {
  onPageLoad: async () => {
  const keep = appsmith.URL.queryParams.keep === '1';
  if (!keep) {
    await storeValue('asset_page', 1);
    await storeValue('asset_search', '');
    await storeValue('asset_status_filter', '');
  }
  await Promise.all([qry_asset_list_s.run(), qry_asset_list_count.run(), qry_asset_list_stats.run()]);
},
  onFilterStatus: async () => {
  await storeValue('asset_status_filter', AssetListWidget.model.statusFilter || '');
  await storeValue('asset_page', 1);
  await Promise.all([qry_asset_list_s.run(), qry_asset_list_count.run()]);
},
  onPageChange: async () => {
  await storeValue('asset_page', AssetListWidget.model.newPage);
  await qry_asset_list_s.run();
},
  onSearch: async () => {
  await storeValue('asset_search', AssetListWidget.model.searchTerm || '');
  await storeValue('asset_page', 1);
  await Promise.all([qry_asset_list_s.run(), qry_asset_list_count.run(), qry_asset_list_stats.run()]);
},
  onPageSizeChange: async () => {
  await storeValue('asset_page_size', AssetListWidget.model.newPageSize);
  await storeValue('asset_page', 1);
  await qry_asset_list_s.run();
  await qry_asset_list_count.run();
}
}