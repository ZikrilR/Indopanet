import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { filterHelpModules, HELP_INDOPANET_MODULES } from './helpIndopanetDocs';

test('help.indopanet covers all 11 sequential modules with complete 4-part beginner structure & annotations', () => {
  assert.equal(HELP_INDOPANET_MODULES.length, 11);

  HELP_INDOPANET_MODULES.forEach((mod, idx) => {
    assert.equal(mod.moduleNumber, idx + 1, `Module numbering mismatch for ${mod.id}`);
    assert.ok(mod.title.trim().length > 5, `${mod.id} missing title`);
    assert.ok(mod.menuPath.trim().length > 5, `${mod.id} missing menuPath`);
    assert.ok(mod.shortHook.trim().length > 20, `${mod.id} missing shortHook`);
    assert.ok(mod.tocSubItems.length >= 2, `${mod.id} missing tocSubItems`);

    // Part 1: Fungsi Nyata Fitur
    assert.ok(mod.realFunction.whenToOpen.trim().length > 15, `${mod.id} missing whenToOpen`);
    assert.ok(mod.realFunction.problemSolved.trim().length > 15, `${mod.id} missing problemSolved`);
    assert.ok(mod.realFunction.finalResult.trim().length > 15, `${mod.id} missing finalResult`);

    // Part 2: Langkah Pemakaian + Carousel Visual Beranotasi
    assert.ok(mod.steps.length >= 3, `${mod.id} should have >=3 numbered workflow steps`);
    for (const step of mod.steps) {
      assert.ok(step.title.trim().length > 3, `${mod.id} step missing title`);
      assert.ok(step.exactClickAction.trim().length > 10, `${mod.id} step missing exactClickAction`);
      assert.ok(step.systemResponse.trim().length > 10, `${mod.id} step missing systemResponse`);
    }

    assert.ok(
      mod.carousel.markerLabel.includes('[CAROUSEL SCREENSHOT:'),
      `${mod.id} missing [CAROUSEL SCREENSHOT: ...] marker`
    );
    assert.equal(mod.carousel.slides.length, 10, `${mod.id} carousel must have exactly 10 slides`);

    for (const slide of mod.carousel.slides) {
      assert.ok(slide.src.startsWith('./assets/help/'), `${slide.id} invalid image path`);
      assert.ok(slide.screenArea.trim().length > 5, `${slide.id} missing screenArea`);
      assert.ok(slide.caption.trim().length > 15, `${slide.id} missing caption`);
      assert.ok(slide.annotations.length >= 1, `${slide.id} must have >=1 visual annotation`);

      for (const ann of slide.annotations) {
        assert.ok(ann.stepNum >= 1, `${slide.id} invalid annotation stepNum`);
        assert.ok(ann.xPct >= 0 && ann.xPct <= 100, `${slide.id} xPct out of range`);
        assert.ok(ann.yPct >= 0 && ann.yPct <= 100, `${slide.id} yPct out of range`);
        assert.ok(ann.wPct >= 1 && ann.wPct <= 100, `${slide.id} wPct out of range`);
        assert.ok(ann.hPct >= 1 && ann.hPct <= 100, `${slide.id} hPct out of range`);
        assert.ok(ann.label.trim().length > 3, `${slide.id} annotation missing label`);
      }

      const absImg = path.resolve(process.cwd(), 'public', slide.src.replace('./', ''));
      assert.ok(fs.existsSync(absImg), `Missing public screenshot asset: ${absImg}`);
    }

    // Part 3: Bedah Inputan, Pilihan & Tombol
    assert.ok(mod.controlGroups.length >= 1, `${mod.id} missing controlGroups`);
    const itemCount = mod.controlGroups.reduce((acc, g) => acc + g.items.length, 0);
    assert.ok(itemCount >= 3, `${mod.id} should document at least 3 controls/inputs/buttons`);

    for (const grp of mod.controlGroups) {
      for (const item of grp.items) {
        assert.ok(item.name.trim().length > 1, `${mod.id} control missing name`);
        assert.ok(item.realisticExample.trim().length > 3, `${mod.id} control missing realisticExample`);
        assert.ok(item.effectIfChangedOrEmpty.trim().length > 10, `${mod.id} control missing effectIfChangedOrEmpty`);
        if (item.optionsComparison) {
          assert.ok(item.optionsComparison.length >= 2, `${item.name} optionsComparison should compare >=2 options`);
          for (const opt of item.optionsComparison) {
            assert.ok(opt.optionName.trim().length > 1);
            assert.ok(opt.meaningAndBehavior.trim().length > 10);
            assert.ok(opt.whenToChoose.trim().length > 10);
          }
        }
      }
    }

    // Part 4: Troubleshooting
    assert.ok(mod.troubleshooting.length >= 2, `${mod.id} missing >=2 troubleshooting items`);
    for (const ts of mod.troubleshooting) {
      assert.ok(ts.mistake.trim().length > 8);
      assert.ok(ts.whyItHappens.trim().length > 10);
      assert.ok(ts.quickFix.trim().length > 10);
    }
  });
});

