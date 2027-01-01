export default {
  onDispatchBatch: async batchId => {
  try {
    await qry_wb_action.run({ p: { action: 'collect', batchId: batchId } });
    await WastePaging.reload();
    try { await qry_wb_view.run(); } catch (e) {}
    showAlert('Batch marked as collected ✓', 'success');
  } catch (err) {
    showAlert(String(err.message || err).replace(/^[\s\S]*?ERROR:\s*/, '').replace(/\s*(Where|CONTEXT):[\s\S]*$/, ''), 'error');
  }
},
  onCreatePallet: async () => {
  try {
    await qry_get_next_waste_id.run();
    const nextWasteId = qry_get_next_waste_id.data[0].next_waste_id;
    await qry_insert_waste_pallet.run({
      wasteId: nextWasteId,
      weight: null,
      notes: '',
      wasteType: 'mixed_electrical',
      createdBy: appsmith.store.userEmail
    });
    const newPalletId = qry_insert_waste_pallet.data[0].pallet_id;
    await WastePaging.reload();
    await storeValue('auto_open_pallet_id', newPalletId);
    await storeValue('auto_open_mode', 'edit');
    showAlert('Pallet created ✓', 'success');
  } catch (err) {
    showAlert('Failed to create pallet: ' + err.message, 'error');
  }
},
  onSavePallet: async () => {
  try {
    const m = WastePalletsWidget.model;
    const isEdit = m.is_edit;
    if (isEdit) {
      await qry_update_waste_pallet.run({
        palletId: Number(m.pallet_id),
        status: m.pallet_status,
        weight: m.pallet_weight ? Number(m.pallet_weight) : null,
        notes: m.pallet_notes || '',
        wasteType: m.pallet_waste_type
      });
    } else {
      await qry_get_next_waste_id.run();
      const nextWasteId = qry_get_next_waste_id.data[0].next_waste_id;
      await qry_insert_waste_pallet.run({
        wasteId: nextWasteId,
        weight: m.pallet_weight ? Number(m.pallet_weight) : null,
        notes: m.pallet_notes || '',
        wasteType: m.pallet_waste_type,
        createdBy: appsmith.store.userEmail
      });
    }
    await WastePaging.reload();
    showAlert('Pallet saved ✓', 'success');
  } catch (err) {
    showAlert('Failed to save pallet: ' + err.message, 'error');
  }
},
  onDeleteItem: async () => {
  try {
    const m = WastePalletsWidget.model;
    await qry_delete_pallet_item.run({
      itemId: Number(m.delete_item_id)
    });
    await qry_get_pallet_items.run({
      palletId: Number(m.selectedPalletId)
    });
    await WastePaging.reload();
    showAlert('Item removed ✓', 'success');
  } catch (err) {
    showAlert('Failed to remove item: ' + err.message, 'error');
  }
},
  onSaveItem: async () => {
  try {
    const m = WastePalletsWidget.model;
    await qry_insert_pallet_item.run({
      palletId: Number(m.selectedPalletId),
      itemType: m.item_type,
      itemAssetId: m.item_asset_id ? Number(m.item_asset_id) : null,
      itemPartId: m.item_part_id ? Number(m.item_part_id) : null,
      description: m.item_description || '',
      quantity: Number(m.item_quantity) || 1,
      notes: m.item_notes || '',
      addedBy: appsmith.store.userEmail
    });
    await qry_get_pallet_items.run({
      palletId: Number(m.selectedPalletId)
    });
    await WastePaging.reload();
    showAlert('Item added ✓', 'success');
  } catch (err) {
    showAlert('Failed to add item: ' + err.message, 'error');
  }
},
  onCreateWasteBatch: async () => {
  const m = WastePalletsWidget.model;
  if (!m.batch_vendor_id || !m.batch_pallet_ids || !m.batch_pallet_ids.length) { showAlert('Choose a vendor and at least one closed pallet', 'error'); return; }
  try {
    const r = ((await qry_wb_action.run({ p: { action: 'create', vendorId: Number(m.batch_vendor_id), palletIds: m.batch_pallet_ids.map(Number), collectionDate: m.batch_collection_date || '', wtn: m.batch_waste_note_number || '' } }))[0] || {}).r || {};
    await WastePaging.reload();
    try { await qry_wb_view.run(); } catch (e) {}
    showAlert('Batch ' + r.ref + ' created with ' + r.pallets + ' pallet(s) – see the Waste batches tab ✓', 'success');
  } catch (err) {
    showAlert(String(err.message || err).replace(/^[\s\S]*?ERROR:\s*/, '').replace(/\s*(Where|CONTEXT):[\s\S]*$/, ''), 'error');
  }
},
  onClosePallet: async () => {
  try {
    await qry_close_waste_pallet.run({
      palletId: Number(WastePalletsWidget.model.selectedPalletId)
    });
    await WastePaging.reload();
    showAlert('Pallet closed ✓', 'success');
  } catch (err) {
    showAlert('Failed to close pallet: ' + err.message, 'error');
  }
}
}