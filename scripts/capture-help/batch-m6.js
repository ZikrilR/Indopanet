async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-6-simulation-eps-report';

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
        if (!placed.some((p) => Math.abs(p.x - pt.x) < 2.8 && Math.abs(p.y - pt.y) < 4.5)) {
          chosen = cand;
          break;
        }
      }
      placed.push(cornerPt(box, chosen));
      return { id: idx + 1, label: def.label, description: def.description, box, badgePosition: chosen, verified: true };
    });
    return { dims, callouts };
  };

  const capture = async (slideId, slug, defs) => {
    const diskPath = `${modDir}/${slug}.png`;
    await page.evaluate(() => {
      document.querySelectorAll('[data-testid="notification-center"]').forEach((el) => { el.style.visibility = 'hidden'; });
    });
    await page.waitForTimeout(350);
    const { dims, callouts } = await measureCallouts(slideId, defs);
    await page.screenshot({ path: diskPath, timeout: 20000 });
    return {
      slideId,
      src: `./assets/help/modul-6-simulation-eps-report/${slug}.png`,
      diskPath,
      viewportWidth: dims.vw,
      viewportHeight: dims.vh,
      verified: true,
      callouts,
    };
  };

  const results = [];
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // 01: 15 Demo Simulations modal (select Demo 13 Chlorine Decay or Demo 15)
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(450);
  await page.locator('[data-testid="demo-simulation-select"]').selectOption('demo-15-complete-municipal-spam');
  await page.waitForTimeout(350);
  results.push(await capture('m6-s01', '01-modal-15-demo-simulasi', [
    {
      selector: '[data-testid="demo-simulation-select"]',
      label: 'Pilihan 15 Jaringan Demo',
      description: 'Pilih kasus gravitasi, pompa, katup, kualitas air, hingga SPAM multi-zona (17 zona UTM Indonesia).',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="demo-load-and-simulate-btn"]',
      label: 'Muat & Simulasikan',
      description: 'Buka jaringan contoh ke kanvas dan langsung hitung dengan EPANET 2.2 WASM.',
      badgePosition: 'bottom-left',
    },
  ]));
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2700);

  // 02: Simulation Settings - General & Times
  await page.locator('button[aria-label="Pengaturan Simulasi"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m6-s02', '02-pengaturan-umum-waktu', [
    {
      selector: '[aria-label="Navigasi pengaturan simulasi"]',
      label: '14 Sub-Bagian Pengaturan',
      description: 'Navigasi cepat antara Umum, Waktu, Kebutuhan (DDA/PDA), Hidraulika, Kualitas Air, dan Energi.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="sim-settings-scroll-pane"]',
      label: 'Parameter Simulasi',
      description: 'Atur satuan debit (LPS/GPM), rumus headloss, dan durasi simulasi EPS 24–48 jam.',
      badgePosition: 'top-left',
    },
  ]));

  // 03: Simulation Settings - Demands (DDA/PDA)
  await page.locator('[aria-label="Navigasi pengaturan simulasi"] button').filter({ hasText: /^Kebutuhan$/i }).first().click();
  await page.waitForTimeout(450);
  results.push(await capture('m6-s03', '03-pengaturan-kebutuhan-dda-pda', [
    {
      selector: '[data-testid="sim-settings-scroll-pane"]',
      label: 'Model Kebutuhan DDA / PDA',
      description: 'Pilih Demand Driven (DDA) atau Pressure Driven (PDA) beserta ambang tekanan layanan.',
      badgePosition: 'top-left',
    },
  ]));

  // 04: Simulation Settings - Hydraulics
  await page.locator('[aria-label="Navigasi pengaturan simulasi"] button').filter({ hasText: /^Hidraulika$/i }).first().click();
  await page.waitForTimeout(450);
  results.push(await capture('m6-s04', '04-pengaturan-hidraulika', [
    {
      selector: '[data-testid="sim-settings-scroll-pane"]',
      label: 'Opsi Hidraulika & Headloss',
      description: 'Konfigurasi rumus Hazen-Williams, Darcy-Weisbach, atau Chezy-Manning serta batas konvergensi.',
      badgePosition: 'top-left',
    },
  ]));

  // 05: Simulation Settings - Quality & Energy
  await page.locator('[aria-label="Navigasi pengaturan simulasi"] button').filter({ hasText: /^Energi$/i }).first().click();
  await page.waitForTimeout(450);
  results.push(await capture('m6-s05', '05-pengaturan-energi-tarif', [
    {
      selector: '[data-testid="sim-settings-scroll-pane"]',
      label: 'Parameter Energi & Tarif Pompa',
      description: 'Atur efisiensi pompa bawaan, tarif listrik (Rp/kWh), dan biaya daya untuk laporan energi.',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Open Simulation Report Dialog (5 tabs!)
  await page.locator('button[aria-label="Laporan Simulasi"]').click();
  await page.waitForTimeout(650);

  // 06: Report Tab 1 — .rpt interactive
  results.push(await capture('m6-s06', '06-laporan-tab-rpt', [
    {
      selector: '[data-testid="report-tab-rpt"]',
      label: 'Tab Laporan .RPT',
      description: 'Menampilkan laporan asli EPANET 2.2 dengan tautan ID aset dan seksi yang bisa diklik.',
      badgePosition: 'bottom-left',
    },
    {
      selector: '[data-testid="download-rpt-btn"]',
      label: 'Unduh .rpt',
      description: 'Simpan laporan teks diagnostik penuh ke komputer Anda.',
      badgePosition: 'top-right',
    },
  ]));

  // 07: Report Tab 2 — Neraca Air IWA
  await page.locator('[data-testid="report-tab-iwa"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m6-s07', '07-laporan-tab-iwa', [
    {
      selector: '[data-testid="report-tab-iwa"]',
      label: 'Tab Neraca Air IWA',
      description: 'Ringkasan konsumsi resmi, kehilangan air semu/fisik, dan perhitungan NRW otomatis.',
      badgePosition: 'bottom-left',
    },
  ]));

  // 08: Report Tab 3 — DMA & Sensor
  await page.locator('[data-testid="report-tab-dma"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m6-s08', '08-laporan-tab-dma-sensor', [
    {
      selector: '[data-testid="report-tab-dma"]',
      label: 'Tab DMA & Sensor',
      description: 'Evaluasi keseimbangan zona pelayanan (DMA) dan rekomendasi titik penempatan sensor tekanan/aliran.',
      badgePosition: 'bottom-left',
    },
  ]));

  // 09: Report Tab 4 — Energi Pompa
  await page.locator('[data-testid="report-tab-energy"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m6-s09', '09-laporan-tab-energi', [
    {
      selector: '[data-testid="report-tab-energy"]',
      label: 'Tab Energi Pompa',
      description: 'Estimasi pemakaian daya (kWh), efisiensi pompa, dan biaya listrik harian/bulanan.',
      badgePosition: 'bottom-left',
    },
  ]));

  // 10: Report Tab 5 — Kualitas Air
  await page.locator('[data-testid="report-tab-quality"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m6-s10', '10-laporan-tab-kualitas-air', [
    {
      selector: '[data-testid="report-tab-quality"]',
      label: 'Tab Kualitas Air',
      description: 'Pantau sisa disinfektan, umur air, serta sebaran konsentrasi sepanjang periode simulasi.',
      badgePosition: 'bottom-right',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  return JSON.stringify(results);
}
