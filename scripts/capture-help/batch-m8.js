async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-8-bottom-analysis-scenarios';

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
      src: `./assets/help/modul-8-bottom-analysis-scenarios/${slug}.png`,
      diskPath,
      viewportWidth: dims.vw,
      viewportHeight: dims.vh,
      verified: true,
      callouts,
    };
  };

  const clickBottomTab = async (rx) => {
    const panel = page.locator('[aria-label="Panel Bawah Data dan Analitik"]');
    const btn = panel.locator('button').filter({ hasText: rx }).first();
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await page.waitForTimeout(550);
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
  await page.waitForTimeout(2700);

  // Open Bottom Panel
  await page.locator('button[aria-label="Tabel Data"]').click();
  await page.waitForTimeout(600);

  // 01: Tabel Data (Pipa + Auto-sizing)
  await clickBottomTab(/^Pipa\s*\(/);
  results.push(await capture('m8-s01', '01-tabel-data-pipa-autosizing', [
    {
      selector: '[data-testid="data-table-pipes"]',
      label: 'Tabel Data Pipa & Saran Ø',
      description: 'Edit diameter, material, dan panjang langsung di sel serta lihat saran ukuran ekonomis otomatis.',
      badgePosition: 'top-left',
    },
    ...(await page.locator('[data-testid="apply-all-autosizing-btn"]').count() > 0 ? [{
      selector: '[data-testid="apply-all-autosizing-btn"]',
      label: 'Terapkan Ø Otomatis',
      description: 'Ubah seluruh pipa sesuai rekomendasi kecepatan dan kehilangan tekan sekaligus.',
      badgePosition: 'top-right',
    }] : []),
  ]));

  // 02: Profil HGL
  await clickBottomTab(/Profil HGL/i);
  results.push(await capture('m8-s02', '02-tab-profil-hgl', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Tab Profil Garis Energi (HGL)',
      description: 'Bandingkan elevasi tanah, garis energi hidraulik (HGL), dan sisa tekanan antar node.',
      badgePosition: 'top-left',
    },
  ]));

  // 03: Grafik Waktu (Time-Series)
  await clickBottomTab(/Grafik Waktu/i);
  if (await page.locator('[data-testid="chart-mode-series"]').count() > 0) {
    await page.locator('[data-testid="chart-mode-series"]').click();
    await page.waitForTimeout(450);
  }
  results.push(await capture('m8-s03', '03-tab-grafik-waktu-eps', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Grafik Waktu (Time-Series)',
      description: 'Pantau perubahan tekanan, debit, kecepatan, atau level tangki selama 24 jam simulasi.',
      badgePosition: 'top-left',
    },
  ]));

  // 04: Grafik Waktu — Distribusi Frekuensi
  if (await page.locator('[data-testid="chart-mode-frequency"]').count() > 0) {
    await page.locator('[data-testid="chart-mode-frequency"]').click();
    await page.waitForTimeout(450);
  }
  results.push(await capture('m8-s04', '04-grafik-distribusi-frekuensi', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Distribusi Frekuensi',
      description: 'Melihat seberapa sering tekanan atau kecepatan memenuhi rentang layanan yang diharapkan.',
      badgePosition: 'top-right',
    },
  ]));

  // 05: Aliran Pemadam (Fire Flow)
  await clickBottomTab(/Aliran Pemadam/i);
  results.push(await capture('m8-s05', '05-tab-aliran-pemadam', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Analisis Aliran Pemadam (Fire Flow)',
      description: 'Uji kapasitas debit hydrant maksimum pada setiap simpul sambil menjaga tekanan sisa minimum.',
      badgePosition: 'top-left',
    },
  ]));

  // 06: Kekritisan Katup (Valve Criticality)
  await clickBottomTab(/Kekritisan Katup/i);
  results.push(await capture('m8-s06', '06-tab-kekritisan-katup', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Analisis Kekritisan Katup',
      description: 'Mengidentifikasi segmen pipa dan jumlah pelanggan terdampak bila satu katup atau pipa ditutup.',
      badgePosition: 'top-left',
    },
  ]));

  // 07: Kalibrasi
  await clickBottomTab(/Kalibrasi/i);
  results.push(await capture('m8-s07', '07-tab-kalibrasi-lapangan', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Tab Kalibrasi Model',
      description: 'Bandingkan tekanan/debit hasil simulasi terhadap data pengukuran lapangan untuk menilai akurasi.',
      badgePosition: 'top-left',
    },
  ]));

  // 08: Darurat AI (Crisis Simulation)
  await clickBottomTab(/Darurat AI/i);
  results.push(await capture('m8-s08', '08-tab-darurat-ai', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Simulasi Darurat AI',
      description: 'Uji skenario kebocoran pipa besar, pompa mati, atau kebakaran dan lihat rencana isolasi.',
      badgePosition: 'top-left',
    },
  ]));

  // 09: Skenario (Topologi & Demand)
  await clickBottomTab(/Skenario/i);
  results.push(await capture('m8-s09', '09-tab-skenario-perbandingan', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Tab Manajemen Skenario',
      description: 'Buat cabang skenario topologi atau kebutuhan air (Demand Scenarios) tanpa merusak model utama.',
      badgePosition: 'top-left',
    },
  ]));

  // 10: RAB / BoQ
  await clickBottomTab(/RAB\s*\/\s*BoQ/i);
  results.push(await capture('m8-s10', '10-tab-rab-boq-biaya', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Tab RAB / BoQ & Umur Pipa',
      description: 'Hitung estimasi kebutuhan pipa, aksesoris, galian, dan rencana biaya langsung dari model aktif.',
      badgePosition: 'top-left',
    },
  ]));

  return JSON.stringify(results);
}