test('help.indopanet enforces human language, .idpnet.json format, and excludes AI clichés & epanet-js comparisons', () => {
  const serialized = JSON.stringify(HELP_INDOPANET_MODULES);
  assert.ok(serialized.includes('.idpnet.json'), 'Must document .idpnet.json project format');
  assert.equal(serialized.includes('.indopanet.json'), false, 'Must not contain stale .indopanet.json');
  assert.equal(serialized.includes('CLEAN_COMPARISON_ROWS'), false);
  assert.equal(/epanet-js/i.test(serialized), false, 'Must not compare with epanet-js');

  const clicheRegex =
    /fitur ini dirancang|dalam rangka mempermudah|secara keseluruhan|dengan adanya fitur ini|memungkinkan pengguna untuk|memungkinkan anda untuk/i;
  assert.equal(clicheRegex.test(serialized), false, 'Found banned AI cliché phrase in help docs');
});

test('help.indopanet documents key dropdown comparisons (FlowUnits, Headloss, DDA/PDA, ValveType, PumpType, Mixing)', () => {
  const allItems = HELP_INDOPANET_MODULES.flatMap((m) =>
    m.controlGroups.flatMap((g) => g.items)
  );
  const itemsWithComparison = allItems.filter(
    (item) => item.optionsComparison && item.optionsComparison.length >= 2
  );
  assert.ok(itemsWithComparison.length >= 10, 'Expected detailed dropdown/choice comparisons across modules');

  const combinedNames = itemsWithComparison.map((i) => i.name.toLowerCase()).join(' | ');
  assert.ok(combinedNames.includes('flow units'), 'Missing Flow Units optionsComparison');
  assert.ok(combinedNames.includes('headloss'), 'Missing Headloss formula optionsComparison');
  assert.ok(
    combinedNames.includes('model kebutuhan') || combinedNames.includes('dda'),
    'Missing DDA vs PDA optionsComparison'
  );
});

test('filterHelpModules matches across steps, field specs, dropdown options, annotations, and troubleshooting', () => {
  assert.equal(filterHelpModules('').length, 11);

  const vertexHits = filterHelpModules('Add Vertex');
  assert.ok(vertexHits.some((m) => m.id === 'modul-2-canvas-gis-vertex'));

  const maxPointHits = filterHelpModules('Titik Maks');
  assert.ok(maxPointHits.some((m) => m.id === 'modul-4-elevation-profile'));

  const fireFlowHits = filterHelpModules('Fire Flow');
  assert.ok(fireFlowHits.some((m) => m.id === 'modul-8-bottom-analysis-scenarios'));

  const pdaHits = filterHelpModules('Pressure Driven');
  assert.ok(pdaHits.some((m) => m.id === 'modul-6-simulation-eps-report'));

  const idpnetHits = filterHelpModules('.idpnet.json');
  assert.ok(idpnetHits.some((m) => m.id === 'modul-1-beranda-berkas-navigasi'));
});

test('help.indopanet removes stale .exe references and documents PWA, Demand Scenarios, Script Assistant, Excel & .rpt tools', () => {
  const serialized = JSON.stringify(HELP_INDOPANET_MODULES);
  assert.equal(/\.exe\b|Unduh \.exe|Download \.exe/i.test(serialized), false, 'Must not contain stale .exe references');

  assert.ok(serialized.includes('Instal Aplikasi (PWA)'), 'Must document PWA Install App button');
  assert.ok(serialized.includes('Workbook Excel (.xlsx)'), 'Must document Excel workbook export');
  assert.ok(serialized.includes('Unduh .rpt'), 'Must document .rpt download button');
  assert.ok(serialized.includes('Skenario Kebutuhan Air'), 'Must document Demand Scenarios workflow');
  assert.ok(serialized.includes('Asisten Skrip Bahasa Natural'), 'Must document Natural Language Script Assistant');
  assert.ok(serialized.includes('Modal Eksekusi Skrip'), 'Must document Script Execution Modal');

  const pwaHits = filterHelpModules('PWA');
  assert.ok(pwaHits.some((m) => m.id === 'modul-1-beranda-berkas-navigasi'));

  const demandHits = filterHelpModules('Demand Scenarios');
  assert.ok(demandHits.some((m) => m.id === 'modul-8-bottom-analysis-scenarios'));

  const scriptHits = filterHelpModules('network.trace');
  assert.ok(scriptHits.some((m) => m.id === 'modul-9-left-review-collections-scripts'));
});

