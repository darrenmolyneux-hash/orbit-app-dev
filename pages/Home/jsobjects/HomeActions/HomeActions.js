export default {
  onSearchSerial: async () => {
  try {
    await qry_home_search_serial.run({
      query: HomeWidget.model.searchQuery + '%'
    });
    const asset = qry_home_search_serial.data && qry_home_search_serial.data[0];
    if (!asset) {
      await storeValue('searchErrorMessage', 'No asset found for that serial number.');
      return;
    }
    await storeValue('searchErrorMessage', '');
    navigateTo('Asset_Page', {
      asset_id: asset.asset_id
    }, 'SAME_WINDOW');
  } catch (err) {
    await storeValue('searchErrorMessage', 'Search failed: ' + err.message);
  }
},
  onLoadMyActivity: async () => {
  let attempts = 0;
  while (!appsmith.store.userEmail && attempts < 10) {
    await new Promise(resolve => setTimeout(resolve, 200));
    attempts++;
  }
  if (!appsmith.store.userEmail) return;
  await qry_home_my_activity.run({
    userEmail: appsmith.store.userEmail
  });
},
  onLoadOpsAlerts: async () => {
  await qry_home_ops_alerts.run();
},
  onGoCreateCustomer: () => {
  navigateTo('Create_Customer', {}, 'SAME_WINDOW');
},
  onSearchCollection: async () => {
  try {
    await qry_home_search_collection.run({
      query: HomeWidget.model.searchQuery
    });
    const collection = qry_home_search_collection.data && qry_home_search_collection.data[0];
    if (!collection) {
      await storeValue('searchErrorMessage', 'No collection found with that ID.');
      return;
    }
    await storeValue('searchErrorMessage', '');
    navigateTo('Collection_job_View', {
      collectionId: collection.collection_id
    }, 'SAME_WINDOW');
  } catch (err) {
    await storeValue('searchErrorMessage', 'Search failed: ' + err.message);
  }
},
  onGoCreateJob: () => {
  navigateTo('Collection_Page', {}, 'SAME_WINDOW');
},
  onGoCreateSalePallet: () => {
  navigateTo('Waste_Detail_Page', {
    tab1: 'sale_pallets'
  }, 'SAME_WINDOW');
},
  onSearchAssetRef: async () => {
  try {
    await qry_home_search_asset_ref.run({
      query: HomeWidget.model.searchQuery + '%'
    });
    const asset = qry_home_search_asset_ref.data && qry_home_search_asset_ref.data[0];
    if (!asset) {
      await storeValue('searchErrorMessage', 'No asset found for that reference.');
      return;
    }
    await storeValue('searchErrorMessage', '');
    navigateTo('Asset_Page', {
      asset_id: asset.asset_id
    }, 'SAME_WINDOW');
  } catch (err) {
    await storeValue('searchErrorMessage', 'Search failed: ' + err.message);
  }
},
  onLoadCollectionsSummary: async () => {},
  onSignOut: async () => {
  await storeValue('userEmail', '');
  await storeValue('userName', '');
  await storeValue('userRole', '');
  await storeValue('userId', '');
  await storeValue('userLastLogin', '');
  navigateTo('Login_Page', {}, 'SAME_WINDOW');
},
  onGoNewSale: () => {
  navigateTo('New_Sale_Page', {}, 'SAME_WINDOW');
},
  onGoCreateWastePallet: () => {
  navigateTo('Waste_Detail_Page', {
    tab1: 'waste pallets'
  }, 'SAME_WINDOW');
},
  onOpenLink: () => {
  const l = HomeWidget.model.link || ({});
  if (l.page) navigateTo(l.page, l.params || ({}), 'SAME_WINDOW');
},
  onSearchAny: async () => {
  const q = String(HomeWidget.model.searchQuery || '').trim();
  if (!q) return;
  try {
    await storeValue('searchErrorMessage', '');
    if ((/^\d+$/).test(q) && q.length <= 6) {
      const c = await qry_home_search_collection.run({
        query: q
      });
      if (c && c[0]) {
        navigateTo('Collection_job_View', {
          collectionId: c[0].collection_id
        }, 'SAME_WINDOW');
        return;
      }
    }
    const sl = await qry_home_search_sale.run({
      query: q
    });
    if (sl && sl[0]) {
      if (Number(sl[0].items) === 1 && sl[0].asset_id) navigateTo('Asset_Page', { asset_id: sl[0].asset_id }, 'SAME_WINDOW');
      else navigateTo('SaleDetails', { sale_id: sl[0].sale_id }, 'SAME_WINDOW');
      return;
    }
    const a = await qry_home_search_asset_ref.run({
      query: q + '%'
    });
    if (a && a[0]) {
      navigateTo('Asset_Page', {
        asset_id: a[0].asset_id
      }, 'SAME_WINDOW');
      return;
    }
    const s = await qry_home_search_serial.run({
      query: q + '%'
    });
    if (s && s[0]) {
      navigateTo('Asset_Page', {
        asset_id: s[0].asset_id
      }, 'SAME_WINDOW');
      return;
    }
    await storeValue('searchErrorMessage', 'Nothing found for "' + q + '". Try an asset ref (e.g. 001-00245), a serial number, a collection number, a platform sale number or an invoice number.');
  } catch (err) {
    await storeValue('searchErrorMessage', 'Search failed: ' + err.message);
  }
},
  clearSearchError: async () => {
  await storeValue('searchErrorMessage', '');
}
}