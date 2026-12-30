export default {
	// Runs the full SickW Apple check (locks + spec) automatically at booking-in. The price is measured from the SickW balance.
	// Called with asset ids after an asset is added or a serial is entered. Runs in the background.
	FULL: { id: '146', usd: 0.60, label: 'Full Apple check (locks + spec)' },
	CTO: 'CTO - Confirm',
	FALLBACK_RATE: 0.78,
	ST: { NO_LOCKS: 27, MDM_OFF_DEP_ON: 28, MDM: 8, ICLOUD: 10, MDM_DEP_ON: 29, BOTH: 30 },

	// One check at a time, so each balance difference belongs to one check. The caller doesn't wait, so booking carries on.
	checkMany: async (ids) => {
		for (const id of (ids || []).filter(Boolean)) await AppleCheck.checkOne(Number(id));
	},

	// Waits while another check (from an earlier serial or add) is paying, then takes its turn.
	takeTurn: async () => {
		for (let i = 0; i < 90; i++) {
			const busy = appsmith.store.sickwBusy;
			if (!busy || Date.now() - busy > 120000) break;
			await new Promise(r => setTimeout(r, 1000));
		}
		await storeValue('sickwBusy', Date.now());
	},

	setPending: async (id, on) => {
		const now = (appsmith.store.sickwPending || []).filter(x => x !== id);
		if (on) now.push(id);
		await storeValue('sickwPending', now);
	},

	checkOne: async (assetId) => {
		let a;
		try { a = (await qry_asset_for_check.run({ assetId: assetId }))?.[0]; } catch (e) { return; }
		if (!a || !/apple/i.test(a.make_name || '') || a.has_full_check) return;
		const serial = String(a.serial_number || '').replace(/\s/g, '').toUpperCase();
		if (!serial) return;
		if ((appsmith.store.sickwPending || []).includes(assetId)) return;
		const svc = AppleCheck.FULL;
		await AppleCheck.setPending(assetId, true);
		await qry_booked_assets.run();
		let before = null, after = null, turn = false;
		try {
			let reused = false;
			await AppleCheck.takeTurn(); turn = true;
			before = await AppleCheck.balance();
			let reply = AppleCheck.readReply(await qry_sickw_check.run({ serial: serial, service: svc.id }));
			if (reply.code === 'R02') {
				const hist = AppleCheck.readReply(await qry_sickw_history.run({ serial: serial }));
				const l = AppleCheck.parseLocks(hist.text);
				if (l.mdm || l.fmi) { reply = hist; reused = true; }
				else { showAlert((a.asset_ref || serial) + ': SickW says checked moments ago. Re-enter the serial in 2 minutes.', 'warning'); return; }
			}
			const result = AppleCheck.toResult(reply, 'full');
			if (result.fatal || !result.ok) { showAlert((a.asset_ref || serial) + ': SickW check failed: ' + result.message, 'error'); return; }

			if (!reused) after = await AppleCheck.balance();
			await storeValue('sickwBusy', null); turn = false;
			const diff = before != null && after != null ? Math.round((before - after) * 100) / 100 : null;
			const exact = diff != null && diff > 0 && diff < 20;
			const usd = reused ? 0 : exact ? diff : (Number(a.last_price) > 0 ? Number(a.last_price) : svc.usd);
			const rate = reused ? 0 : await AppleCheck.usdToGbp();
			const costGbp = reused ? 0 : Math.round(usd * rate * 100) / 100;
			const dep = result.dep || a.dep_status || '';
			const spec = result.spec || {};
			Object.keys(spec).forEach(k => { if (spec[k] === AppleCheck.CTO && String(a[k] || '').trim()) delete spec[k]; });

			await qry_save_sickw_bk.run({ p: {
				asset_id: assetId, serial: serial, type: 'full', service: svc.id,
				mdm: result.mdm, fmi: result.fmi, dep: result.dep || '', spec: spec,
				text: reply.text.slice(0, 4000),
				cost_usd: usd, rate: rate, cost_gbp: costGbp, from_history: reused,
				fee_desc: 'SickW ' + svc.label + ' ($' + usd.toFixed(2) + (exact ? '' : ' est.') + ' at ' + rate.toFixed(4) + ')',
				want_status: AppleCheck.wantedStatus(result.mdm, result.fmi, dep),
				user: appsmith.store.userName || appsmith.user.email || ''
			} });

			const locked = result.mdm === 'ON' || result.fmi === 'ON';
			showAlert((a.asset_ref || serial) + ': ' + (locked ? 'LOCKS YES – apply blue sticker' : 'No locks') +
				' (MDM ' + result.mdm + ', FMI ' + result.fmi + (dep ? ', DEP ' + dep : '') + ')' +
				(reused ? '' : ' · $' + usd.toFixed(2) + (exact ? '' : ' est.')) + (after != null ? ' · balance $' + after.toFixed(2) : ''), locked ? 'warning' : 'success');
		} catch (e) {
			showAlert((a.asset_ref || serial) + ': SickW check failed: ' + e.message, 'error');
		} finally {
			if (turn) await storeValue('sickwBusy', null);
			await AppleCheck.setPending(assetId, false);
			await qry_booked_assets.run();
		}
	},

	// SickW account balance in dollars (free call), or null if it can't be read.
	balance: async () => {
		try {
			const r = await qry_sickw_balance.run();
			if (r && typeof r === 'object' && r.balance != null) return Number(String(r.balance).replace(/[^\d.-]/g, ''));
			const s = (typeof r === 'string' ? r : JSON.stringify(r || '')).replace(/<[^>]*>/g, ' ');
			const m = s.match(/-?\d+(?:\.\d+)?/);
			return m ? Number(m[0]) : null;
		} catch (e) { return null; }
	},

	usdToGbp: async () => {
		try {
			const r = await qry_fx_usd_gbp.run();
			const v = Number(r?.rates?.GBP);
			return v > 0.3 && v < 2 ? v : AppleCheck.FALLBACK_RATE;
		} catch (e) { return AppleCheck.FALLBACK_RATE; }
	},

	wantedStatus: (mdm, fmi, dep) => {
		const S = AppleCheck.ST;
		if (mdm === 'ON' && fmi === 'ON') return S.BOTH;
		if (mdm === 'ON') return dep === 'Yes' ? S.MDM_DEP_ON : S.MDM;
		if (fmi === 'ON') return S.ICLOUD;
		if (mdm === 'OFF' && fmi === 'OFF') return dep === 'Yes' ? S.MDM_OFF_DEP_ON : dep === 'No' ? S.NO_LOCKS : null;
		return null;
	},

	/* ---------- Reading SickW's reply (from the Apple Lock Checker app) ---------- */

	readReply: (data) => {
		let j = data;
		if (typeof data === 'string') { try { j = JSON.parse(data); } catch (e) { j = null; } }
		let raw = j && typeof j === 'object' ? j.result : data;
		if (raw && typeof raw === 'object') raw = Object.keys(raw).map(k => k + ': ' + raw[k]).join('\n');
		const text = String(raw == null ? '' : raw).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
			.replace(/&bull;/g, '\u2022').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').trim();
		const code = (text.match(/\b([ABEST]\d\d|R0\d)\b(?=\s*:)/) || [])[1] || '';
		return { text: text, code: code, status: String((j && j.status) || '').toLowerCase() };
	},

	field: (text, re) => {
		const m = text.match(re);
		if (!m) return null;
		const v = m[1].trim().toUpperCase();
		if (/^(YES|ON|LOCKED|ENABLED|TRUE|ACTIVE)$/.test(v)) return 'ON';
		if (/^(NO|OFF|UNLOCKED|DISABLED|FALSE|INACTIVE)$/.test(v)) return 'OFF';
		return v.replace(/[^A-Z0-9 \/.-]/g, '').slice(0, 40) || null;
	},

	parseLocks: (text) => ({
		mdm: AppleCheck.field(text, /^\s*MDM(?:\s+(?:Lock|Status))*\s*:\s*(.+)$/im),
		fmi: AppleCheck.field(text, /^\s*(?:FMI(?:\s+(?:Lock|Status))*|Find My(?: iPhone| Mac| iPad| Device)?|iCloud Lock)\s*:\s*(.+)$/im)
	}),

	friendly: (code, text) => {
		if (code === 'A05') return 'SickW is blocking Orbit because IPv4 security is on in the SickW account (API Access page). Add the Orbit server IP there or switch it off.';
		if (code === 'B01') return 'The SickW balance has run out. Top it up, then try again.';
		if (/^A/.test(code)) return 'SickW rejected the account key (' + code + '). Check the key in the SickW datasource.';
		if (/^S/.test(code) || /not allowed to use this service/i.test(text)) return 'SickW has changed or switched off this service (' + (code || 'not allowed') + ').';
		return String(text || 'No reply from SickW').slice(0, 200);
	},

	depFrom: (text) => {
		const m = String(text).match(/^\s*DEP(?: Enrolled| Status)?\s*:\s*(Yes|No)\b/im);
		return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() : '';
	},

	toResult: (reply, type) => {
		const locks = AppleCheck.parseLocks(reply.text);
		const spec = type === 'full' ? AppleCheck.parseSpec(reply.text) : null;
		if (locks.mdm || locks.fmi) {
			return { ok: true, mdm: locks.mdm || 'SEE NOTE', fmi: locks.fmi || 'SEE NOTE', spec: spec, dep: AppleCheck.depFrom(reply.text) };
		}
		if (/^[ABS]\d\d$/.test(reply.code) || /not allowed to use this service/i.test(reply.text)) {
			return { fatal: true, message: AppleCheck.friendly(reply.code, reply.text) };
		}
		if (reply.status === 'success') { // paid for, but worded in a way we don't know: keep it
			return { ok: true, mdm: 'SEE NOTE', fmi: 'SEE NOTE', spec: spec, dep: AppleCheck.depFrom(reply.text) };
		}
		return { ok: false, message: AppleCheck.friendly(reply.code, reply.text) };
	},

	/* ---------- Spec, written the way MBH writes it (from the Apple Lock Checker app) ---------- */

	parseSpec: (text) => {
		const get = (name) => ((text.match(new RegExp('^\\s*' + name + '\\s*:\\s*(.+)$', 'im')) || [])[1] || '').trim();
		const desc = (get('Model Description') || get('Config Description') || get('Device Configuration')).toUpperCase();
		const product = get('Product Description') + ' ' + get('Model');
		const lines = text.split('\n').filter(l => /^\s*\u2022/.test(l))
			.map(l => l.replace(/^\s*\u2022\s*/, '').trim().toUpperCase())
			.filter(l => !/^NO /.test(l));
		const find = (re) => { for (let i = 0; i < lines.length; i++) { const m = lines[i].match(re); if (m) return m; } return desc.match(re); };
		const cap = (w) => w.charAt(0) + w.slice(1).toLowerCase();
		const out = {};
		let m, name = '';

		// The chip is in the component list when SickW gives one; for built-to-order Macs it is only in the model name.
		const chip = find(/\bAPPLE (M\d)( PRO| MAX| ULTRA)?\b/) || (get('Model') + ' ' + get('Product Description')).toUpperCase().match(/\b(M\d)( PRO| MAX| ULTRA)?\b/);
		if (chip) {
			name = chip[1] + (chip[2] ? ' ' + cap(chip[2].trim()) : '');
			const cpu = find(/(\d+)(?:C|-CORE) CPU/), gpu = find(/(\d+)(?:C|-CORE) GPU/);
			out.cpu = name + (cpu ? ' ' + cpu[1] + ' Cores' : '');
			if (gpu) out.graphics = name + ' ' + gpu[1] + ' Cores';
		} else if ((m = find(/([\d.]+)\s?GHZ\s+(?:([A-Z]+|\d+)-CORE\s+)?INTEL CORE (I\d)/))) {
			const cores = m[2] ? (/^\d+$/.test(m[2]) ? m[2] + ' Core' : cap(m[2]) + ' Core') + ' ' : '';
			out.cpu = m[3].toLowerCase() + ' ' + cores + '@ ' + Number(m[1]).toFixed(2) + 'GHz';
		}
		if (!out.graphics) {
			if ((m = find(/RADEON (PRO )?(\w+)/))) out.graphics = 'Radeon ' + (m[1] ? 'Pro ' : '') + m[2];
			else if ((m = find(/INTEL (IRIS PLUS|IRIS PRO|IRIS|UHD|HD)( GRAPHICS( \d+)?)?/))) {
				out.graphics = 'Intel ' + m[1].replace(/IRIS|PLUS|PRO/g, cap) + (m[3] || '');
			}
		}
		const pair = find(/\/(\d+)GB\/(\d+)(GB|TB)\b/);
		if ((m = find(/^(\d+)GB\b.*\bMEMORY\b/))) out.ram = m[1] + 'GB'; else if (pair) out.ram = pair[1] + 'GB';
		if ((m = find(/\b(\d+)(GB|TB)\b.*\b(?:SSD|FLASH STORAGE)\b/))) out.hdd = m[1] + m[2];
		else if (pair) out.hdd = pair[2] + pair[3];
		else if ((m = desc.match(/\b(\d{2,4})(GB|TB|G)\b(?!\s*RAM)/)) && /IPHONE|IPAD|512G|256G|128G/.test(desc)) out.hdd = m[1] + (m[2] === 'TB' ? 'TB' : 'GB');

		if ((m = product.match(/\b(20[0-3]\d)\b/))) out.year = m[1];
		if ((m = desc.match(/\bMB([PA]) (\d\d(?:\.\d)?)\b/))) {
			out.screen = m[2].replace(/\.0$/, '');
			// Built-to-order Macs give a rounded size ("MBP 14"): use Apple's exact size for Apple-chip models.
			if (chip) out.screen = ({ P14: '14.2', P16: '16.2', A15: '15.3', A13: chip[1] === 'M1' ? '13.3' : '13.6' })[m[1] + out.screen] || out.screen;
			const y = Number(out.year || 0);
			const res = { '14.2': '3024 x 1964', '16.2': '3456 x 2234', '16': '3072 x 1920', '13.6': '2560 x 1664', '15.3': '2880 x 1864' };
			out.resolution = res[out.screen] || '';
			if (out.screen === '13.3' && (y >= 2018 || (m[1] === 'P' && y >= 2014))) out.resolution = '2560 x 1600';
			if (out.screen === '15.4' && y >= 2014) out.resolution = '2880 x 1800';
		}
		const look = [desc].concat(lines.filter(l => /^(MACBOOK|IMAC|IPAD|IPHONE)/.test(l))).join(' ');
		const colours = [[/\bSPACE BLACK\b/, 'Space Black'], [/\b(SPACE GR[AE]Y|SPG|SG)\b/, 'Space Grey'], [/\b(SILVER|SLV|SL)\b/, 'Silver'],
			[/\bROSE GOLD\b/, 'Rose Gold'], [/\bGOLD\b/, 'Gold'], [/\bSTARLIGHT\b/, 'Starlight'], [/\bMIDNIGHT\b/, 'Midnight']];
		for (let i = 0; i < colours.length && !out.colour; i++) if (colours[i][0].test(look)) out.colour = colours[i][1];
		let name2 = (get('Model') || get('Product Description')).replace(/,\s*/g, ', ');
		if (/^(MacBook|iMac|Mac |iPad|iPhone)/i.test(name2)) {
			if (chip && !/\bM\d/.test(name2)) name2 = name2.replace('(', '(' + name + ', ');
			out.modelId = name2;
		}
		if ((m = get('Model Number').match(/^A\d{4}$/i))) out.model = m[0].toUpperCase();
		else out.model = AppleCheck.aNumber(desc, out, name2 + ' ' + lines.join(' '), name);
		Object.keys(out).forEach(k => { if (!out[k]) delete out[k]; });
		// Built-to-order (CTO) Macs: SickW gives no component list, so flag what still needs checking by hand.
		if (/\bCTO\b/.test(desc)) ['ram', 'hdd'].forEach(k => { if (!out[k]) out[k] = AppleCheck.CTO; });
		return out;
	},

	// SickW rarely gives the A number, so work it out from the size, year and chip. Blank when not certain.
	aNumber: (desc, spec, words, chip) => {
		const pro = /\bMBP\b/.test(desc), air = /\bMBA\b/.test(desc), y = Number(spec.year || 0), size = parseFloat(spec.screen || 0);
		const four = /FOUR THUNDERBOLT|4 TBT/i.test(words), two = /TWO THUNDERBOLT|2 TBT/i.test(words);
		chip = chip || '';
		if (chip) {
			if (air) return { 'M1 13.3': 'A2337', 'M2 13.6': 'A2681', 'M2 15.3': 'A2941', 'M3 13.6': 'A3113', 'M3 15.3': 'A3114' }[chip + ' ' + size] || '';
			if (!pro) return '';
			if (size === 13.3) return /^M[12]$/.test(chip) ? 'A2338' : '';
			if (/^M1 (Pro|Max)$/.test(chip)) return { 14.2: 'A2442', 16.2: 'A2485' }[size] || '';
			if (/^M2 (Pro|Max)$/.test(chip)) return { 14.2: 'A2779', 16.2: 'A2780' }[size] || '';
			if (chip === 'M3' && size === 14.2) return 'A2918';
			if (/^M3 (Pro|Max)$/.test(chip)) return { 14.2: 'A2992', 16.2: 'A2991' }[size] || '';
			return '';
		}
		if (!/^i\d/.test(spec.cpu || '')) return '';
		if (air && size === 13.3) return y === 2020 ? 'A2179' : y === 2018 || y === 2019 ? 'A1932' : '';
		if (!pro) return '';
		if (size === 16 && y === 2019) return 'A2141';
		if (size === 15.4) return y === 2018 || y === 2019 ? 'A1990' : y === 2016 || y === 2017 ? 'A1707' : '';
		if (size === 13.3 && four !== two) {
			if (y === 2020) return four ? 'A2251' : 'A2289';
			if (y === 2019) return four ? 'A1989' : 'A2159';
			if (y === 2018) return four ? 'A1989' : '';
			if (y === 2016 || y === 2017) return four ? 'A1706' : 'A1708';
		}
		return '';
	}
}