test('help.indopanet documents Tahap 2-6 updates: 15 road-aligned UTM demos, Indopanet Mascot & client-side AI router', () => {
  const serialized = JSON.stringify(HELP_INDOPANET_MODULES);

  // 15 Demos & UTM/EPSG sync
  assert.ok(serialized.includes('Gravitasi Murni Cabang'), 'Missing Demo 01 updated name');
  assert.ok(serialized.includes('SPAM Terpadu Multi-Zona'), 'Missing Demo 15 updated name');
  assert.ok(serialized.includes('46N–54S'), 'Missing explicit Indonesian UTM zone range 46N-54S');
  assert.ok(serialized.includes('EPSG'), 'Missing EPSG badge documentation');

  // AI Agent sync (Mascot, client-side router, road-aligned vertices)
  assert.ok(serialized.includes('Maskot Indopanet'), 'Missing Maskot Indopanet documentation');
  assert.equal(/proxy server aman|server AI Agent otomatis/i.test(serialized), false, 'Must not reference stale proxy server AI wording');

  const mascotHits = filterHelpModules('Maskot Indopanet');
  assert.ok(mascotHits.some((m) => m.id === 'modul-11-ai-agent-indopanet'));

  const demoHits = filterHelpModules('SPAM Terpadu Multi-Zona');
  assert.ok(demoHits.some((m) => m.id === 'modul-6-simulation-eps-report'));
});

test('help.indopanet documents latest updates: individual Sync buttons, Dark Canvas, Touch Mode 15s & 100 mascot tips', () => {
  const serialized = JSON.stringify(HELP_INDOPANET_MODULES);
  assert.ok(serialized.includes('Dark Canvas'), 'Missing Dark Canvas auto-switch docs');
  assert.ok(serialized.includes('Mode Sentuh'), 'Missing Touch Mode docs');
  assert.ok(serialized.includes('15 detik'), 'Missing 15s auto-hide bar note');
  assert.ok(serialized.includes('100 tips'), 'Missing 100 rotating mascot tips note');
  assert.ok(serialized.includes('Sinkron'), 'Missing individual Sync button docs');
});

test('PDF manual generator builds >= 100 pages with resolved TOC, on-image red annotation boxes, and WinAnsi-safe human text', async () => {
  const { generateIndopanetHelpPdf, pdfSafeText } = await import('../services/helpPdfGenerator');
  const pdfContent = await import('./help/indopanetPdfContent');
  assert.equal(pdfSafeText('A → B · Ø150 × 2 ≤ 10 ΔZ'), 'A -> B · Dia.150 x 2 <= 10 Delta Z');

  const serializedPdfContent = JSON.stringify(pdfContent);
  const clicheRegex =
    /fitur ini dirancang|dirancang secara khusus|dalam rangka mempermudah|secara keseluruhan|dengan adanya fitur ini|memungkinkan pengguna untuk|memungkinkan anda untuk|secara komprehensif|secara optimal|terbukti membantu|secara sistematis|secara menyeluruh/i;
  assert.equal(clicheRegex.test(serializedPdfContent), false, 'Found banned AI cliché phrase in PDF content');

  const res = await generateIndopanetHelpPdf({ skipDownload: true });
  assert.ok(res.pageCount >= 100, `Expected >= 100 pages, got ${res.pageCount}`);
  assert.ok(res.tocCount >= 40, `Expected >= 40 TOC entries, got ${res.tocCount}`);
  assert.ok(res.byteSize > 100_000, `Expected substantial PDF byte size, got ${res.byteSize}`);
});

