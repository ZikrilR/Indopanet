async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-1-beranda-berkas-navigasi';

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

    // Auto-pick badge corners avoiding collisions (>3.2% x 5.2% normalized distance)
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
      // Hide transient toast notifications so screenshots stay clean
      document.querySelectorAll('[data-testid="notification-center"]').forEach((el) => {
        el.style.visibility = 'hidden';
      });
    });
    await page.waitForTimeout(250);
    const { dims, callouts } = await measureCallouts(slideId, defs);
    await page.screenshot({ path: diskPath, timeout: 20000 });
    return {
      slideId,
      src: `./assets/help/modul-1-beranda-berkas-navigasi/${slug}.png`,
      diskPath,
      viewportWidth: dims.vw,
      viewportHeight: dims.vh,
      verified: true,
      callouts,
    };
  };

  const results = [];
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2200);

  // 01: Welcome Dialog on first load
  results.push(await capture('m1-s01', '01-layar-sambutan', [
    {
      selector: '[aria-label="Selamat datang di Indopanet"] > div',
      label: 'Dialog Sambutan Indopanet',
      description: 'Pintu awal untuk membuat proyek baru, membuka berkas .inp, draf lokal, atau impor GIS.',
      badgePosition: 'top-left',
    },
  ]));

  // Dismiss Welcome dialog cleanly
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  // 02: Studio Workspace & Unified Header
  results.push(await capture('m1-s02', '02-header-terpadu', [
    {
      selector: 'header[aria-label="Bilah Utama Indopanet"]',
      label: 'Bilah Utama Terpadu',
      description: 'Satu baris di layar desktop lebar berisi Menu Berkas, alat cepat, Demo, Simulasikan, AI Agent, dan Cloud.',
      badgePosition: 'bottom-left',
    },
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'Kanvas Peta GIS',
      description: 'Area utama menggambar dan memantau jaringan distribusi air minum langsung di atas peta nyata.',
      badgePosition: 'top-right',
    },
  ]));

  // 03: File Dropdown Menu
  await page.locator('button[aria-label="Menu Berkas"]').click();
  await page.waitForTimeout(350);
  results.push(await capture('m1-s03', '03-menu-berkas', [
    {
      selector: '[data-testid="file-dropdown-menu"]',
      label: 'Menu Berkas',
      description: 'Akses cepat proyek Baru, Proyek Lokal, Impor, Ekspor, Cetak Peta, dan berkas terbaru.',
      badgePosition: 'top-right',
    },
  ]));

  // 04: Submenu Baru (New)
  await page.locator('[data-testid="file-trigger-new"]').hover();
  await page.waitForTimeout(350);
  results.push(await capture('m1-s04', '04-submenu-baru', [
    {
      selector: '[data-testid="file-submenu-flyout"]',
      label: 'Pilihan Proyek Baru',
      description: 'Buat kanvas kosong baru atau buka salah satu dari 15 jaringan Demo siap simulasi.',
      badgePosition: 'top-right',
    },
  ]));

  // 05: Submenu Impor (Import)
  await page.locator('[data-testid="file-trigger-import"]').hover();
  await page.waitForTimeout(350);
  results.push(await capture('m1-s05', '05-submenu-impor', [
    {
      selector: '[data-testid="file-submenu-flyout"]',
      label: 'Menu Impor Data',
      description: 'Muat file EPANET (.inp), proyek Indopanet (.idpnet.json / .indopanet), GIS Model Builder, titik pelanggan, atau zona DMA.',
      badgePosition: 'bottom-right',
    },
  ]));

  // 06: Submenu Ekspor (Export)
  await page.locator('[data-testid="file-trigger-export"]').hover();
  await page.waitForTimeout(350);
  results.push(await capture('m1-s06', '06-submenu-ekspor', [
    {
      selector: '[data-testid="file-submenu-flyout"]',
      label: 'Menu Ekspor Lengkap',
      description: 'Unduh hasil dalam format .inp, .dxf, .kml, .kmz, GeoJSON, Shapefile, Workbook Excel (.xlsx), maupun Laporan PDF.',
      badgePosition: 'bottom-right',
    },
  ]));

  // Close file menu
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 07: Local Projects Modal
  await page.locator('[data-testid="header-help-menu-btn"]').click();
  await page.waitForTimeout(350);
  results.push(await capture('m1-s07', '07-menu-bantuan-proyek', [
    {
      selector: '[data-testid="header-help-menu-btn"]',
      label: 'Tombol Menu & Bantuan',
      description: 'Membuka akses Proyek Lokal, panduan help.indopanet, instalasi PWA, Donasi, dan kirim masukan.',
      badgePosition: 'bottom-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 08: Cloud Collab Modal (optional cloud sync)
  await page.locator('[data-testid="toolbar-cloud-collab-btn"]').click();
  await page.waitForTimeout(500);
  results.push(await capture('m1-s08', '08-kolaborasi-cloud', [
    {
      selector: '[role="dialog"] > div',
      label: 'Modal Kolaborasi Cloud',
      description: 'Fitur opsional untuk berbagi proyek bersama tim; penyimpanan lokal (local-first) tetap aktif secara bawaan.',
      badgePosition: 'top-right',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);

  // 09: Open Demo Modal & load Demo 01 to inspect active Status Bar
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(450);
  results.push(await capture('m1-s09', '09-pilih-demo-belajar', [
    {
      selector: '[data-testid="demo-simulation-select"]',
      label: 'Daftar 15 Jaringan Demo',
      description: 'Pilih kasus gravitasi, pompa, katup, kualitas air, hingga SPAM multi-zona siap pakai.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="demo-load-and-simulate-btn"]',
      label: 'Muat & Jalankan Simulasi',
      description: 'Langsung membuka jaringan di atas peta dan menjalankan perhitungan EPANET 2.2 WASM.',
      badgePosition: 'bottom-left',
    },
  ]));
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2400);

  // 10: Active project canvas + Status Bar with asset count & unit toggle
  results.push(await capture('m1-s10', '10-statusbar-proyek-aktif', [
    {
      selector: '[data-testid="statusbar-asset-counts"]',
      label: 'Ringkasan Jumlah Aset',
      description: 'Menampilkan total node dan link aktif pada proyek yang sedang dibuka.',
      badgePosition: 'top-left',
    },
    {
      selector: '[data-testid="statusbar-unit-toggle"]',
      label: 'Ganti Satuan Cepat',
      description: 'Klik untuk beralih satuan tampilan metrik/imperial langsung tanpa membuka pengaturan.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="statusbar-demand-scenario-btn"]',
      label: 'Skenario Kebutuhan Aktif',
      description: 'Pintasan menuju pengelolaan skenario demand dan perbandingan kondisi operasi.',
      badgePosition: 'top-left',
    },
  ]));

  return JSON.stringify(results);
}
