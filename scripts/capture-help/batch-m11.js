async (page) => {
  const padPct = 0.35;
  const modDir = 'public/assets/help/modul-11-ai-agent-indopanet';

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
      src: `./assets/help/modul-11-ai-agent-indopanet/${slug}.png`,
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

  // Load Demo 15 so AI Agent has real network context!
  await page.locator('button[aria-label="Demo"]').click();
  await page.waitForTimeout(400);
  await page.locator('[data-testid="demo-simulation-select"]').selectOption('demo-15-complete-municipal-spam');
  await page.waitForTimeout(300);
  await page.locator('[data-testid="demo-load-and-simulate-btn"]').click();
  await page.waitForTimeout(2600);

  // 01: Highlight AI Agent button in top toolbar
  results.push(await capture('m11-s01', '01-tombol-ai-agent-header', [
    {
      selector: 'header button[aria-label="AI Agent"]',
      label: 'Tombol Indopanet AI Agent',
      description: 'Klik untuk membuka asisten AI yang terhubung ke /api/agent/chat dan cadangan lokal indopanet-local-core.',
      badgePosition: 'bottom-left',
    },
  ]));

  // Open AI Agent Drawer
  await page.locator('header button[aria-label="AI Agent"]').click();
  await page.waitForTimeout(600);

  // 02: Drawer open with provider label & Mascot
  results.push(await capture('m11-s02', '02-laci-ai-agent-dan-model', [
    {
      selector: '[data-testid="indopanet-agent-drawer"]',
      label: 'Laci Indopanet AI Agent',
      description: 'Berjalan berdampingan dengan peta tanpa menutup area kerja utama.',
      badgePosition: 'top-left',
    },
    ...(await page.locator('[data-testid="ai-active-provider-label"]').count() > 0 ? [{
      selector: '[data-testid="ai-active-provider-label"]',
      label: 'Indikator Model Aktif',
      description: 'Menampilkan mesin AI aktif (router multi-model atau inti lokal).',
      badgePosition: 'bottom-left',
    }] : []),
  ]));

  // 03: Wait/interact lightly so Mascot tips rotate or toggle theme slightly to make distinct
  const textarea = page.locator('[data-testid="indopanet-agent-drawer"] textarea');
  await textarea.click();
  await page.waitForTimeout(400);
  results.push(await capture('m11-s03', '03-maskot-dan-100-tips', [
    {
      selector: '[data-testid="indopanet-agent-drawer"] textarea',
      label: 'Kolom Perintah & Maskot (100 Tips)',
      description: 'Di atas kotak ketik tampil Maskot Indopanet dengan 100 tips praktis yang berganti otomatis.',
      badgePosition: 'top-left',
    },
  ]));

  // 04: Type a real analysis prompt for Demo 15
  await textarea.fill('Analisis tekanan minimum dan maksimum pada jaringan aktif saat ini, lalu beri rekomendasi teknis singkat.');
  await page.waitForTimeout(400);
  results.push(await capture('m11-s04', '04-ketik-perintah-analisis', [
    {
      selector: '[data-testid="indopanet-agent-drawer"] textarea',
      label: 'Instruksi Analisis Nyata',
      description: 'Tuliskan perintah dalam bahasa Indonesia mengenai jaringan yang sedang dibuka di kanvas.',
      badgePosition: 'top-left',
    },
  ]));

  // 05: Submit prompt
  await page.locator('[data-testid="indopanet-agent-drawer"] button[type="submit"]').click();
  await page.waitForTimeout(550);
  results.push(await capture('m11-s05', '05-proses-analisis-ai', [
    {
      selector: '[data-testid="indopanet-agent-drawer"]',
      label: 'Status Pemrosesan AI',
      description: 'Asisten membaca struktur jaringan aktif dan hasil simulasi EPANET sebelum menjawab.',
      badgePosition: 'top-left',
    },
  ]));

  // 06: Wait for real response (up to 12s — handles both /api/agent/chat and local fallback)
  await page.waitForTimeout(4500);
  results.push(await capture('m11-s06', '06-hasil-jawaban-ai', [
    {
      selector: '[data-testid="indopanet-agent-drawer"]',
      label: 'Hasil Jawaban AI Agent',
      description: 'Menampilkan temuan analisis berdasarkan model dan hasil simulasi nyata.',
      badgePosition: 'top-left',
    },
  ]));

  // 07: Feedback buttons if visible, else scroll conversation
  const drawerScroll = page.locator('[data-testid="indopanet-agent-drawer"] .overflow-y-auto').first();
  if (await drawerScroll.count() > 0) {
    await drawerScroll.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(350);
  }
  const hasFeedback = await page.locator('[data-testid="ai-feedback-down"]').count() > 0;
  results.push(await capture('m11-s07', '07-umpan-balik-jawaban', hasFeedback ? [
    {
      selector: '[data-testid="ai-feedback-up"]',
      label: 'Jawaban Membantu',
      description: 'Beri tanda suka agar sistem mengetahui respons sesuai kebutuhan.',
      badgePosition: 'top-left',
    },
    {
      selector: '[data-testid="ai-feedback-down"]',
      label: 'Minta Jawaban Alternatif',
      description: 'Tekan bila ingin asisten mencoba pendekatan analisis atau solusi berbeda.',
      badgePosition: 'bottom-right',
    },
  ] : [
    {
      selector: '[data-testid="indopanet-agent-drawer"]',
      label: 'Riwayat Percakapan',
      description: 'Gulir percakapan untuk memeriksa seluruh rekomendasi dan langkah tindak lanjut.',
      badgePosition: 'top-left',
    },
  ]));

  // 08: Follow-up prompt typed (build / design tip)
  await textarea.fill('Tampilkan daftar 3 tips menjaga tekanan layanan tetap stabil pada zona perbukitan.');
  await page.waitForTimeout(350);
  results.push(await capture('m11-s08', '08-tanya-lanjut-jaringan', [
    {
      selector: '[data-testid="indopanet-agent-drawer"] textarea',
      label: 'Pertanyaan Lanjutan',
      description: 'Anda dapat melanjutkan diskusi tanpa mengulang konteks proyek aktif.',
      badgePosition: 'top-left',
    },
  ]));

  // 09: Full side-by-side canvas + drawer in Dark Mode so visual contrast is showcased!
  await page.locator('button[aria-label="Mode Gelap"]').click();
  await page.waitForTimeout(650);
  results.push(await capture('m11-s09', '09-ai-agent-mode-gelap', [
    {
      selector: '[data-testid="gis-map-viewport"]',
      label: 'Peta Tetap Terlihat',
      description: 'Hasil rekomendasi bisa langsung dibandingkan dengan kondisi visual di atas peta.',
      badgePosition: 'top-right',
    },
    {
      selector: '[data-testid="indopanet-agent-drawer"]',
      label: 'AI Agent Mode Gelap',
      description: 'Tampilan nyaman untuk pemeriksaan jaringan dalam waktu lama.',
      badgePosition: 'top-left',
    },
  ]));
  await page.locator('button[aria-label="Mode Terang"], button[aria-label="Mode Gelap"]').first().click();
  await page.waitForTimeout(450);

  // 10: Clear chat & close button highlight
  const clearBtn = page.locator('[data-testid="indopanet-agent-drawer"] button').nth(0);
  results.push(await capture('m11-s10', '10-hapus-chat-dan-tutup', [
    {
      selector: '[data-testid="indopanet-agent-drawer"]',
      label: 'Kontrol Bersihkan & Tutup',
      description: 'Gunakan ikon tempat sampah untuk memulai sesi baru atau tanda silang untuk menutup laci.',
      badgePosition: 'top-right',
    },
  ]));

  return JSON.stringify(results);
}
