async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-4-elevation-profile';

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
    await page.waitForTimeout(300);
    const { dims, callouts } = await measureCallouts(slideId, defs);
    await page.screenshot({ path: diskPath, timeout: 20000 });
    return {
      slideId,
      src: `./assets/help/modul-4-elevation-profile/${slug}.png`,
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

  // Load Demo 15 (has real elevation differences across P-TR transmission pipe!)
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(400);
  await page.locator('[data-testid="demo-simulation-select"]').selectOption('demo-15-complete-municipal-spam');
  await page.waitForTimeout(300);
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2600);

  // Open Table -> Pipe tab -> select first pipe ID cell
  await page.locator('button[aria-label="Tabel Data"]').click();
  await page.waitForTimeout(550);
  await page.locator('button').filter({ hasText: /^Pipa\s*\(/ }).first().click();
  await page.waitForTimeout(450);
  await page.locator('table tbody tr td').first().click();
  await page.waitForTimeout(600);

  // 01: Pipe selected in table & inspector
  results.push(await capture('m4-s01', '01-pilih-pipa-perbukitan', [
    {
      selector: 'aside',
      label: 'Inspector Pipa Terpilih',
      description: 'Buka bagian KONEKSI pada Inspector untuk mengakses tombol Profil Elevasi pipa.',
      badgePosition: 'top-left',
    },
  ]));

  // Expand KONEKSI section in right inspector (check if already visible first)
  if (await page.locator('[data-testid="inspector-open-profile-btn"]').count() === 0) {
    const koneksiBtn = page.locator('aside button').filter({ hasText: /koneksi/i }).first();
    await koneksiBtn.click();
  }
  await page.locator('[data-testid="inspector-open-profile-btn"]').waitFor({ state: 'visible', timeout: 5000 });
  await page.waitForTimeout(450);

  // 02: KONEKSI expanded showing open profile button & endpoint elevations
  results.push(await capture('m4-s02', '02-buka-profil-dari-inspector', [
    {
      selector: '[data-testid="link-endpoint-elevations"]',
      label: 'Elevasi Hulu & Hilir Pipa',
      description: 'Memperlihatkan perbandingan ketinggian simpul awal dan simpul akhir.',
      badgePosition: 'top-left',
    },
    {
      selector: '[data-testid="inspector-open-profile-btn"]',
      label: 'Tombol Profil Elevasi',
      description: 'Klik untuk membuka grafik kontur elevasi di sepanjang jalur pipa.',
      badgePosition: 'bottom-left',
    },
  ]));

  // Hide bottom table panel so Elevation Profile panel gets generous view
  await page.locator('button[aria-label="Panel bawah"]').click();
  await page.waitForTimeout(350);

  // Open Elevation Profile Modal/Panel
  await page.locator('[data-testid="inspector-open-profile-btn"]').click();
  await page.waitForTimeout(900);

  // 03: Full Elevation Profile panel
  results.push(await capture('m4-s03', '03-panel-profil-elevasi', [
    {
      selector: '[data-testid="elevation-profile-panel"]',
      label: 'Panel Profil Ketinggian Pipa',
      description: 'Menampilkan grafik elevasi tanah sepanjang jalur pipa dari node hulu hingga hilir.',
      badgePosition: 'top-left',
    },
  ]));

  // 04: Profile stats summary cards
  results.push(await capture('m4-s04', '04-ringkasan-statistik-elevasi', [
    {
      selector: '[data-testid="elevation-profile-stats"]',
      label: 'Statistik Profil Pipa',
      description: 'Mencakup panjang jalur, elevasi min/maks, serta beda tinggi untuk mendeteksi potensi air-lock.',
      badgePosition: 'bottom-left',
    },
  ]));

  // 05: Elevation Profile SVG chart
  results.push(await capture('m4-s05', '05-grafik-kontur-svg', [
    {
      selector: '[data-testid="elevation-profile-svg"]',
      label: 'Grafik Profil Ketinggian',
      description: 'Arahkan kursor di sepanjang garis profil untuk membaca jarak dan elevasi tanah tiap titik.',
      badgePosition: 'top-right',
    },
  ]));

  // 06: Hover middle of SVG to trigger tooltip
  const svgBox = await page.locator('[data-testid="elevation-profile-svg"]').boundingBox();
  await page.mouse.move(svgBox.x + svgBox.width * 0.5, svgBox.y + svgBox.height * 0.45);
  await page.waitForTimeout(450);
  results.push(await capture('m4-s06', '06-tooltip-jarak-elevasi', [
    {
      selector: '[data-testid="elevation-profile-svg"]',
      label: 'Pembacaan Titik Interaktif',
      description: 'Posisi kursor menampilkan estimasi stasiun jarak dan ketinggian permukaan lokal.',
      badgePosition: 'top-left',
    },
    ...(await page.locator('[data-testid="elevation-profile-tooltip"]').count() > 0 ? [{
      selector: '[data-testid="elevation-profile-tooltip"]',
      label: 'Tooltip Elevasi',
      description: 'Informasi presisi stasiun (m) dan elevasi (m) di titik yang sedang disorot.',
      badgePosition: 'bottom-right',
    }] : []),
  ]));

  // 07: Sync DEM & Sync UTM buttons in profile header
  const syncDefs = [];
  if (await page.locator('[data-testid="sync-profile-dem-btn"]').count() > 0) {
    syncDefs.push({
      selector: '[data-testid="sync-profile-dem-btn"]',
      label: 'Sinkron Elevasi DEM',
      description: 'Ambil ulang data ketinggian titik jalur pipa dari sumber elevasi DEM aktif.',
      badgePosition: 'bottom-left',
    });
  }
  if (await page.locator('[data-testid="sync-profile-utm-btn"]').count() > 0) {
    syncDefs.push({
      selector: '[data-testid="sync-profile-utm-btn"]',
      label: 'Sinkron UTM / Panjang',
      description: 'Menyesuaikan koordinat & panjang pipa berdasarkan zona proyeksi UTM Indonesia.',
      badgePosition: 'bottom-right',
    });
  }
  results.push(await capture('m4-s07', '07-sinkron-dem-utm', syncDefs.length > 0 ? syncDefs : [
    {
      selector: '[data-testid="elevation-profile-panel"]',
      label: 'Aksi Sinkronisasi Profil',
      description: 'Tombol sinkron DEM dan UTM terletak di bilah atas panel profil elevasi.',
      badgePosition: 'top-right',
    },
  ]));

  // 08: Snap node peak button / air-lock detector
  const peakBtnCount = await page.locator('[data-testid="snap-node-peak-btn"]').count();
  if (peakBtnCount > 0) {
    await page.locator('[data-testid="snap-node-peak-btn"]').hover();
    await page.waitForTimeout(300);
  }
  results.push(await capture('m4-s08', '08-deteksi-titik-maks-airlock', [
    {
      selector: peakBtnCount > 0 ? '[data-testid="snap-node-peak-btn"]' : '[data-testid="elevation-profile-svg"]',
      label: 'Titik Puncak / Air-Lock',
      description: 'Arahkan penanda ke titik elevasi tertinggi untuk merencanakan lokasi air valve.',
      badgePosition: 'bottom-left',
    },
  ]));

  // 09: Start & End node info footer + appurtenance strip
  const footDefs = [];
  if (await page.locator('[data-testid="elevation-appurtenance-strip"]').count() > 0) {
    footDefs.push({
      selector: '[data-testid="elevation-appurtenance-strip"]',
      label: 'Rekomendasi Perlengkapan Pipa',
      description: 'Ringkasan lokasi potensial Air Valve, Washout, dan PRV sepanjang jalur.',
      badgePosition: 'top-left',
    });
  }
  footDefs.push({
    selector: '[data-testid="elevation-profile-footer"]',
    label: 'Info Node Hulu & Hilir',
    description: 'Menampilkan ID dan elevasi titik awal serta akhir pipa secara bersebelahan.',
    badgePosition: 'top-right',
  });
  results.push(await capture('m4-s09', '09-perlengkapan-dan-footer', footDefs));

  // 10: Close button / Activate node tool
  const closeBtn = page.locator('[data-testid="close-elevation-profile"]');
  const actBtnCount = await page.locator('[data-testid="activate-node-tool-btn"]').count();
  results.push(await capture('m4-s10', '10-pasang-node-dan-tutup', [
    ...(actBtnCount > 0 ? [{
      selector: '[data-testid="activate-node-tool-btn"]',
      label: 'Pasang Node di Jalur',
      description: 'Aktifkan mode penempatan simpul baru tepat pada koordinat elevasi kritis.',
      badgePosition: 'bottom-left',
    }] : []),
    {
      selector: '[data-testid="close-elevation-profile"]',
      label: 'Tutup Panel Profil',
      description: 'Kembali ke tampilan penuh peta jaringan GIS.',
      badgePosition: 'bottom-right',
    },
  ]));
  await closeBtn.click();
  await page.waitForTimeout(300);

  return JSON.stringify(results);
}
