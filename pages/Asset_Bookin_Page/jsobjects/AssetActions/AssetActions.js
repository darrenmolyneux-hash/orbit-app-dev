export default {
  onViewAsset: () => {
    const id = Custom4.model.selectedAssetId;
    navigateTo('Asset_Page', { asset_id: id }, 'SAME_WINDOW');
  },
  onSerialEdited: async () => {
    try {
      const id = Custom4.model.editedAssetId;
      const serial = Custom4.model.editedSerial;
      await qry_asset_serial_update.run({
        asset_id: id,
        serial_number: serial
      });
      await qry_booked_assets.run();
      showAlert('Serial number updated', 'success');
      // Apple items: run the SickW full check now the serial is in (background; only once per asset)
      if (serial) AppleCheck.checkMany([id]);
    } catch (error) {
      const msg = error?.message || '';
      if (msg.includes('idx_assets_serial_unique') || msg.includes('duplicate key')) {
        showAlert('An asset with this serial number already exists — please check and try again.', 'error');
      } else {
        showAlert('Failed to update serial — ' + (msg || 'unknown error'), 'error');
      }
    }
  },
  onModelEdited: async () => {
    try {
      const id = Custom4.model.editedModelAssetId;
      const modelId = Custom4.model.editedModelId;
      const res = await qry_asset_model_update.run({ asset_id: id, model_id: modelId });
      if (!res || !res.length) { showAlert('That model is not set up for this make', 'warning'); return; }
      await qry_booked_assets.run();
      showAlert('Model set to ' + res[0].model_name, 'success');
    } catch (error) {
      showAlert('Failed to set model — ' + (error?.message || 'unknown error'), 'error');
    }
  },
  clearAutoSelect: async () => {
    await storeValue('autoSelectModelId', null);
    await storeValue('autoSelectModelName', null);
  }
}