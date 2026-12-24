async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-7-peta-dem-simbologi-utm';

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
      src: `./assets/help/modul-7-peta-dem-simbologi-utm/${slug}.png`,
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

  // Load & simulate Demo 15
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(400);
  await page.locator('[data-testid="demo-simulation-select"]').selectOption('demo-15-complete-municipal-spam');
  await page.waitForTimeout(300);
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2700);

  // Open Peta & Layer left panel
  await page.locator('[data-testid="left-rail-tab-map"]').click();
  await page.waitForTimeout(550);

  // 01: Symbology nodes section
  results.push(await capture('m7-s01', '01-simbologi-node-dan-tema', [
    {
      selector: 'aside',
      label: 'Simbologi Node & Tema',
      description: 'Pilih atribut pewarnaan node (Tekanan, Elevasi, Kebutuhan), skala warna, dan simpan sebagai Tema.',
      badgePosition: 'top-right',
    },
  ]));

  // Enable Map Legends checkbox so canvas shows floating legend
  if (await page.locator('[data-testid="toggle-map-legends-checkbox"]').count() > 0) {
    await page.locator('[data-testid="toggle-map-legends-checkbox"]').check();
    await page.waitForTimeout(450);
  }

  // 02: Floating Map Legend + Links Symbology
  const scrollContainer = page.locator('aside .overflow-y-auto').first();
  if (await scrollContainer.count() > 0) {
    await scrollContainer.evaluate((el) => { el.scrollTop = 360; });
    await page.waitForTimeout(350);
  }
  results.push(await capture('m7-s02', '02-simbologi-tautan-dan-legenda', [
    {
      selector: 'aside',
      label: 'Simbologi Tautan / Pipa',
      description: 'Atur warna dan ketebalan pipa berdasarkan debit, kecepatan, atau kehilangan tekan.',
      badgePosition: 'top-right',
    },
    ...(await page.locator('[data-testid="map-floating-legends"]').count() > 0 ? [{
      selector: '[data-testid="map-floating-legends"]',
      label: 'Legenda Aktif di Peta',
      description: 'Menampilkan rentang warna hasil simulasi secara langsung di atas kanvas.',
      badgePosition: 'bottom-left',
    }] : []),
  ]));

  // 03: Heatmap / Contours IDW section turned ON
  await page.locator('[data-testid="heatmap-section-toggle"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.locator('[data-testid="heatmap-section-toggle"]').click();
  await page.waitForTimeout(350);
  if (await page.locator('[data-testid="heatmap-toggle-checkbox"]').count() > 0) {
    await page.locator('[data-testid="heatmap-toggle-checkbox"]').check();
    await page.waitForTimeout(800);
  }
  results.push(await capture('m7-s03', '03-heatmap-kontur-idw', [
    {
      selector: '[data-testid="symbology-heatmap-section"]',
      label: 'Pengaturan Heatmap & Kontur',
      description: 'Aktifkan gradasi warna dan garis kontur tekanan atau elevasi di seluruh area layanan.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'Overlay Heatmap pada Kanvas',
      description: 'Memudahkan melihat zona bertekanan rendah maupun tinggi secara visual.',
      badgePosition: 'bottom-right',
    },
  ]));

  // Turn heatmap off so later map query/print stay crisp
  if (await page.locator('[data-testid="heatmap-toggle-checkbox"]').count() > 0) {
    await page.locator('[data-testid="heatmap-toggle-checkbox"]').uncheck();
    await page.waitForTimeout(350);
  }

  // 04: Map Labels Section
  await page.locator('[data-testid="map-labels-toggle"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.locator('[data-testid="map-labels-toggle"]').click();
  await page.waitForTimeout(350);
  results.push(await capture('m7-s04', '04-label-anotasi-peta', [
    {
      selector: '[data-testid="map-labels-section"]',
      label: 'Anotasi Label Peta',
      description: 'Tambahkan teks keterangan bebas langsung di koordinat peta untuk kebutuhan laporan dan cetak.',
      badgePosition: 'top-right',
    },
  ]));

  // 05: Map Query Section
  await page.locator('[data-testid="map-query-toggle"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.locator('[data-testid="map-query-toggle"]').click();
  await page.waitForTimeout(350);
  if (await page.locator('[data-testid="map-query-apply-btn"]').count() > 0) {
    await page.locator('[data-testid="map-query-apply-btn"]').click();
    await page.waitForTimeout(550);
  }
  results.push(await capture('m7-s05', '05-filter-map-query', [
    {
      selector: '[data-testid="map-query-section"]',
      label: 'Filter Kondisi (Map Query)',
      description: 'Saring node atau pipa berdasarkan ambang tekanan, kecepatan, atau diameter secara instan.',
      badgePosition: 'top-right',
    },
  ]));

  // 06: Projection / UTM Sync Section (17 zona UTM Indonesia 46N-54S)
  await page.locator('[data-testid="sync-utm-zone-btn"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  results.push(await capture('m7-s06', '06-proyeksi-utm-nkri', [
    {
      selector: '[data-testid="sync-display-crs-btn"]',
      label: 'Sinkron CRS Tampilan',
      description: 'Beralih antara WGS84 (EPSG:4326) dan koordinat meter UTM setempat.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="sync-utm-zone-btn"]',
      label: 'Sinkron Zona UTM (17 Zona)',
      description: 'Menyesuaikan 17 zona UTM wilayah Indonesia (46N–54S) agar perhitungan panjang pipa akurat.',
      badgePosition: 'bottom-right',
    },
  ]));

  // 07: Close left panel & open Basemap switcher showing 7 basemaps + Dark Canvas
  await page.locator('[data-testid="left-rail-tab-map"]').click();
  await page.waitForTimeout(350);
  await page.locator('[data-testid="basemap-switcher-btn"]').click();
  await page.waitForTimeout(400);
  results.push(await capture('m7-s07', '07-basemap-satelit-overzoom', [
    {
      selector: '[data-testid="basemap-switcher-menu"]',
      label: 'Daftar 7 Lapisan Peta Dasar',
      description: 'Pilih Monochrome, OpenStreetMap, Dark Canvas, Satelit, Hybrid, Topo, atau Grid CAD (maxZoom: 24).',
      badgePosition: 'top-left',
    },
  ]));
  await page.locator('[data-testid="basemap-switcher-btn"]').click();
  await page.waitForTimeout(300);

  // 08: Open Map Print Layout Modal (WYSIWYG A4/A3/A2)
  await page.locator('[data-testid="toolbar-map-print-btn"]').click();
  await page.waitForTimeout(1000);
  results.push(await capture('m7-s08', '08-layout-cetak-peta', [
    {
      selector: '[data-testid="map-print-preview-canvas"]',
      label: 'Pratinjau Lembar Cetak WYSIWYG',
      description: 'Tampilan nyata peta lengkap dengan kop gambar, legenda, skala grafis, dan grid koordinat.',
      badgePosition: 'top-left',
    },
  ]));

  // 09: Zoom / Controls in Map Print Layout (change preview zoom or switch orientation so view is distinct!)
  const orientBtn = page.locator('[data-testid="map-print-modal"] button').filter({ hasText: /Potret|Portrait/i }).first();
  if (await orientBtn.count() > 0) {
    await orientBtn.click();
  } else {
    await page.locator('[data-testid="map-print-modal"] button[aria-label="Perbesar pratinjau"]').click();
  }
  await page.waitForTimeout(700);
  results.push(await capture('m7-s09', '09-pengaturan-kop-dan-ukuran', [
    {
      selector: '[data-testid="map-print-modal"] > div',
      label: 'Pengaturan Ukuran & Ekspor',
      description: 'Ubah ukuran kertas A4/A3/A2, orientasi lanskap/potret, serta unduh langsung ke PNG atau PDF.',
      badgePosition: 'top-right',
    },
  ]));

  // 10: Close Map Print modal & show zoom preview button check
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
  results.push(await capture('m7-s10', '10-tombol-cetak-dan-peta-final', [
    {
      selector: '[data-testid="toolbar-map-print-btn"]',
      label: 'Pintasan Layout Cetak Peta',
      description: 'Dapat diakses kapan saja dari bilah atas untuk menghasilkan peta laporan siap cetak.',
      badgePosition: 'bottom-left',
    },
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'Jaringan Siap Cetak',
      description: 'Peta aktif dengan tema warna, legenda, dan proyeksi UTM yang telah disinkronkan.',
      badgePosition: 'top-right',
    },
  ]));

  return JSON.stringify(results);
}
