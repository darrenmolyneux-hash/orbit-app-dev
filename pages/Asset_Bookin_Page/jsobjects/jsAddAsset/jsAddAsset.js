export default {
  confirmAssets: async function () {
  try {
    await qry_collection_update_status.run();
    showAlert('All assets booked ✓', 'success');
  } catch (e) {
    const m = String((e && e.message) || e).replace(/^[\s\S]*?Compliance: /, '').replace(/\s*(Where|CONTEXT|HINT):[\s\S]*$/, '');
    showAlert(m + ' See Completion checks on the job.', 'error');
  }
  navigateTo('Collection_job_View', { collectionId: appsmith.URL.queryParams.collectionId }, 'SAME_WINDOW');
},
  addAsset: async function (opts) {
  try {
    var asset = (opts && opts.asset) || Custom3.model.asset;
    if (asset.serial_no && !(opts && opts.checked)) {
      const lk = await qry_serial_lookup.run({ serial: asset.serial_no });
      const matches = (lk && lk[0] && lk[0].r) || [];
      if (matches.length) {
        await storeValue('serialCheck', { serial: asset.serial_no, asset: asset, matches: matches, at: Date.now() });
        showModal('Serial_Check');
        return false;
      }
    }
    await storeValue('pendingPrevAsset', (opts && opts.linkTo) ? Number(opts.linkTo) : 0);
    await storeValue('pendingAssetTag', asset.asset_tag || '');
    var qty = parseInt(asset.qty) || 1;
    await storeValue('pendingItemType', Number(asset.item_type_id));
    await storeValue('pendingMake', Number(asset.make_id));
    await storeValue('pendingModel', Number(asset.model_id));
    await storeValue('pendingDataBearing', asset.is_data_bearing === true);
    await storeValue('pendingLocation', asset.location_id || '');
    await storeValue('bookin_location', asset.location_id || '');
    var refs = [];
    var serials = [];
    for (var i = 0; i < qty; i++) {
      await qry_next_asset_ref.run();
      var row = qry_next_asset_ref.data[0];
      refs.push(row ? row.asset_ref : null);
      serials.push(i === 0 ? asset.serial_no || '' : '');
    }
    await storeValue('pendingSerials', JSON.stringify(serials));
    await storeValue('pendingAssetRefs', JSON.stringify(refs));
    const insertedRows = await qry_asset_insert.run();
    for (var j = 0; j < insertedRows.length; j++) {
      await InsertAssetAuditLog.run({
        assetId: insertedRows[j].asset_id,
        fieldName: 'status',
        oldValue: '—',
        newValue: 'Received'
      });
      await qry_insert_received_status_his.run({
        assetId: insertedRows[j].asset_id
      });
    }
    await qry_booked_assets.run();
    AppleCheck.checkMany(insertedRows.filter(r => r.serial_number).map(r => r.asset_id));
    return true;
  } catch (error) {
    const msg = error?.message || '';
    if (msg.includes('idx_assets_serial_unique') || msg.includes('duplicate key')) {
      showAlert('An asset with this serial number already exists — please check and try again.', 'error');
    } else {
      showAlert('Failed to add asset — ' + (msg || 'unknown error'), 'error');
    }
    await qry_booked_assets.run();
    return false;
  }
}
}