test('Stage 3 sync: docs match live codebase counts, AI router, 17 UTM zones, exports, and neutral copy', async () => {
  const serializedModules = JSON.stringify(HELP_INDOPANET_MODULES);
  const pdfContent = await import('./help/indopanetPdfContent');
  const serializedPdf = JSON.stringify(pdfContent);
  const { MASCOT_TIPS_ID, MASCOT_TIPS_EN } = await import('./mascotTips');
  const { resolveSlideAnnotationSpec } = await import('./helpAnnotations');

  // Exact live counts & updated features
  assert.ok(serializedModules.includes('17 zona UTM'), 'Modules must document 17 Indonesian UTM zones');
  assert.ok(serializedModules.includes('Panel Bawah 10 Tab'), 'Modules must document 10 Bottom Panel tabs');
  assert.ok(serializedModules.includes('5 tab'), 'Modules must document 5 Simulation Report tabs');
  assert.ok(serializedModules.includes('DMA & Sensor'), 'Missing DMA & Sensor report tab');
  assert.ok(serializedModules.includes('Penjadwal Pompa'), 'Missing PumpSchedulerSection note');
  assert.ok(serializedModules.includes('Auto-Flushing'), 'Missing AutoFlushingPlannerSection note');
  assert.ok(serializedModules.includes('Darurat AI'), 'Missing Darurat AI bottom tab');
  assert.ok(serializedModules.includes('ScadaReplayPanel'), 'Missing ScadaReplayPanel note');
  assert.ok(serializedModules.includes('PipeOptimizerPanel'), 'Missing PipeOptimizerPanel note');
  assert.ok(serializedModules.includes('CloudCollabModal'), 'Missing CloudCollabModal note');
  assert.ok(serializedModules.includes('SVG hidrolika'), 'Missing custom SVG hydraulic symbols note');
  assert.ok(serializedModules.includes('maxZoom: 24'), 'Missing basemap over-zoom maxZoom: 24 note');
  assert.ok(serializedModules.includes('.dxf') && serializedModules.includes('.kml') && serializedModules.includes('.kmz'), 'Missing DXF/KML/KMZ export docs');
  assert.ok(serializedModules.includes('/api/agent/chat'), 'Missing /api/agent/chat router docs');
  assert.ok(serializedModules.includes('gemini-4-hydrogen'), 'Missing gemini-4-hydrogen model');
  assert.ok(serializedModules.includes('llama-3.3-70b-versatile'), 'Missing Groq llama-3.3-70b-versatile model');
  assert.ok(serializedModules.includes('google/gemma-3-27b-it:free'), 'Missing OpenRouter gemma-3-27b-it:free model');
  assert.ok(serializedModules.includes('indopanet-local-core'), 'Missing indopanet-local-core fallback');

  // Zero stale claims in modules & PDF content
  for (const [label, blob] of [
    ['modules', serializedModules],
    ['pdfContent', serializedPdf],
  ] as const) {
    assert.equal(/18 zona/i.test(blob), false, `${label} must not contain stale "18 zona"`);
    assert.equal(/\b54N\b/.test(blob), false, `${label} must not contain nonexistent UTM zone 54N`);
    assert.equal(/Panel Bawah 9 [Tt]ab/i.test(blob), false, `${label} must not contain stale "Panel Bawah 9 Tab"`);
    assert.equal(/Laporan Simulasi 4 [Tt]ab/i.test(blob), false, `${label} must not contain stale "Laporan Simulasi 4 Tab"`);
    assert.equal(/API key provider pribadi|penyimpanan lokal browser.*key/i.test(blob), false, `${label} must not contain removed browser API key copy`);
    assert.equal(/Permen\s*[^\n"]{0,40}(19|20)\d{2}/i.test(blob), false, `${label} must not cite specific regulation/Permen years`);
  }

  // Mascot tips stay synced & remove obsolete settings cog instructions
  assert.ok(MASCOT_TIPS_ID.length >= 100 && MASCOT_TIPS_EN.length >= 100);
  const tipsBlob = [...MASCOT_TIPS_ID, ...MASCOT_TIPS_EN].join(' ');
  assert.equal(/ikon pengaturan di atas|settings icon above/i.test(tipsBlob), false, 'Mascot tips must not reference removed API key settings icon');

  // Every module slide resolves cleanly to a verified annotation spec with matching callouts
  for (const mod of HELP_INDOPANET_MODULES) {
    for (const slide of mod.carousel.slides) {
      const spec = resolveSlideAnnotationSpec(slide);
      assert.equal(spec.verified, true, `Slide ${slide.id} spec must be verified`);
      assert.ok(spec.callouts.length >= 1, `Slide ${slide.id} must have >=1 callout`);
    }
  }
});


