async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-9-left-review-collections-scripts';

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
      src: `./assets/help/modul-9-left-review-collections-scripts/${slug}.png`,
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

  // 01: Open Tinjauan Jaringan (Network Review)
  await page.locator('button[aria-label="Tinjauan Jaringan"]').click();
  await page.waitForTimeout(800);
  results.push(await capture('m9-s01', '01-panel-tinjauan-jaringan', [
    {
      selector: 'aside',
      label: 'Panel Tinjauan Jaringan',
      description: 'Menampilkan hasil audit topologi otomatis untuk mendeteksi pipa putus, node terisolasi, dan duplikat.',
      badgePosition: 'top-right',
    },
  ]));

  // 02: Expand Audit SPAM section
  const spamSec = page.locator('[data-testid="review-section-spam"]');
  if (await spamSec.count() > 0) {
    await spamSec.scrollIntoViewIfNeeded();
    await spamSec.click();
    await page.waitForTimeout(450);
  }
  results.push(await capture('m9-s02', '02-audit-teknis-spam', [
    {
      selector: await spamSec.count() > 0 ? '[data-testid="review-section-spam"]' : 'aside',
      label: 'Audit Teknis Jaringan',
      description: 'Mengecek kecepatan, tekanan layanan, dan kelengkapan pipa agar siap dievaluasi.',
      badgePosition: 'top-right',
    },
  ]));

  // 03: Skeletonization preview
  const skelSec = page.locator('[data-testid="review-section-skeletonization"]');
  if (await skelSec.count() > 0) {
    await skelSec.scrollIntoViewIfNeeded();
    await skelSec.click();
    await page.waitForTimeout(550);
  }
  results.push(await capture('m9-s03', '03-penyederhanaan-skeletonisasi', [
    {
      selector: await page.locator('[data-testid="skeletonization-panel"]').count() > 0
        ? '[data-testid="skeletonization-panel"]'
        : 'aside',
      label: 'Skeletonisasi Jaringan',
      description: 'Pratinjau pemangkasan cabang buntu atau penggabungan pipa seri sebelum diterapkan.',
      badgePosition: 'top-right',
    },
  ]));

  // 04: Left panel resize / connectivity check (click Koleksi tab)
  await page.locator('button[aria-label="Koleksi"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m9-s04', '04-tab-koleksi-zona-pelanggan', [
    {
      selector: 'aside',
      label: 'Tab Koleksi, Zona & Bookmark',
      description: 'Simpan kelompok seleksi aset berulang, pantau ringkasan zona DMA, serta bookmark tampilan peta.',
      badgePosition: 'top-right',
    },
  ]));

  // 05: Open Skrip tab (empty / default JS editor)
  await page.locator('button[aria-label="Skrip"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m9-s05', '05-tab-skrip-otomasi', [
    {
      selector: '[data-testid="script-code-editor"]',
      label: 'Editor Skrip JavaScript',
      description: 'Tulis atau pilih skrip audit/otomasi untuk menganalisis jaringan secara terprogram.',
      badgePosition: 'top-right',
    },
  ]));

  // 06: Load first example script preset (if it opens modal, close modal cleanly after capturing)
  const firstEx = page.locator('[data-testid^="example-script-"]').first();
  if (await firstEx.count() > 0) {
    await firstEx.scrollIntoViewIfNeeded();
    await firstEx.click();
    await page.waitForTimeout(550);
  }
  results.push(await capture('m9-s06', '06-pilih-contoh-skrip', [
    {
      selector: await page.locator('[role="dialog"] > div').count() > 0
        ? '[role="dialog"] > div'
        : '[data-testid="script-code-editor"]',
      label: 'Skrip Contoh Siap Pakai',
      description: 'Klik salah satu templat skrip bawaan untuk langsung mengisi kode ke dalam editor.',
      badgePosition: 'top-right',
    },
  ]));
  // Ensure any overlay modal is closed before interacting with inline prompt
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  if (await page.locator('[role="dialog"]').count() > 0) {
    const closeBtn = page.locator('[role="dialog"] button[aria-label*="Tutup"], [role="dialog"] button[aria-label*="Close"]').first();
    if (await closeBtn.count() > 0) await closeBtn.click();
    await page.waitForTimeout(350);
  }

  // 07: Focus Natural Language Script Assistant prompt
  const assistInput = page.locator('[aria-label="Prompt Asisten Skrip"]');
  if (await assistInput.count() > 0) {
    await assistInput.scrollIntoViewIfNeeded();
    await assistInput.click();
    await assistInput.fill('Hitung jumlah pipa dengan kecepatan di atas 0.5 m/s');
    await page.waitForTimeout(350);
  }
  results.push(await capture('m9-s07', '07-asisten-skrip-bahasa-natural', [
    {
      selector: '[aria-label="Prompt Asisten Skrip"]',
      label: 'Asisten Skrip Bahasa Natural',
      description: 'Ketik instruksi dengan bahasa sehari-hari untuk membantu menyusun kode audit otomatis.',
      badgePosition: 'top-right',
    },
  ]));

  // 08: Run script button -> Output Skrip in bottom panel
  await page.locator('[data-testid="run-script-btn"]').click();
  await page.waitForTimeout(900);
  results.push(await capture('m9-s08', '08-hasil-eksekusi-output-skrip', [
    {
      selector: '[aria-label="Panel Bawah Data dan Analitik"]',
      label: 'Output Eksekusi Skrip',
      description: 'Hasil log, ringkasan angka, dan temuan skrip tampil seketika di Panel Bawah.',
      badgePosition: 'top-left',
    },
  ]));

  // 09: Script Execution Modal (already open after running script, else click trigger)
  if (await page.locator('[role="dialog"]').count() === 0 && await page.locator('[data-testid="open-script-modal-btn"]').count() > 0) {
    await page.locator('[data-testid="open-script-modal-btn"]').click();
    await page.waitForTimeout(550);
  }
  results.push(await capture('m9-s09', '09-modal-eksekusi-skrip', [
    {
      selector: await page.locator('[role="dialog"] > div').count() > 0
        ? '[role="dialog"] > div'
        : '[data-testid="run-script-btn"]',
      label: 'Modal Eksekusi Skrip',
      description: 'Tampilan layar penuh untuk memeriksa log panjang dan mengunduh hasil otomasi.',
      badgePosition: 'top-left',
    },
  ]));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if (await page.locator('[role="dialog"]').count() > 0) {
    const closeBtn = page.locator('[role="dialog"] button[aria-label*="Tutup"], [role="dialog"] button[aria-label*="Close"]').first();
    if (await closeBtn.count() > 0) await closeBtn.click();
    await page.waitForTimeout(350);
  }

  // 10: Collapse left panel cleanly showing combined workspace
  await page.locator('button[aria-label="Skrip"]').click();
  await page.waitForTimeout(400);
  results.push(await capture('m9-s10', '10-kembali-ke-kanvas-utama', [
    {
      selector: '[aria-label="Panel Aktivitas Kiri"]',
      label: 'Rel Aktivitas Kiri',
      description: 'Buka atau tutup cepat Peta & Layer, Tinjauan Jaringan, Koleksi, dan Skrip kapan saja.',
      badgePosition: 'top-right',
    },
  ]));

  return JSON.stringify(results);
}
