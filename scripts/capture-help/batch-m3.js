async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-3-asset-inspector';

  const measureCallouts = async (slideId, defs) => {
    const dims = await page.evaluate(() => ({ vw: window.innerWidth, vh: window.innerHeight }));
    const rawBoxes = [];
    for (let i = 0; i < defs.length; i++) {
      const def = defs[i];
      const box = await page.evaluate(({ sel, vw, vh, pad, idx }) => {
        const list = Array.from(document.querySelectorAll(sel)).filter((el) => {
          const r = el.getBoundingClientRect();
          const st = window.getComputedStyle(el);
          return r.width > 2 && r.height > 2 && st.visibility !== 'hidden' && st.display !== 'none' && st.opacity !== '0';
        });
        const el = list[idx || 0];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const round2 = (v) => Math.round(v * 100) / 100;
        const left = round2(clamp((r.x / vw) * 100 - pad, 0, 99.4));
        const top = round2(clamp((r.y / vh) * 100 - pad, 0, 99.4));
        const right = round2(clamp(((r.x + r.width) / vw) * 100 + pad, left + 0.6, 100));
        const bottom = round2(clamp(((r.y + r.height) / vh) * 100 + pad, top + 0.6, 100));
        return {
          top,
          left,
          width: round2(Math.max(0.6, Math.min(100 - left, right - left))),
          height: round2(Math.max(0.6, Math.min(100 - top, bottom - top))),
        };
      }, { sel: def.selector, vw: dims.vw, vh: dims.vh, pad: padPct, idx: def.index || 0 });

      if (!box) {
        throw new Error(`Selector missing for ${slideId} #${i + 1}: ${def.selector}`);
      }
      rawBoxes.push({ def, box });
    }

    const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
    const placed = [];
    const cornerPt = (box, pos) => ({
      x: pos.endsWith('right') ? box.left + box.width : box.left,
      y: pos.startsWith('bottom') ? box.top + box.height : box.top,
    });
    const callouts = rawBoxes.map(({ def, box }, idx) => {
      const preferred = def.badgePosition
        ? [def.badgePosition, ...corners.filter((c) => c !== def.badgePosition)]
        : (box.top < 6 ? ['bottom-left', 'bottom-right', 'top-left', 'top-right'] : corners);
      let chosen = preferred[0];
      for (const cand of preferred) {
        const pt = cornerPt(box, cand);
        const hit = placed.some((p) => Math.abs(p.x - pt.x) < 2.8 && Math.abs(p.y - pt.y) < 4.5);
        if (!hit) {
          chosen = cand;
          break;
        }
      }
      placed.push(cornerPt(box, chosen));
      return {
        id: idx + 1,
        label: def.label,
        description: def.description,
        box,
        badgePosition: chosen,
        verified: true,
      };
    });
    return { dims, callouts };
  };

  const capture = async (slideId, slug, defs) => {
    const diskPath = `${modDir}/${slug}.png`;
    await page.evaluate(() => {
      document.querySelectorAll('[data-testid="notification-center"]').forEach((el) => {
        el.style.visibility = 'hidden';
      });
    });
    await page.waitForTimeout(300);
    const { dims, callouts } = await measureCallouts(slideId, defs);
    await page.screenshot({ path: diskPath, timeout: 20000 });
    return {
      slideId,
      src: `./assets/help/modul-3-asset-inspector/${slug}.png`,
      diskPath,
      viewportWidth: dims.vw,
      viewportHeight: dims.vh,
      verified: true,
      callouts,
    };
  };

  const selectFirstTableRow = async (subTabText) => {
    const tabBtn = page.locator('button').filter({ hasText: new RegExp(`^${subTabText}\\s*\\(`) }).first();
    await tabBtn.click();
    await page.waitForTimeout(450);
    const row = page.locator('table tbody tr').first();
    await row.click();
    await page.waitForTimeout(550);
  };

  const results = [];
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Load & simulate Demo 15 (has Junctions, Pipes, Pump, Valve, Reservoir, Tank, Customers!)
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(400);
  await page.locator('[data-testid="demo-simulation-select"]').selectOption('demo-15-complete-municipal-spam');
  await page.waitForTimeout(300);
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2800);

  // 01: Empty Asset Inspector shortcuts
  results.push(await capture('m3-s01', '01-inspector-kosong', [
    {
      selector: '[data-testid="asset-empty-shortcuts"]',
      label: 'Pintasan Inspector Kosong',
      description: 'Saat belum ada aset dipilih, tampil tombol cepat untuk mulai menggambar atau memilih objek.',
      badgePosition: 'top-left',
    },
  ]));

  // Open Bottom Data Tables panel to pick real assets cleanly
  await page.locator('button[aria-label="Tabel Data"]').click();
  await page.waitForTimeout(600);

  // 02: Data table Junctions opened
  results.push(await capture('m3-s02', '02-tabel-pilih-aset', [
    {
      selector: 'table',
      label: 'Tabel Data Aset',
      description: 'Klik baris mana saja di tabel untuk langsung menyorot aset di peta dan membukanya di Inspector kanan.',
      badgePosition: 'top-left',
    },
  ]));

  // 03: Select Junction
  await selectFirstTableRow('Sambungan');
  results.push(await capture('m3-s03', '03-inspector-junction', [
    {
      selector: 'aside',
      label: 'Inspector Atribut Junction',
      description: 'Menampilkan Elevasi, Kebutuhan Dasar, serta hasil Tekanan dan HGL setelah simulasi.',
      badgePosition: 'top-left',
    },
  ]));

  // 04: Select Pipe
  await selectFirstTableRow('Pipa');
  results.push(await capture('m3-s04', '04-inspector-pipa', [
    {
      selector: 'aside',
      label: 'Inspector Atribut Pipa',
      description: 'Ubah diameter, panjang, atau kekasaran C dan pantau debit, kecepatan, serta headloss.',
      badgePosition: 'top-left',
    },
    ...(await page.locator('[data-testid="inspector-open-profile-btn"]').count() > 0 ? [{
      selector: '[data-testid="inspector-open-profile-btn"]',
      label: 'Tombol Profil Elevasi',
      description: 'Membuka grafik elevasi sepanjang pipa untuk mengecek potensi udara terjebak (air-lock).',
      badgePosition: 'top-right',
    }] : []),
  ]));

  // 05: Select Pump
  await selectFirstTableRow('Pompa');
  results.push(await capture('m3-s05', '05-inspector-pompa', [
    {
      selector: 'aside',
      label: 'Inspector Pompa',
      description: 'Lihat kurva pompa, daya, status hidup/mati, serta hasil aliran dan head pompa.',
      badgePosition: 'top-left',
    },
  ]));

  // 06: Select Valve
  await selectFirstTableRow('Katup');
  results.push(await capture('m3-s06', '06-inspector-katup', [
    {
      selector: 'aside',
      label: 'Inspector Katup',
      description: 'Atur tipe katup (PRV/PSV/FCV/TCV/PBV), diameter, dan nilai setting tekanan atau debit.',
      badgePosition: 'top-left',
    },
  ]));

  // 07: Select Reservoir
  await selectFirstTableRow('Reservoir');
  results.push(await capture('m3-s07', '07-inspector-reservoir', [
    {
      selector: 'aside',
      label: 'Inspector Reservoir',
      description: 'Menyimpan tinggi tekan total (Total Head), koordinat geografis, dan pola head jika ada.',
      badgePosition: 'top-left',
    },
  ]));

  // 08: Select Tank
  await selectFirstTableRow('Tangki');
  results.push(await capture('m3-s08', '08-inspector-tangki', [
    {
      selector: 'aside',
      label: 'Inspector Tangki',
      description: 'Mengatur elevasi dasar, diameter, serta level awal, minimum, dan maksimum air.',
      badgePosition: 'top-left',
    },
  ]));

  // 09: Select Customer Point
  await selectFirstTableRow('Pelanggan');
  results.push(await capture('m3-s09', '09-inspector-pelanggan', [
    {
      selector: 'aside',
      label: 'Inspector Titik Pelanggan (SR)',
      description: 'Kelola sambungan rumah, hubungan pipa/node terdekat, dan beban kebutuhan pelanggan.',
      badgePosition: 'top-left',
    },
  ]));

  // 10: Collapse bottom panel & open Pipe Elevation link button / Map Tab in RightSidePanel
  await page.locator('button[aria-label="Panel bawah"]').click();
  await page.waitForTimeout(450);
  await page.locator('[data-testid="left-rail-tab-map"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m3-s10', '10-panel-kanan-peta-layer', [
    {
      selector: '[data-testid="left-rail-tab-map"]',
      label: 'Tab Peta & Layer',
      description: 'Beralih ke pengaturan tampilan peta, simbologi warna node/pipa, serta elevasi DEM.',
      badgePosition: 'top-right',
    },
    {
      selector: 'aside',
      label: 'Panel Simbologi & Layer',
      description: 'Memudahkan penyesuaian tema warna hasil simulasi pada jaringan aktif.',
      badgePosition: 'top-left',
    },
  ]));

  return JSON.stringify(results);
}
