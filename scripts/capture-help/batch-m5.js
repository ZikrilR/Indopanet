async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-5-data-operasional';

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
      src: `./assets/help/modul-5-data-operasional/${slug}.png`,
      diskPath,
      viewportWidth: dims.vw,
      viewportHeight: dims.vh,
      verified: true,
      callouts,
    };
  };

  const openOpItem = async (rx) => {
    await page.locator('header button[aria-label="Data Operasional"]').click();
    await page.waitForTimeout(350);
    await page.locator('.ipn-menu-enter button, [role="menu"] button').filter({ hasText: rx }).first().click();
    await page.waitForTimeout(550);
  };

  const results = [];
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2000);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);

  // Load Demo 06 (Pompa 3-Titik + Tangki Otomatis)
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(400);
  await page.locator('[data-testid="demo-simulation-select"]').selectOption('demo-06-pump-tank-controls');
  await page.waitForTimeout(300);
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2500);

  // 01: Operational Data dropdown menu open
  await page.locator('header button[aria-label="Data Operasional"]').click();
  await page.waitForTimeout(400);
  results.push(await capture('m5-s01', '01-menu-data-operasional', [
    {
      selector: 'header button[aria-label="Data Operasional"]',
      label: 'Ikon Data Operasional',
      description: 'Buka menu Pola Waktu, Kurva, Pustaka Pompa/Pipa, Kontrol, Aturan, Atribut Kustom, dan Georeferensi.',
      badgePosition: 'top-left',
    },
    {
      selector: '.ipn-menu-enter, [role="menu"]',
      label: '8 Pilihan Data Operasional',
      description: 'Pilih jenis data operasional yang ingin diedit tanpa harus mencari di dalam pengaturan lain.',
      badgePosition: 'top-right',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 02: Pola Waktu (Patterns)
  await openOpItem(/Pola Waktu/i);
  results.push(await capture('m5-s02', '02-pola-kebutuhan-24jam', [
    {
      selector: '[role="dialog"] > div',
      label: 'Editor Pola Waktu 24 Jam',
      description: 'Atur pengali kebutuhan air per jam untuk simulasi periode panjang (EPS).',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 03: Kurva Pompa & Tangki
  await openOpItem(/Kurva Pompa/i);
  results.push(await capture('m5-s03', '03-kurva-pompa-dan-tangki', [
    {
      selector: '[role="dialog"] > div',
      label: 'Editor Kurva Karakteristik',
      description: 'Lihat grafik dan tabel titik Debit–Head pompa, efisiensi, rugi katup, serta volume tangki.',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 04: Pustaka Pompa
  await openOpItem(/Pustaka Pompa/i);
  results.push(await capture('m5-s04', '04-pustaka-pompa', [
    {
      selector: '[role="dialog"] > div',
      label: 'Pustaka Pompa Siap Pakai',
      description: 'Kelola spesifikasi dan kurva pompa standar yang bisa dipakai berulang di proyek lain.',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 05: Pustaka Pipa
  await openOpItem(/Pustaka Pipa/i);
  results.push(await capture('m5-s05', '05-pustaka-pipa', [
    {
      selector: '[role="dialog"] > div',
      label: 'Pustaka Material & Pipa',
      description: 'Daftar standar material pipa (PVC, HDPE, GI, Ductile Iron) beserta koefisien kekasaran.',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 06: Kontrol Sederhana (Visual)
  await openOpItem(/Kontrol Sederhana/i);
  if (await page.locator('[data-testid="ctrl-mode-visual"]').count() > 0) {
    await page.locator('[data-testid="ctrl-mode-visual"]').click();
    await page.waitForTimeout(350);
  }
  results.push(await capture('m5-s06', '06-kontrol-sederhana-visual', [
    {
      selector: '[role="dialog"] > div',
      label: 'Kontrol Sederhana (Mode Visual)',
      description: 'Atur kondisi buka/tutup pompa atau katup berdasarkan level tangki, tekanan, atau jam operasi.',
      badgePosition: 'top-left',
    },
  ]));

  // 07: Kontrol Sederhana (Teks)
  if (await page.locator('[data-testid="ctrl-mode-text"]').count() > 0) {
    await page.locator('[data-testid="ctrl-mode-text"]').click();
    await page.waitForTimeout(350);
  }
  results.push(await capture('m5-s07', '07-kontrol-sederhana-teks', [
    {
      selector: '[role="dialog"] > div',
      label: 'Kontrol Sederhana (Mode Teks)',
      description: 'Format asli EPANET untuk penyuntingan atau penyalinan aturan secara massal.',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 08: Aturan Berbasis Rule ([RULES])
  await openOpItem(/Aturan Berbasis Rule/i);
  results.push(await capture('m5-s08', '08-aturan-logika-rules', [
    {
      selector: '[role="dialog"] > div',
      label: 'Editor Aturan ([RULES])',
      description: 'Susun skenario operasi otomatis IF–THEN–ELSE dengan banyak syarat sekaligus.',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 09: Atribut Kustom
  await openOpItem(/Atribut Kustom/i);
  results.push(await capture('m5-s09', '09-atribut-kustom-aset', [
    {
      selector: '[role="dialog"] > div',
      label: 'Atribut Kustom Aset',
      description: 'Tambahkan kolom informasi internal (nomor aset, tahun pasang, lokasi RW) pada node/pipa.',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);

  // 10: Active simulation canvas showing pump + tank operational controls running
  results.push(await capture('m5-s10', '10-hasil-kontrol-simulasi-eps', [
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'Hasil Kontrol Pompa & Tangki',
      description: 'Demo 06 menunjukkan respons level tangki dan aliran pompa terhadap pola serta kontrol otomatis.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="statusbar-asset-counts"]',
      label: 'Status Jaringan Demo 06',
      description: 'Seluruh aturan operasional otomatis dihitung langsung oleh mesin EPANET 2.2 WASM.',
      badgePosition: 'top-left',
    },
  ]));

  return JSON.stringify(results);
}
