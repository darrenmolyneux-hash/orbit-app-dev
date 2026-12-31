export default {
  confirmHarvest: async () => {
  try {
    const previousStatus = qry_GetAssetById.data[0]?.status_id;
    await UpdateAssetStatus.run();
    await InsertAssetAuditLog.run({
      fieldName: 'status',
      oldValue: previousStatus ?? '—',
      newValue: Custom5.model.selectedStatusId
    });
    await qry_insert_status_history.run();
    await qry_set_stripped_date.run();
    closeModal('Harvest_Warning');
    storeValue('pending_status_id', null);
    showAlert('Asset status updated. Starting pre-inventory...', 'success');
    navigateTo('PreInventory_Page', {
      asset_id: appsmith.URL.queryParams.asset_id
    }, 'SAME_WINDOW');
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
},
  updateStatus: async () => {
  const v = Custom5.model.selectedStatusId;
  if (v === 'recycle') {
    await Promise.all([qry_open_waste_pallets.run(), qry_recycle_checks.run()]);
    showModal('Recycle_Warning');
    return;
  }
  const newStatusId = Number(v);
  if (!newStatusId) return;
  storeValue('pending_status_id', newStatusId);
  if (newStatusId === 15) {
    showModal('Harvest_Warning');
    return;
  }
  if (newStatusId === 24 || newStatusId === 13) {
    showModal('Repair_Warning');
    return;
  }
  try {
    await UpdateAssetStatus.run();
    await qry_insert_status_history.run();
    await qry_GetAssetById.run();
    showAlert('Status updated', 'success');
  } catch (e) {
    showAlert(String(e && e.message || e).replace(/^[\s\S]*?(Data not cleared)/, '$1'), 'error');
    await qry_GetAssetById.run();
  }
  storeValue('pending_status_id', null);
},
  handleShred: async () => {
  const m = DriveWidget.model;
  const by = appsmith.store.userName || appsmith.store.userEmail || '';
  try {
    let palletId = m.shred_pallet_id ? String(m.shred_pallet_id) : '';
    if (m.shred_create_new_pallet) {
      const res = await qry_insert_hdd_waste_pallet.run({ by: by });
      palletId = res && res[0] ? String(res[0].pallet_id) : '';
    }
    await qry_insert_shred_record.run({
      serial: m.shred_serial || '', model: m.shred_model || '', iface: m.shred_interface || '',
      capacity: m.shred_capacity || '', shredType: m.shred_type || 'manual', by: by,
      palletId: palletId, notes: m.shred_notes || ''
    });
    await Promise.all([qry_get_shred_records.run(), qry_get_open_hdd_pallets.run(), qry_GetAssetById.run()]);
    qry_asset_history.run();
    showAlert('Shred record logged', 'success');
  } catch (err) {
    showAlert('Shred error: ' + ((err && err.message) || err), 'error');
  }
},
  applyLockStatus: async locks => {
  const anyLock = locks['BIOS Lock'] || locks['MDM Lock'] || locks['iCloud Lock'];
  if (!anyLock) return;
  await qry_set_lock_flags.run({
    bios: locks['BIOS Lock'] ? 'ON' : '',
    mdm: locks['MDM Lock'] ? 'ON' : '',
    fmi: locks['iCloud Lock'] ? 'ON' : '',
    dep: ''
  });
  await qry_GetAssetById.run();
},
  clearLocks: async () => {
  await storeValue('grade_bios', false);
  await storeValue('grade_mdm', false);
  await storeValue('grade_efi', false);
  await storeValue('grade_icloud', false);
  await storeValue('grade_intune', false);
  await storeValue('grade_overall', Custom_Grading.model.overallGrade || '');
  await storeValue('grade_notes', Custom_Grading.model.notes || '');
  await qry_grading_save.run();
  await qry_set_lock_flags.run({
    bios: 'OFF',
    mdm: 'OFF',
    fmi: 'OFF',
    dep: 'No'
  });
  await qry_GetAssetById.run();
  await Query3qry_grading_get.run();
  await qry_asset_history.run();
  await storeValue('gradingLoadedAt', Date.now());
  showAlert('Locks cleared — asset released', 'success');
},
  onViewSale: () => {
  navigateTo('SaleDetails', {
    sale_id: FinancialWidget.model.sale_id
  }, 'SAME_WINDOW');
},
  cancelHarvest: () => {
  storeValue('pending_status_id', null);
  qry_GetAssetById.run();
},
  onTabChange: async () => {
  const t = Tabs1.selectedTab;
  if (t === 'Data') {
    await Promise.all([qry_get_drives.run(), qry_get_shred_records.run()]);
  }
  if (t === 'Grading') {
    await Query3qry_grading_get.run();
    await storeValue('gradingLoadedAt', Date.now());
  }
  if (t === 'History') {
    await qry_asset_history.run();
  }
  if (t === 'Remove parts') {
    await Promise.all([qry_repair_scraps.run(), qry_scrap_locations.run(), qry_get_part_types.run(), qry_pre_inventory_summary.run(), qry_get_asset_parts_cost.run(), qry_get_locations.run()]);
    if (appsmith.store.harvest_step === 0) {
      await JSParts.init();
    }
  }
  if (t === 'Add parts') {
    await Promise.all([qry_add_parts_search.run(), qry_get_asset_parts_combined.run(), qry_get_parts_stock.run(), qry_part_types_list.run(), qry_search_available_parts.run(), qry_get_open_hdd_pallets.run(), qry_parts_orders.run(), qry_get_asset_parts_cost.run(), qry_get_locations.run()]);
  }
  if (t === 'Pricing') {
    await Promise.all([qry_purchaseHistory.run(), qry_saleHistory.run(), qry_priceTrend.run(), qry_estimatedValue.run()]);
  }
},
  cancelRepair: () => {
  storeValue('pending_status_id', null);
  qry_GetAssetById.run();
},
  confirmRepair: async () => {
  try {
    const previousStatus = qry_GetAssetById.data[0]?.status_id;
    await UpdateAssetStatus.run();
    await InsertAssetAuditLog.run({
      fieldName: 'status',
      oldValue: previousStatus ?? '—',
      newValue: Custom5.model.selectedStatusId
    });
    await qry_insert_status_history.run();
    closeModal('Repair_Warning');
    storeValue('pending_status_id', null);
    showAlert('Asset marked as In Repair.', 'success');
    showModal('ModalAddPart');
  } catch (err) {
    showAlert('Error: ' + err.message, 'error');
  }
},
  confirmAddPart_fromWidget: async () => {
  const row = appsmith.store.add_part_row;
  if (!row) {
    showAlert('No part selected', 'warning');
    return;
  }
  if (row.availability === 'in_stock') {
    await Promise.all([storeValue('hp_install_id', row.harvested_part_id), storeValue('pal_part_id', row.harvested_part_id), storeValue('pal_action', 'stock_to_asset'), storeValue('pal_movement_type', 'stock_to_asset'), storeValue('pal_from_asset_id', null), storeValue('pal_from_location_id', null), storeValue('pal_to_asset_id', Number(appsmith.URL.queryParams.asset_id)), storeValue('pal_to_location_id', null), storeValue('hp_condition_grade', row.condition_grade), storeValue('hp_notes', 'Installed from stock'), storeValue('hp_part_cost', row.part_cost), storeValue('hp_signature', appsmith.store.userName + ' | ' + new Date().toISOString())]);
    try {
      await qry_install_part.run();
      await qry_install_part_pia.run({
        assetId: Number(appsmith.URL.queryParams.asset_id)
      });
      await qry_update_part_cost.run();
      await qry_insert_parts_audit_log.run();
      await qry_add_parts_search.run();
      await qry_get_asset_parts_combined.run();
      await qry_get_asset_parts_cost.run();
      showAlert('Part installed ✓', 'success');
    } catch (err) {
      showAlert('Install failed: ' + err.message, 'error');
    }
  } else {
    storeValue('donor_pia_id', row.donor_pia_id);
    storeValue('donor_asset_id', row.donor_asset_id);
    storeValue('donor_part_type', row.part_type);
    storeValue('donor_make', row.donor_make);
    storeValue('donor_model', row.donor_model);
    storeValue('donor_asset_ref', row.donor_asset_ref);
    storeValue('donor_is_battery', row.is_battery);
    storeValue('add_part_step', 'removal_wizard');
    showModal('ModalAddPart');
  }
},
  saveSellPrice: async () => {
  const m = FinancialWidget.model;
  const previousPrice = qry_GetAssetById.data[0]?.sell_price;
  await storeValue('asset_sell_price', m.input_sell);
  await UpdateSellPrice.run();
  await qry_GetAssetById.run();
  const newPrice = qry_GetAssetById.data[0]?.sell_price;
  if (newPrice !== previousPrice) {
    await InsertAssetAuditLog.run({
      fieldName: 'Sell Price',
      oldValue: previousPrice ?? '—',
      newValue: newPrice ?? '—'
    });
    await qry_asset_history.run();
  }
  showAlert('Sell price saved ✓', 'success');
},
  viewSale: () => {
  const saleId = Custom5.model.saleId;
  if (!saleId) {
    showAlert('No sale linked to this asset', 'warning');
    return;
  }
  navigateTo('SaleDetails', {
    sale_id: saleId
  }, 'SAME_WINDOW');
},
  removeInstalledPart: async harvestedPartId => {
  try {
    await qry_uninstall_part.run({
      harvestedPartId: harvestedPartId
    });
    await qry_clear_pia_link.run({
      assetId: Number(appsmith.URL.queryParams.asset_id),
      harvestedPartId: harvestedPartId
    });
    await Promise.all([storeValue('pal_part_id', harvestedPartId), storeValue('pal_action', 'asset_to_stock'), storeValue('pal_movement_type', 'asset_to_stock'), storeValue('pal_from_asset_id', Number(appsmith.URL.queryParams.asset_id)), storeValue('pal_to_asset_id', null), storeValue('pal_from_location_id', null), storeValue('pal_to_location_id', null), storeValue('hp_condition_grade', ''), storeValue('hp_notes', 'Removed from asset — returned to stock'), storeValue('hp_signature', appsmith.store.userName + ' | ' + new Date().toISOString())]);
    await qry_insert_parts_audit_log.run();
    await qry_get_asset_parts_combined.run();
    await qry_search_available_parts.run();
    await qry_get_asset_parts_cost.run();
    showAlert('Part removed and returned to stock ✓', 'success');
  } catch (err) {
    showAlert('Failed to remove part — ' + err.message, 'error');
  }
},
  saveCost: async () => {
  const m = FinancialWidget.model;
  const previousCost = qry_GetAssetById.data[0]?.original_cost;
  await storeValue('asset_original_cost', m.input_cost);
  await UpdateOriginalCost.run();
  await qry_GetAssetById.run();
  const newCost = qry_GetAssetById.data[0]?.original_cost;
  if (newCost !== previousCost) {
    await InsertAssetAuditLog.run({
      fieldName: 'Cost',
      oldValue: previousCost ?? '—',
      newValue: newCost ?? '—'
    });
    await qry_asset_history.run();
  }
  showAlert('Cost saved ✓', 'success');
},
  saveGrading: async () => {
  try {
    const previousGrade = qry_GetAssetById.data[0]?.overall_grade;
    await qry_grading_save.run();
    await qry_update_overall_grade.run();
    await qry_GetAssetById.run();
    const newGrade = qry_GetAssetById.data[0]?.overall_grade;
    if (newGrade !== previousGrade) {
      await InsertAssetAuditLog.run({
        fieldName: 'Overall Grade',
        oldValue: previousGrade || '—',
        newValue: newGrade || '—'
      });
      await qry_asset_history.run();
    }
    const biosLock = appsmith.store.lock_bios || false;
    const mdmLock = appsmith.store.lock_mdm || false;
    const icloudLock = appsmith.store.lock_icloud || false;
    const anyLock = biosLock || mdmLock || icloudLock;
    if (anyLock) {
      await AssetActions.applyLockStatus({
        'BIOS Lock': biosLock,
        'MDM Lock': mdmLock,
        'iCloud Lock': icloudLock
      });
      await Query3qry_grading_get.run();
      await storeValue('gradingLoadedAt', Date.now());
    }
    showAlert('Grading saved ✓', 'success');
  } catch (err) {
    showAlert('Save error: ' + err.message, 'error');
  }
},
  saveHarvestedPartCost: async (harvestedPartId, newCost) => {
  try {
    await qry_update_harvested_part_cost.run({
      harvestedPartId: harvestedPartId,
      newCost: newCost
    });
    await qry_get_asset_parts_combined.run();
    await qry_get_asset_parts_cost.run();
    showAlert('Cost updated ✓', 'success');
  } catch (err) {
    showAlert('Failed to update cost — ' + err.message, 'error');
  }
},
  sendForRecycling: async () => {
  const m = Custom_RecycleWarning.model.recycle || ({});
  if (!m.palletId || !m.reason) {
    showAlert('Choose a reason and a waste pallet.', 'warning');
    return;
  }
  try {
    const r = await qry_recycle_asset.run({
      palletId: m.palletId,
      reason: m.reason,
      battery: m.battery || '',
      notes: m.notes || ''
    });
    if (!r || !r[0] || !r[0].item_id) showAlert('This asset is already on a waste pallet.', 'warning'); else showAlert('Sent for recycling on ' + (m.palletLabel || 'the waste pallet') + '. It will change to Recycled when the pallet leaves.', 'success');
    closeModal('Recycle_Warning');
    await qry_GetAssetById.run();
    await qry_asset_history.run();
  } catch (e) {
    showAlert(String(e && e.message || e).replace(/^[\s\S]*?(Data not cleared)/, '$1'), 'error');
  }
},
  overrideStatus: async () => {
  const o = Custom5.model.override || ({});
  if (appsmith.store.userRole !== 'admin') {
    showAlert('Only admins can override a status.', 'error');
    return;
  }
  if (!o.statusId || !String(o.reason || '').trim()) {
    showAlert('Choose a status and give a reason for the override.', 'warning');
    return;
  }
  try {
    await qry_override_status.run({
      statusId: o.statusId,
      reason: String(o.reason).trim()
    });
    await qry_GetAssetById.run();
    await qry_asset_history.run();
    showAlert('Status overridden and logged.', 'success');
  } catch (e) {
    showAlert(String(e && e.message || e).replace(/^[\s\S]*?(Data not cleared)/, '$1'), 'error');
  }
}
}