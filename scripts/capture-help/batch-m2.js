async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-2-canvas-gis-vertex';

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
      src: `./assets/help/modul-2-canvas-gis-vertex/${slug}.png`,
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

  // Load & simulate Demo 15 (SPAM Terpadu Multi-Zona)
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(400);
  await page.locator('[data-testid="demo-simulation-select"]').selectOption('demo-15-complete-municipal-spam');
  await page.waitForTimeout(300);
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2800);

  // 01: Full simulated Demo 15 canvas
  results.push(await capture('m2-s01', '01-kanvas-demo15-hasil', [
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'Kanvas Jaringan Hasil Simulasi',
      description: 'Demo 15 (SPAM Terpadu Multi-Zona) tampil dengan warna tekanan node dan pipa hasil simulasi nyata.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="statusbar-asset-counts"]',
      label: 'Statistik Aset Aktif',
      description: 'Menunjukkan 12 node dan 12 link yang sedang aktif pada kanvas GIS.',
      badgePosition: 'top-left',
    },
  ]));

  // 02: Drawing tools palette
  results.push(await capture('m2-s02', '02-alat-gambar-peta', [
    {
      selector: 'button[aria-label="Pilih (Esc)"]',
      label: 'Alat Pilih (1)',
      description: 'Gunakan untuk memilih node/pipa atau memindahkan posisi simpul di peta.',
      badgePosition: 'top-right',
    },
    {
      selector: 'button[aria-label="Junction"]',
      label: 'Tambah Junction (2)',
      description: 'Klik di peta untuk menaruh titik sambungan atau kebutuhan air pelanggan.',
      badgePosition: 'top-right',
    },
    {
      selector: 'button[aria-label="Pipa (Pipe)"]',
      label: 'Gambar Pipa (5)',
      description: 'Hubungkan dua simpul dengan pipa lurus maupun berbelok mengikuti jalan.',
      badgePosition: 'bottom-right',
    },
    {
      selector: 'button[aria-label="Titik Pelanggan"]',
      label: 'Titik Pelanggan (8)',
      description: 'Tambahkan sambungan rumah (SR) yang terhubung ke jaringan distribusi.',
      badgePosition: 'bottom-right',
    },
  ]));

  // 03: BPS Location search dropdown
  const searchInput = page.locator('[data-testid="bps-location-search-input"]');
  await searchInput.click();
  await searchInput.fill('Bandung');
  await page.waitForTimeout(1000);
  const ddCount = await page.locator('[data-testid="bps-location-search-dropdown"]').count();
  results.push(await capture('m2-s03', '03-cari-wilayah-bps', ddCount > 0 ? [
    {
      selector: '[data-testid="bps-location-search-input"]',
      label: 'Kolom Cari Wilayah',
      description: 'Ketik nama kota, kecamatan, atau desa di Indonesia untuk berpindah lokasi peta.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="bps-location-search-dropdown"]',
      label: 'Hasil Wilayah BPS',
      description: 'Pilih salah satu hasil untuk langsung memusatkan peta ke lokasi tersebut.',
      badgePosition: 'bottom-right',
    },
  ] : [
    {
      selector: '[data-testid="bps-location-search-input"]',
      label: 'Kolom Cari Wilayah',
      description: 'Ketik nama kota, kecamatan, atau desa untuk lompat cepat ke lokasi studi.',
      badgePosition: 'bottom-left',
    },
  ]));
  await searchInput.fill('');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 04: Basemap switcher menu
  await page.locator('[data-testid="basemap-switcher-btn"]').click();
  await page.waitForTimeout(400);
  results.push(await capture('m2-s04', '04-pilihan-basemap', [
    {
      selector: '[data-testid="basemap-switcher-menu"]',
      label: 'Pilihan 7 Peta Dasar',
      description: 'Ganti latar antara Monochrome, Satelit, OpenStreetMap, Topo, dan Dark Canvas (over-zoom hingga 24).',
      badgePosition: 'top-left',
    },
  ]));
  await page.locator('[data-testid="basemap-switcher-btn"]').click();
  await page.waitForTimeout(350);

  // 05: Dark mode / Dark Canvas
  await page.locator('button[aria-label="Mode Gelap"]').click();
  await page.waitForTimeout(700);
  results.push(await capture('m2-s05', '05-dark-canvas', [
    {
      selector: 'button[aria-label="Mode Terang"], button[aria-label="Mode Gelap"]',
      label: 'Tombol Tema Gelap/Terang',
      description: 'Mengaktifkan mode gelap sekaligus mengganti peta ke Dark Canvas agar warna pipa tetap kontras.',
      badgePosition: 'bottom-left',
    },
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'Tampilan Dark Canvas',
      description: 'Nyaman digunakan untuk pemeriksaan jaringan jangka panjang tanpa silau.',
      badgePosition: 'top-right',
    },
  ]));
  // Switch back to Light mode for clear bright documentation shots
  await page.locator('button[aria-label="Mode Terang"], button[aria-label="Mode Gelap"]').first().click();
  await page.waitForTimeout(600);

  // 06: Right-click WGS84 coordinate copy menu on empty map area
  const mapBox = await page.locator('[data-testid="gis-map-viewport"]').boundingBox();
  await page.mouse.click(mapBox.x + mapBox.width * 0.22, mapBox.y + mapBox.height * 0.35, { button: 'right' });
  await page.waitForTimeout(450);
  results.push(await capture('m2-s06', '06-salin-koordinat-wgs84', [
    {
      selector: '[data-testid="map-context-menu"]',
      label: 'Menu Koordinat WGS84',
      description: 'Klik kanan area peta untuk menyalin titik lintang-bujur EPSG:4326 format Lat, Lng atau GeoJSON.',
      badgePosition: 'top-right',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 07: Active Pipe Drawing HUD
  await page.locator('button[aria-label="Pipa (Pipe)"]').click();
  await page.waitForTimeout(400);
  const hudCount = await page.locator('[data-testid="pipe-drawing-hud"]').count();
  results.push(await capture('m2-s07', '07-mode-gambar-pipa', [
    {
      selector: hudCount > 0 ? '[data-testid="pipe-drawing-hud"]' : 'button[aria-label="Pipa (Pipe)"]',
      label: 'Panel Gambar Pipa Aktif',
      description: 'Atur diameter dan kekasaran awal sebelum mengklik titik mulai dan titik akhir pipa.',
      badgePosition: 'bottom-left',
    },
    ...(await page.locator('[data-testid="map-bottom-instruction-banner"]').count() > 0 ? [{
      selector: '[data-testid="map-bottom-instruction-banner"]',
      label: 'Petunjuk Interaktif',
      description: 'Panduan singkat langkah berikutnya tampil di bawah kanvas selama alat gambar aktif.',
      badgePosition: 'top-left',
    }] : []),
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);

  // 08: Cursor DEM elevation, zoom level & unit toggle
  await page.mouse.move(mapBox.x + mapBox.width * 0.5, mapBox.y + mapBox.height * 0.5);
  await page.waitForTimeout(400);
  results.push(await capture('m2-s08', '08-zoom-elevasi-dem', [
    {
      selector: '[data-testid="map-zoom-level"]',
      label: 'Indikator Level Zoom',
      description: 'Menunjukkan skala zoom peta saat ini untuk memudahkan pengaturan detail jaringan.',
      badgePosition: 'top-left',
    },
    {
      selector: '[data-testid="cursor-unit-toggle"]',
      label: 'Satuan Elevasi & Panjang',
      description: 'Klik untuk menukar pembacaan meter (m) atau kaki (ft) pada indikator kursor DEM.',
      badgePosition: 'top-right',
    },
  ]));

  // 09: Vertex / Trace mode banner (Select Area tool)
  await page.locator('button[aria-label="Pilih Area"]').click();
  await page.waitForTimeout(400);
  results.push(await capture('m2-s09', '09-pilih-area-massal', [
    {
      selector: 'button[aria-label="Pilih Area"]',
      label: 'Alat Pilih Area (M)',
      description: 'Tarik kotak di atas kanvas untuk memilih banyak node dan pipa sekaligus untuk pengeditan massal.',
      badgePosition: 'top-right',
    },
    ...(await page.locator('[data-testid="map-bottom-instruction-banner"]').count() > 0 ? [{
      selector: '[data-testid="map-bottom-instruction-banner"]',
      label: 'Instruksi Seleksi Area',
      description: 'Seret kursor membentuk kotak untuk menyorot sejumlah aset secara bersamaan.',
      badgePosition: 'top-left',
    }] : []),
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 10: Responsive Tablet/Mobile header & canvas layout (768x432 keeps 16:9 ratio)
  await page.setViewportSize({ width: 768, height: 432 });
  await page.waitForTimeout(900);
  results.push(await capture('m2-s10', '10-tata-letak-tablet-responsif', [
    {
      selector: 'header[aria-label="Bilah Utama Indopanet"]',
      label: 'Header 2 Baris Simetris',
      description: 'Pada layar tablet/ponsel, bilah atas otomatis dirapikan jadi dua baris seimbang agar semua tombol mudah disentuh.',
      badgePosition: 'bottom-left',
    },
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'Kanvas Tanpa Overflow',
      description: 'Area peta dan panel menyesuaikan ukuran layar tanpa terpotong ke samping.',
      badgePosition: 'top-right',
    },
  ]));

  return JSON.stringify(results);
}
