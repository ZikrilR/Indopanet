async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-10-gis-customer-georef';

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
      src: `./assets/help/modul-10-gis-customer-georef/${slug}.png`,
      diskPath,
      viewportWidth: dims.vw,
      viewportHeight: dims.vh,
      verified: true,
      callouts,
    };
  };

  const openFileFlyoutItem = async (triggerTestId, itemRx) => {
    await page.locator('button[aria-label="Menu Berkas"]').click();
    await page.waitForTimeout(300);
    await page.locator(`[data-testid="${triggerTestId}"]`).hover();
    await page.waitForTimeout(350);
    await page.locator('[data-testid="file-submenu-flyout"] button').filter({ hasText: itemRx }).first().click();
    await page.waitForTimeout(600);
  };

  const results = [];
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Load Demo 15 (has 6 SR customer points & 3 DMA zones!)
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(400);
  await page.locator('[data-testid="demo-simulation-select"]').selectOption('demo-15-complete-municipal-spam');
  await page.waitForTimeout(300);
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2600);

  // 01: File -> Import flyout menu
  await page.locator('button[aria-label="Menu Berkas"]').click();
  await page.waitForTimeout(300);
  await page.locator('[data-testid="file-trigger-import"]').hover();
  await page.waitForTimeout(350);
  results.push(await capture('m10-s01', '01-menu-impor-gis-dan-dma', [
    {
      selector: '[data-testid="file-submenu-flyout"]',
      label: 'Menu Impor GIS & Pelanggan',
      description: 'Akses wizard impor Titik Pelanggan, Poligon Zona DMA, Data Sensor, dan Georeferensi .inp.',
      badgePosition: 'bottom-right',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  const closeAnyDialog = async () => {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    for (let i = 0; i < 2; i++) {
      if (await page.locator('[role="dialog"]').count() === 0) break;
      const closeBtn = page.locator('[role="dialog"] button[aria-label*="Tutup"], [role="dialog"] button[aria-label*="Close"]').first();
      if (await closeBtn.count() > 0) {
        await closeBtn.click();
        await page.waitForTimeout(350);
      } else {
        break;
      }
    }
  };

  // 02: Model Builder modal (from File -> Baru -> Dari data GIS)
  await openFileFlyoutItem('file-trigger-new', /Dari data GIS/i);
  results.push(await capture('m10-s02', '02-model-builder-sumber-data', [
    {
      selector: '[data-testid="model-builder-modal"] > div',
      label: 'Wizard Pembangunan Model GIS',
      description: 'Unggah file GeoJSON, Shapefile, DXF, atau CSV untuk membangun jaringan pipa otomatis dalam 4 langkah.',
      badgePosition: 'top-left',
    },
  ]));
  await closeAnyDialog();

  // 03: Customer Point Import Wizard
  await openFileFlyoutItem('file-trigger-import', /Titik pelanggan/i);
  results.push(await capture('m10-s03', '03-impor-titik-pelanggan-sr', [
    {
      selector: '[role="dialog"] > div',
      label: 'Wizard Impor Titik Pelanggan (SR)',
      description: 'Muat koordinat rumah pelanggan dan siapkan kolom kebutuhan air untuk dialokasikan ke pipa.',
      badgePosition: 'top-left',
    },
  ]));
  await closeAnyDialog();

  // 04: Zone Import Wizard
  await openFileFlyoutItem('file-trigger-import', /^Zona$/i);
  results.push(await capture('m10-s04', '04-impor-poligon-zona-dma', [
    {
      selector: '[role="dialog"] > div',
      label: 'Wizard Impor Zona / Blok DMA',
      description: 'Masukkan batas poligon area layanan lengkap dengan pilihan zona UTM bawaan dan kolom label.',
      badgePosition: 'top-left',
    },
  ]));
  await closeAnyDialog();

  // 05: Customer Allocation Modal (from top header button)
  await page.locator('header button[aria-label="Alokasikan titik pelanggan"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m10-s05', '05-alokasi-pelanggan-ke-pipa', [
    {
      selector: '[role="dialog"] > div',
      label: 'Alokasi Titik Pelanggan',
      description: 'Sambungkan seluruh SR ke pipa atau junction terdekat dan tambahkan bebannya ke simulasi.',
      badgePosition: 'top-left',
    },
  ]));
  await closeAnyDialog();

  // 06: Georeference Modal (.inp -> WGS84)
  await openFileFlyoutItem('file-trigger-import', /Georeferensi/i);
  results.push(await capture('m10-s06', '06-georeferensi-inp-wgs84', [
    {
      selector: '[role="dialog"] > div',
      label: 'Georeferensi Koordinat (.inp)',
      description: 'Luruskan file .inp berkoordinat lokal atau UTM agar tepat berada di atas jalan nyata peta.',
      badgePosition: 'top-left',
    },
  ]));

  // 07: Switch to 2-Titik Kontrol (Affine 2-point fit) inside Georeference Modal
  const twoPtBtn = page.locator('[role="dialog"] button').filter({ hasText: /2-Titik Kontrol/i }).first();
  if (await twoPtBtn.count() > 0) {
    await twoPtBtn.click();
    await page.waitForTimeout(450);
  }
  results.push(await capture('m10-s07', '07-georeferensi-titik-kontrol', [
    {
      selector: '[role="dialog"] > div',
      label: 'Kalibrasi 2-Titik Kontrol',
      description: 'Cocokkan dua node acuan dengan koordinat lintang-bujur nyata agar rotasi dan skala presisi.',
      badgePosition: 'top-right',
    },
  ]));
  await closeAnyDialog();

  // 08: Canvas showing Demo 15 customer points & DMA network
  results.push(await capture('m10-s08', '08-kanvas-pelanggan-terhubung', [
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'SR & Zona pada Kanvas Nyata',
      description: 'Demo 15 menampilkan 6 titik pelanggan (SR) yang sudah tersambung langsung ke jalur pipa jalan.',
      badgePosition: 'top-right',
    },
  ]));

  // 09: Bottom table Pelanggan sub-tab
  await page.locator('button[aria-label="Tabel Data"]').click();
  await page.waitForTimeout(550);
  await page.locator('[aria-label="Panel Bawah Data dan Analitik"] button').filter({ hasText: /^Pelanggan\s*\(/ }).first().click();
  await page.waitForTimeout(450);
  results.push(await capture('m10-s09', '09-tabel-titik-pelanggan', [
    {
      selector: '[data-testid="data-table-customers"]',
      label: 'Tabel Data Pelanggan (SR)',
      description: 'Pantau koneksi pipa, node terhubung, dan beban kebutuhan harian setiap pelanggan.',
      badgePosition: 'top-left',
    },
  ]));

  // 10: Bottom table Zona sub-tab
  await page.locator('[aria-label="Panel Bawah Data dan Analitik"] button').filter({ hasText: /^Zona\s*\(/ }).first().click();
  await page.waitForTimeout(450);
  results.push(await capture('m10-s10', '10-tabel-zona-dma', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Tabel Ringkasan Zona DMA',
      description: 'Daftar blok layanan beserta jumlah node, panjang pipa, dan titik pelanggan di dalamnya.',
      badgePosition: 'top-left',
    },
  ]));

  return JSON.stringify(results);
}
