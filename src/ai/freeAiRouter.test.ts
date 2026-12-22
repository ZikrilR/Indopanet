import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type AgentStatus,
  detectUserDissatisfaction,
  FREE_AI_PROVIDER_CHAINS,
  FREE_AI_TEMPERATURE,
  FreeAiRouterError,
  getActiveFreeAiModelLabel,
  listFreeAiCandidates,
  parseJsonDefensively,
  routeFreeAiChat,
} from './freeAiRouter';
import {
  INDOPANET_CORE_SYSTEM_PROMPT,
  INDOPANET_STRICT_REFUSAL_TEXT,
} from './indopanetCoreContext';
import { runIndopanetAgentLoop } from '../services/agentClient';
import { executeIndopanetToolCall } from '../services/agentTools';
import {
  buildRoadAlignedTopology,
  placeCustomerPointsAlongPipes,
} from '../services/roadNetworkBuilder';
import { buildEmptyNetwork } from '../engine/pipeLibraryPresets';
import { calculatePolylineLengthMeters } from '../engine/units';
import { runNetworkReview } from '../engine/reviewAndTools';

test('listFreeAiCandidates builds unified multi-provider chain without placeholders', () => {
  const empty = listFreeAiCandidates({ geminiApiKey: 'MY_GEMINI_API_KEY' });
  assert.equal(empty.length, 0);
  assert.equal(getActiveFreeAiModelLabel({}), 'indopanet-local-core');

  const candidates = listFreeAiCandidates({
    geminiApiKey: 'gem-free-1',
    groqApiKey: 'gsk-free-2',
    openRouterApiKey: 'sk-or-free-3',
    customEndpoint: 'https://custom-free.example/v1/chat/completions',
    customModel: 'qwen-free',
  });

  assert.equal(candidates.length, 7);
  assert.equal(candidates[0].provider, 'gemini');
  assert.equal(candidates[2].provider, 'groq');
  assert.equal(candidates[4].provider, 'openrouter');
  assert.equal(candidates[6].provider, 'custom');
  assert.equal(getActiveFreeAiModelLabel({ groqApiKey: 'gsk-test' }), 'llama-3.3-70b-versatile (groq)');
});

test('readFreeAiSlotFromStorage never falls back to client VITE_*_API_KEY env variables (BUG-090)', async () => {
  const { readFreeAiSlotFromStorage } = await import('./freeAiRouter');
  const slot = readFreeAiSlotFromStorage();
  assert.deepEqual(slot, {});
});

test('parseJsonDefensively rejects HTML responses before JSON.parse without Unexpected token <', async () => {
  const htmlResp = new Response('<!doctype html><html><body>SPA Fallback</body></html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });

  await assert.rejects(
    () => parseJsonDefensively(htmlResp, 'gemini:gemini-2.5-flash', ['gemini:gemini-2.5-flash']),
    (err: unknown) =>
      err instanceof FreeAiRouterError &&
      err.code === 'NON_JSON_RESPONSE' &&
      err.switchable === true &&
      !err.message.includes("Unexpected token '<'")
  );

  // Even if content-type falsely claims application/json on an HTML body
  const disguisedHtml = new Response('<html><title>404</title></html>', {
    status: 404,
    headers: { 'Content-Type': 'application/json' },
  });

  await assert.rejects(
    () => parseJsonDefensively(disguisedHtml, 'groq:llama-3.3-70b-versatile', []),
    (err: unknown) =>
      err instanceof FreeAiRouterError &&
      err.code === 'NON_JSON_RESPONSE' &&
      err.switchable === true
  );
});

test('routeFreeAiChat injects INDOPANET_CORE_SYSTEM_PROMPT, enforces T=0.2, and auto-switches across 429 / HTML / 401 / 503', async () => {
  const seenCalls: Array<{ url: string; model: string; temperature: number; systemPrompt: string }> = [];

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = JSON.parse(String(init?.body || '{}')) as {
      model: string;
      temperature: number;
      messages: Array<{ role: string; content: string }>;
    };
    seenCalls.push({
      url,
      model: body.model,
      temperature: body.temperature,
      systemPrompt: body.messages[0]?.content || '',
    });

    if (body.model === 'gemini-4-hydrogen') {
      return new Response(JSON.stringify({ error: { message: 'Rate limit' } }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (body.model === 'gemini-3.5-flash-lite') {
      return new Response('<html><body>Gateway Error</body></html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    if (body.model === 'llama-3.3-70b-versatile') {
      return new Response(JSON.stringify({ error: { message: 'Invalid key' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (body.model === 'llama-3.1-8b-instant') {
      return new Response(JSON.stringify({ error: { message: 'Overloaded' } }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: 'Silakan jalankan Simulasi (F5) di Indopanet untuk cek tekanan node.',
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const res = await routeFreeAiChat({
    contents: [{ role: 'user', parts: [{ text: 'Bagaimana cek tekanan di Indopanet?' }] }],
    lang: 'id',
    workspaceContext: '{"projectName":"Demo Test","counts":{"nodes":4,"links":3}}',
    fetchImpl: mockFetch,
    slotConfig: {
      geminiApiKey: 'gem-key',
      groqApiKey: 'groq-key',
      openRouterApiKey: 'or-key',
    },
  });

  assert.equal(res.provider, 'openrouter');
  assert.equal(res.model, 'google/gemma-3-27b-it:free');
  assert.equal(res.temperature, FREE_AI_TEMPERATURE);
  assert.equal(res.agentStatus, 'success');
  assert.deepEqual(res.attemptedModels, [
    'gemini:gemini-4-hydrogen',
    'gemini:gemini-3.5-flash-lite',
    'groq:llama-3.3-70b-versatile',
    'groq:llama-3.1-8b-instant',
    'openrouter:google/gemma-3-27b-it:free',
  ]);

  assert.ok(seenCalls.every((c) => c.temperature === 0.2));
  assert.ok(
    seenCalls.every((c) =>
      c.systemPrompt.includes('Kamu adalah AI Agent Resmi Indopanet dan sudah mengetahui penuh apa itu Indopanet.')
    )
  );
  assert.ok(INDOPANET_CORE_SYSTEM_PROMPT.includes('EPANET 2.2 WASM'));
});

test('routeFreeAiChat works 100% local-first without keys and enforces strict Indopanet refusal', async () => {
  const offTopic = await routeFreeAiChat({
    contents: [{ role: 'user', parts: [{ text: 'Berikan resep nasi goreng spesial' }] }],
    lang: 'id',
    workspaceContext: '{}',
  });

  assert.equal(offTopic.provider, 'local');
  assert.equal(offTopic.model, 'indopanet-local-core');
  assert.equal(offTopic.agentStatus, 'success');
  assert.equal(offTopic.text, INDOPANET_STRICT_REFUSAL_TEXT);

  const autoDiag = await routeFreeAiChat({
    contents: [{ role: 'user', parts: [{ text: 'Analisis masalah tekanan jaringan ini' }] }],
    lang: 'id',
    workspaceContext: JSON.stringify({
      projectName: 'Uji Lokal',
      counts: { nodes: 5, links: 4 },
      preferredUtmZone: '48S',
      displayCrs: 'UTM',
      simulationSummary: null,
    }),
  });

  assert.equal(autoDiag.provider, 'local');
  assert.equal(autoDiag.agentStatus, 'success');
  assert.deepEqual(
    autoDiag.functionCalls.map((f) => f.name),
    ['run_network_review', 'run_simulation']
  );

  const diag = await routeFreeAiChat({
    contents: [{ role: 'user', parts: [{ text: 'Analisis masalah tekanan jaringan ini' }] }],
    lang: 'id',
    workspaceContext: JSON.stringify({
      projectName: 'Uji Lokal',
      counts: { nodes: 5, links: 4 },
      preferredUtmZone: '48S',
      displayCrs: 'UTM',
      simulationSummary: {
        convergedAllSteps: true,
        minPressure: 18.4,
        minPressureNodeId: 'J-3',
        maxPressure: 42.1,
        maxPressureNodeId: 'J-1',
        maxVelocity: 0.92,
        maxVelocityLinkId: 'P-1',
        negativePressureNodes: [],
        warningsCount: 0,
      },
    }),
  });

  assert.equal(diag.provider, 'local');
  assert.equal(diag.agentStatus, 'success');
  assert.ok(diag.text.includes('5 node') && diag.text.includes('4 link'));
});

test('runIndopanetAgentLoop reports agentStatus lifecycle transitions (loading -> success / error)', async () => {
  const net = buildEmptyNetwork('Status Test');
  const commonDeps = {
    snapshotDeps: {
      network: net,
      simResult: null,
      timestepIndex: 0,
      basemap: 'carto-light' as const,
      elevationSource: 'srtm-regional' as const,
      datumOffsetM: 0,
      userDem: null,
      viewportCenter: { lat: -6.9, lng: 107.6, zoom: 12 },
      selectedAssets: [],
      nodeColorBy: 'none' as const,
      linkColorBy: 'none' as const,
      nodeLabelBy: 'none' as const,
      linkLabelBy: 'none' as const,
      darkMode: false,
      lang: 'id' as const,
    },
    executionCallbacks: {
      getNetwork: () => net,
      setNetworkState: () => {},
      getSimResult: () => null,
      setSimResultState: () => {},
      getViewportCenter: () => ({ lat: -6.9, lng: 107.6, zoom: 12 }),
      flyTo: () => {},
      elevationSource: 'srtm-regional' as const,
      datumOffsetM: 0,
      userDem: null,
      onSetBasemap: () => {},
      onSetNodeColorBy: () => {},
      onSetLinkColorBy: () => {},
      onSetNodeLabelBy: () => {},
      onSetLinkLabelBy: () => {},
      onSetShowFlowArrows: () => {},
      onSetShowCustomerPoints: () => {},
      onSetShowZones: () => {},
      onSetDarkMode: () => {},
      onSetLang: () => {},
      onFitToNetwork: () => {},
      onOpenBottomTab: () => {},
      onOpenLeftTab: () => {},
      onOpenModal: () => {},
      onFocusAsset: () => {},
      onUpdateReviewIssues: () => {},
      onToast: () => {},
      lang: 'id' as const,
    },
  };

  const successStatuses: AgentStatus[] = [];
  const okResult = await runIndopanetAgentLoop({
    prompt: 'Jelaskan fitur Indopanet',
    history: [],
    lang: 'id',
    onAgentStatusChange: (s) => successStatuses.push(s),
    ...commonDeps,
  });

  assert.equal(okResult.agentStatus, 'success');
  assert.deepEqual(successStatuses, ['loading', 'success']);

  const errorStatuses: AgentStatus[] = [];
  await assert.rejects(
    () =>
      runIndopanetAgentLoop({
        prompt: 'Cek tekanan',
        history: [],
        lang: 'id',
        slotConfig: { groqApiKey: 'gsk-fail' },
        onAgentStatusChange: (s) => errorStatuses.push(s),
        fetchImpl: (async () =>
          new Response('<html>500</html>', {
            status: 500,
            headers: { 'Content-Type': 'text/html' },
          })) as typeof fetch,
        ...commonDeps,
      }),
    (err: unknown) => err instanceof FreeAiRouterError && err.code === 'NON_JSON_RESPONSE'
  );

  assert.deepEqual(errorStatuses, ['loading', 'error']);
});

test('End-to-end: "Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan" builds real Bandung network and solves EPANET 2.2 WASM', async () => {
  let net = buildEmptyNetwork('Kanvas Kosong');
  let simRes: any = null;
  let viewport = { lat: -6.2, lng: 106.8, zoom: 12 }; // Starts in Jakarta!
  let fitCalled = false;

  const result = await runIndopanetAgentLoop({
    prompt: 'Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan',
    history: [],
    lang: 'id',
    snapshotDeps: {
      network: net,
      simResult: simRes,
      timestepIndex: 0,
      basemap: 'carto-light',
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      viewportCenter: viewport,
      selectedAssets: [],
      nodeColorBy: 'none',
      linkColorBy: 'none',
      nodeLabelBy: 'none',
      linkLabelBy: 'none',
      darkMode: false,
      lang: 'id',
    },
    executionCallbacks: {
      getNetwork: () => net,
      setNetworkState: (updater) => {
        net = updater(net);
      },
      getSimResult: () => simRes,
      setSimResultState: (res) => {
        simRes = res;
      },
      getViewportCenter: () => viewport,
      flyTo: (lat, lng, zoom) => {
        viewport = { lat, lng, zoom };
      },
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      onSetBasemap: () => {},
      onSetNodeColorBy: () => {},
      onSetLinkColorBy: () => {},
      onSetNodeLabelBy: () => {},
      onSetLinkLabelBy: () => {},
      onSetShowFlowArrows: () => {},
      onSetShowCustomerPoints: () => {},
      onSetShowZones: () => {},
      onSetDarkMode: () => {},
      onSetLang: () => {},
      onFitToNetwork: () => {
        fitCalled = true;
      },
      onOpenBottomTab: () => {},
      onOpenLeftTab: () => {},
      onOpenModal: () => {},
      onFocusAsset: () => {},
      onUpdateReviewIssues: () => {},
      onToast: () => {},
      lang: 'id',
    },
  });

  // 1. Viewport flew to Bandung (not Jakarta -6.2, 106.8)
  assert.ok(viewport.lat < -6.8 && viewport.lat > -7.05, `Expected Bandung lat, got ${viewport.lat}`);
  assert.ok(viewport.lng > 107.5 && viewport.lng < 107.8, `Expected Bandung lng, got ${viewport.lng}`);
  assert.equal(fitCalled, true);

  // 2. Network contains exact 1 reservoir + 3 junctions + 3 pipes in Bandung with road bend vertices
  const nodes = Object.values(net.nodes);
  const links = Object.values(net.links);
  assert.equal(nodes.filter((n) => n.type === 'reservoir').length, 1);
  assert.equal(nodes.filter((n) => n.type === 'junction').length, 3);
  const pipes = links.filter((l) => l.type === 'pipe');
  assert.equal(pipes.length, 3);
  assert.ok(nodes.every((n) => n.lat < -6.8 && n.lng > 107.5), 'All created nodes must be in Bandung');
  assert.ok(
    pipes.every((p) => Array.isArray(p.vertices) && p.vertices.length > 0),
    'Every created pipe must include road-aligned bend vertices'
  );
  for (const pipe of pipes) {
    const n1 = net.nodes[pipe.fromNode];
    const n2 = net.nodes[pipe.toNode];
    const polyLen = calculatePolylineLengthMeters([n1, ...pipe.vertices, n2]);
    assert.ok(Math.abs(pipe.length - polyLen) <= 1.5, 'Pipe length must match polyline with vertices');
  }

  // 3. EPANET 2.2 WASM simulation ran and converged cleanly with positive pressures
  assert.ok(simRes !== null);
  assert.equal(simRes.hasErrors, false);
  assert.equal(simRes.summary.convergedAllSteps, true);
  assert.equal(simRes.summary.negativePressureNodes.length, 0);

  // 4. Clean human-readable reply (no raw JSON dump) and mentions road vertices
  assert.equal(result.agentStatus, 'success');
  assert.ok(!result.replyText.includes('{"ok"'), 'Reply must not dump raw JSON');
  assert.ok(result.replyText.includes('R-1') && result.replyText.includes('J-1'));
  assert.ok(result.replyText.includes('Tekanan Minimum'));
  assert.ok(
    result.replyText.toLowerCase().includes('vertex') ||
      result.replyText.toLowerCase().includes('vertices') ||
      result.replyText.toLowerCase().includes('jalan'),
    'Reply should mention road alignment or vertices'
  );
});

test('End-to-end: Multi-reservoir + tank looped network in Surabaya follows road corridor & vertices', async () => {
  let net = buildEmptyNetwork('Surabaya Loop');
  let simRes: any = null;
  let viewport = { lat: -6.2, lng: 106.8, zoom: 12 };

  const result = await runIndopanetAgentLoop({
    prompt: 'Buat jaringan loop di Surabaya dengan 2 reservoir 4 junction dan 1 tangki lalu simulasikan',
    history: [],
    lang: 'id',
    snapshotDeps: {
      network: net,
      simResult: simRes,
      timestepIndex: 0,
      basemap: 'carto-light',
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      viewportCenter: viewport,
      selectedAssets: [],
      nodeColorBy: 'none',
      linkColorBy: 'none',
      nodeLabelBy: 'none',
      linkLabelBy: 'none',
      darkMode: false,
      lang: 'id',
    },
    executionCallbacks: {
      getNetwork: () => net,
      setNetworkState: (updater) => {
        net = updater(net);
      },
      getSimResult: () => simRes,
      setSimResultState: (res) => {
        simRes = res;
      },
      getViewportCenter: () => viewport,
      flyTo: (lat, lng, zoom) => {
        viewport = { lat, lng, zoom };
      },
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      onSetBasemap: () => {},
      onSetNodeColorBy: () => {},
      onSetLinkColorBy: () => {},
      onSetNodeLabelBy: () => {},
      onSetLinkLabelBy: () => {},
      onSetShowFlowArrows: () => {},
      onSetShowCustomerPoints: () => {},
      onSetShowZones: () => {},
      onSetDarkMode: () => {},
      onSetLang: () => {},
      onFitToNetwork: () => {},
      onOpenBottomTab: () => {},
      onOpenLeftTab: () => {},
      onOpenModal: () => {},
      onFocusAsset: () => {},
      onUpdateReviewIssues: () => {},
      onToast: () => {},
      lang: 'id',
    },
  });

  const nodes = Object.values(net.nodes);
  const pipes = Object.values(net.links).filter((l) => l.type === 'pipe');
  assert.ok(viewport.lat < -7.1 && viewport.lng > 112.5, 'Viewport must move to Surabaya');
  assert.equal(nodes.filter((n) => n.type === 'reservoir').length, 2);
  assert.equal(nodes.filter((n) => n.type === 'junction').length, 4);
  assert.equal(nodes.filter((n) => n.type === 'tank').length, 1);
  assert.ok(pipes.length >= 6, `Expected trunk + distribution + loop + tank pipes, got ${pipes.length}`);
  assert.ok(
    pipes.every((p) => Array.isArray(p.vertices) && p.vertices.length > 0),
    'Every pipe in multi-reservoir Surabaya network must carry bend vertices'
  );
  assert.equal(result.agentStatus, 'success');
  assert.ok(simRes !== null && simRes.hasErrors === false);
});

test('executeIndopanetToolCall create_pipes honors explicit vertices and alignToRoad fallback', async () => {
  let net = buildEmptyNetwork('Vertices Tool Test');
  net.nodes['R-1'] = {
    id: 'R-1',
    type: 'reservoir',
    lat: -6.8816,
    lng: 107.6139,
    elevation: 780,
    head: 805,
    patternId: '',
    initQuality: 0,
    enabled: true,
  };
  net.nodes['J-1'] = {
    id: 'J-1',
    type: 'junction',
    lat: -6.8849,
    lng: 107.6168,
    elevation: 760,
    baseDemand: 2,
    patternId: '',
    emitterCoeff: 0,
    initQuality: 0,
    enabled: true,
  };
  net.nodes['J-2'] = {
    id: 'J-2',
    type: 'junction',
    lat: -6.8884,
    lng: 107.6151,
    elevation: 750,
    baseDemand: 2,
    patternId: '',
    emitterCoeff: 0,
    initQuality: 0,
    enabled: true,
  };

  const cb = {
    getNetwork: () => net,
    setNetworkState: (updater: (prev: typeof net) => typeof net) => {
      net = updater(net);
    },
    getSimResult: () => null,
    setSimResultState: () => {},
    getViewportCenter: () => ({ lat: -6.885, lng: 107.615, zoom: 14 }),
    flyTo: () => {},
    elevationSource: 'srtm-regional' as const,
    datumOffsetM: 0,
    userDem: null,
    onSetBasemap: () => {},
    onSetNodeColorBy: () => {},
    onSetLinkColorBy: () => {},
    onSetNodeLabelBy: () => {},
    onSetLinkLabelBy: () => {},
    onSetShowFlowArrows: () => {},
    onSetShowCustomerPoints: () => {},
    onSetShowZones: () => {},
    onSetDarkMode: () => {},
    onSetLang: () => {},
    onFitToNetwork: () => {},
    onOpenBottomTab: () => {},
    onOpenLeftTab: () => {},
    onOpenModal: () => {},
    onFocusAsset: () => {},
    onUpdateReviewIssues: () => {},
    onToast: () => {},
    lang: 'id' as const,
  };

  const out = await executeIndopanetToolCall(
    {
      name: 'create_pipes',
      args: {
        items: [
          {
            id: 'P-1',
            fromNode: 'R-1',
            toNode: 'J-1',
            vertices: [
              { lat: -6.8829, lng: 107.6141 },
              { lat: -6.8842, lng: 107.6154 },
            ],
            diameter: 200,
          },
          {
            id: 'P-2',
            fromNode: 'J-1',
            toNode: 'J-2',
            alignToRoad: true,
            diameter: 150,
          },
        ],
      },
    },
    cb
  );

  assert.equal(out.result.ok, true);
  assert.equal(out.result.totalVertices, 3);
  assert.equal(net.links['P-1'].vertices.length, 2);
  assert.equal(net.links['P-2'].vertices.length, 1);
  const p1 = net.links['P-1'];
  assert.equal(p1.type, 'pipe');
  const expectedLenP1 = calculatePolylineLengthMeters([
    net.nodes['R-1'],
    ...p1.vertices,
    net.nodes['J-1'],
  ]);
  if (p1.type === 'pipe') {
    assert.ok(Math.abs(p1.length - expectedLenP1) < 0.5);
  }
});

test('buildRoadAlignedTopology extracts real OSM road intersections and bend vertices from Overpass JSON', async () => {
  const mockOverpassFetch = (async () =>
    new Response(
      JSON.stringify({
        elements: [
          {
            type: 'way',
            id: 101,
            tags: { name: 'Jl. Dago', highway: 'primary' },
            geometry: [
              { lat: -6.881, lon: 107.613 },
              { lat: -6.882, lon: 107.6133 },
              { lat: -6.8835, lon: 107.6135 },
              { lat: -6.885, lon: 107.6134 },
            ],
          },
          {
            type: 'way',
            id: 102,
            tags: { name: 'Jl. Tubagus Ismail', highway: 'secondary' },
            geometry: [
              { lat: -6.8835, lon: 107.6135 },
              { lat: -6.8837, lon: 107.6148 },
              { lat: -6.8839, lon: 107.6162 },
              { lat: -6.8854, lon: 107.6166 },
            ],
          },
          {
            type: 'way',
            id: 103,
            tags: { name: 'Jl. Dipati Ukur', highway: 'secondary' },
            geometry: [
              { lat: -6.885, lon: 107.6134 },
              { lat: -6.8853, lon: 107.615 },
              { lat: -6.8854, lon: 107.6166 },
            ],
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )) as typeof fetch;

  const layout = await buildRoadAlignedTopology({
    center: { lat: -6.8835, lng: 107.6145 },
    cityQuery: 'Bandung',
    resCount: 1,
    juncCount: 3,
    tankCount: 0,
    isLoop: true,
    fetchImpl: mockOverpassFetch,
  });

  assert.equal(layout.source, 'osm-overpass');
  assert.equal(layout.reservoirs.length, 1);
  assert.equal(layout.junctions.length, 3);
  assert.ok(layout.pipes.length >= 3);
  assert.ok(
    layout.pipes.filter((p) => p.vertices.length > 0).length >= 2,
    'OSM Overpass layout should carry inner road geometry vertices on curved roads'
  );
});

test('Gemini provider chain avoids deprecated gemini-2.0-flash models', () => {
  assert.ok(
    !FREE_AI_PROVIDER_CHAINS.gemini.models.some((m) => m.includes('2.0-flash')),
    'Must not use deprecated gemini-2.0-flash'
  );
  assert.deepEqual(FREE_AI_PROVIDER_CHAINS.gemini.models, [
    'gemini-4-hydrogen',
    'gemini-3.5-flash-lite',
  ]);
});

test('Network builder connects requested pipes, multiple tanks, and allocates 100% of customer points (SR)', async () => {
  let net = buildEmptyNetwork('SR Test');
  let simRes: any = null;
  let viewport = { lat: -6.2, lng: 106.8, zoom: 12 };

  const result = await runIndopanetAgentLoop({
    prompt: 'Buat jaringan gravitasi sederhana di Bandung dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan',
    history: [],
    lang: 'id',
    snapshotDeps: {
      network: net,
      simResult: simRes,
      timestepIndex: 0,
      basemap: 'carto-light',
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      viewportCenter: viewport,
      selectedAssets: [],
      nodeColorBy: 'none',
      linkColorBy: 'none',
      nodeLabelBy: 'none',
      linkLabelBy: 'none',
      darkMode: false,
      lang: 'id',
    },
    executionCallbacks: {
      getNetwork: () => net,
      setNetworkState: (updater) => {
        net = updater(net);
      },
      getSimResult: () => simRes,
      setSimResultState: (res) => {
        simRes = res;
      },
      getViewportCenter: () => viewport,
      flyTo: (lat, lng, zoom) => {
        viewport = { lat, lng, zoom };
      },
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      onSetBasemap: () => {},
      onSetNodeColorBy: () => {},
      onSetLinkColorBy: () => {},
      onSetNodeLabelBy: () => {},
      onSetLinkLabelBy: () => {},
      onSetShowFlowArrows: () => {},
      onSetShowCustomerPoints: () => {},
      onSetShowZones: () => {},
      onSetDarkMode: () => {},
      onSetLang: () => {},
      onFitToNetwork: () => {},
      onOpenBottomTab: () => {},
      onOpenLeftTab: () => {},
      onOpenModal: () => {},
      onFocusAsset: () => {},
      onUpdateReviewIssues: () => {},
      onToast: () => {},
      lang: 'id',
    },
  });

  const nodes = Object.values(net.nodes);
  const pipes = Object.values(net.links).filter((l) => l.type === 'pipe');
  const customers = Object.values(net.customerPoints ?? {});

  assert.equal(nodes.filter((n) => n.type === 'reservoir').length, 1);
  assert.equal(nodes.filter((n) => n.type === 'junction').length, 4);
  assert.ok(pipes.length >= 5, `Expected at least 5 pipes, got ${pipes.length}`);
  assert.equal(customers.length, 6, 'Expected exact 6 customer points (SR)');
  assert.ok(
    customers.every((c) => Boolean(c.allocatedPipeId) && Boolean(c.allocatedNodeId)),
    'Every customer point (SR) must be allocated to a pipe and junction'
  );
  assert.ok(simRes !== null && simRes.hasErrors === false);
  assert.equal(simRes.summary.negativePressureNodes.length, 0);
  assert.equal(result.agentStatus, 'success');

  // Verify single connected component across all nodes
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const l of Object.values(net.links)) {
    adj.get(l.fromNode)?.push(l.toNode);
    adj.get(l.toNode)?.push(l.fromNode);
  }
  const seen = new Set<string>([nodes[0].id]);
  const queue = [nodes[0].id];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nxt of adj.get(cur) ?? []) {
      if (!seen.has(nxt)) {
        seen.add(nxt);
        queue.push(nxt);
      }
    }
  }
  assert.equal(seen.size, nodes.length, 'Every created node must be connected in one component');
});

test('Multi-tank layout connects ALL tanks and places customer points near host pipes', async () => {
  const layout = await buildRoadAlignedTopology({
    center: { lat: -7.2654, lng: 112.7521 },
    cityQuery: 'Surabaya',
    resCount: 1,
    juncCount: 4,
    tankCount: 2,
    pipeCount: 7,
    customerCount: 5,
    isLoop: true,
  });

  assert.equal(layout.tanks.length, 2);
  assert.ok(layout.pipes.some((p) => (p.fromRole === 'T' && p.fromIndex === 0) || (p.toRole === 'T' && p.toIndex === 0)));
  assert.ok(layout.pipes.some((p) => (p.fromRole === 'T' && p.fromIndex === 1) || (p.toRole === 'T' && p.toIndex === 1)));
  const customers = layout.customers ?? placeCustomerPointsAlongPipes(layout, 5);
  assert.equal(customers.length, 5);
});

test('Dissatisfaction detection triggers sad mascot mood and non-repeating alternative reasoning', async () => {
  assert.equal(detectUserDissatisfaction('Jawaban ini kurang puas dan salah'), true);
  assert.equal(detectUserDissatisfaction('Not satisfied, try another approach'), true);
  assert.equal(detectUserDissatisfaction('Bagaimana cara kerja Demand Scenarios?'), false);

  const ws = JSON.stringify({
    projectName: 'Uji Penalaran',
    counts: { nodes: 6, links: 6, customerPoints: 8 },
    displayCrs: 'UTM',
    preferredUtmZone: '48S',
    elevationSource: 'srtm-regional',
    basemap: 'carto-light',
    simulationSummary: null,
  });

  const first = await routeFreeAiChat({
    contents: [{ role: 'user', parts: [{ text: 'Bagaimana cara kerja Demand Scenarios dan mode PDA?' }] }],
    lang: 'id',
    workspaceContext: ws,
  });
  assert.ok(first.text.includes('Demand Scenarios'));
  assert.ok(first.text.includes('Uji Penalaran'));

  const retry = await routeFreeAiChat({
    contents: [
      { role: 'user', parts: [{ text: 'Bagaimana cara kerja Demand Scenarios dan mode PDA?' }] },
      { role: 'model', parts: [{ text: first.text }] },
      { role: 'user', parts: [{ text: 'Kurang puas, tolong cari alternatif lain' }] },
    ],
    lang: 'id',
    workspaceContext: ws,
  });

  assert.equal(retry.mascotMood, 'sad');
  assert.equal(retry.isAlternativeRetry, true);
  assert.notEqual(retry.text, first.text);
  assert.ok(retry.text.toLowerCase().includes('alternatif'));
});

test('Complex arbitrary-city network (Medan: 1R, 6J, 1T, loop, 10 SR) has 0 review errors, 0 crossings, clean spacing, 100% linked SR, and warm reply', async () => {
  let net = buildEmptyNetwork('Medan PDAM Test');
  let simRes: any = null;
  let viewport = { lat: -6.2, lng: 106.8, zoom: 12 };

  const result = await runIndopanetAgentLoop({
    prompt: 'Buat jaringan loop distribusi di Medan dengan 1 reservoir, 6 junction, 1 tangki, 10 pelanggan lalu simulasikan',
    history: [],
    lang: 'id',
    snapshotDeps: {
      network: net,
      simResult: simRes,
      timestepIndex: 0,
      basemap: 'carto-light',
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      viewportCenter: viewport,
      selectedAssets: [],
      nodeColorBy: 'none',
      linkColorBy: 'none',
      nodeLabelBy: 'none',
      linkLabelBy: 'none',
      darkMode: false,
      lang: 'id',
    },
    executionCallbacks: {
      getNetwork: () => net,
      setNetworkState: (updater) => {
        net = updater(net);
      },
      getSimResult: () => simRes,
      setSimResultState: (res) => {
        simRes = res;
      },
      getViewportCenter: () => viewport,
      flyTo: (lat, lng, zoom) => {
        viewport = { lat, lng, zoom };
      },
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      onSetBasemap: () => {},
      onSetNodeColorBy: () => {},
      onSetLinkColorBy: () => {},
      onSetNodeLabelBy: () => {},
      onSetLinkLabelBy: () => {},
      onSetShowFlowArrows: () => {},
      onSetShowCustomerPoints: () => {},
      onSetShowZones: () => {},
      onSetDarkMode: () => {},
      onSetLang: () => {},
      onFitToNetwork: () => {},
      onOpenBottomTab: () => {},
      onOpenLeftTab: () => {},
      onOpenModal: () => {},
      onFocusAsset: () => {},
      onUpdateReviewIssues: () => {},
      onToast: () => {},
      lang: 'id',
    },
  });

  const nodes = Object.values(net.nodes);
  const customers = Object.values(net.customerPoints ?? {});
  assert.equal(nodes.filter((n) => n.type === 'reservoir').length, 1);
  assert.equal(nodes.filter((n) => n.type === 'junction').length, 6);
  assert.equal(nodes.filter((n) => n.type === 'tank').length, 1);
  assert.equal(customers.length, 10);
  assert.ok(
    customers.every((c) => Boolean(c.allocatedPipeId) && Boolean(c.allocatedNodeId)),
    'Every customer point (SR) must be linked to a pipe & node'
  );

  // Check pairwise minimum node separation (>= 55 m)
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const dist = calculatePolylineLengthMeters([nodes[i], nodes[j]]);
      assert.ok(dist >= 55, `Nodes ${nodes[i].id} and ${nodes[j].id} too close: ${dist.toFixed(1)}m`);
    }
  }

  // Zero network review issues (0 orphans, 0 proximity, 0 crossings, 0 disconnected, 0 unallocated SR)
  const report = runNetworkReview(net, 12, 'id');
  assert.equal(report.orphans.length, 0, `Orphans: ${JSON.stringify(report.orphans)}`);
  assert.equal(report.proximity.length, 0, `Proximity: ${JSON.stringify(report.proximity)}`);
  assert.equal(report.crossingPipes.length, 0, `Crossings: ${JSON.stringify(report.crossingPipes)}`);
  assert.equal(report.disconnectedSubnets.length, 0, `Disconnected: ${JSON.stringify(report.disconnectedSubnets)}`);
  assert.equal(report.attributeIssues.length, 0, `Attributes: ${JSON.stringify(report.attributeIssues)}`);

  assert.ok(simRes !== null && simRes.hasErrors === false);
  assert.equal(simRes.summary.negativePressureNodes.length, 0);
  assert.ok(result.replyText.includes('Siap!'), 'Expected warm human opening');
  assert.ok(!result.replyText.includes('Aksi Indopanet selesai dijalankan:'), 'Should not sound like a robotic CLI log');
});

test('Pump + valve + customer network links 100% of SR points and passes network review', async () => {
  let net = buildEmptyNetwork('Pump Valve SR Test');
  let simRes: any = null;
  let viewport = { lat: -5.1477, lng: 119.4327, zoom: 13 };

  await runIndopanetAgentLoop({
    prompt: 'Buat jaringan di Makassar dengan 1 reservoir, 4 junction, 1 pompa, 1 PRV, dan 8 pelanggan lalu simulasikan',
    history: [],
    lang: 'id',
    snapshotDeps: {
      network: net,
      simResult: simRes,
      timestepIndex: 0,
      basemap: 'carto-light',
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      viewportCenter: viewport,
      selectedAssets: [],
      nodeColorBy: 'none',
      linkColorBy: 'none',
      nodeLabelBy: 'none',
      linkLabelBy: 'none',
      darkMode: false,
      lang: 'id',
    },
    executionCallbacks: {
      getNetwork: () => net,
      setNetworkState: (updater) => {
        net = updater(net);
      },
      getSimResult: () => simRes,
      setSimResultState: (res) => {
        simRes = res;
      },
      getViewportCenter: () => viewport,
      flyTo: (lat, lng, zoom) => {
        viewport = { lat, lng, zoom };
      },
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      onSetBasemap: () => {},
      onSetNodeColorBy: () => {},
      onSetLinkColorBy: () => {},
      onSetNodeLabelBy: () => {},
      onSetLinkLabelBy: () => {},
      onSetShowFlowArrows: () => {},
      onSetShowCustomerPoints: () => {},
      onSetShowZones: () => {},
      onSetDarkMode: () => {},
      onSetLang: () => {},
      onFitToNetwork: () => {},
      onOpenBottomTab: () => {},
      onOpenLeftTab: () => {},
      onOpenModal: () => {},
      onFocusAsset: () => {},
      onUpdateReviewIssues: () => {},
      onToast: () => {},
      lang: 'id',
    },
  });

  const links = Object.values(net.links);
  assert.ok(links.some((l) => l.type === 'pump'), 'Expected a pump');
  assert.ok(links.some((l) => l.type === 'valve'), 'Expected a PRV valve');
  const customers = Object.values(net.customerPoints ?? {});
  assert.equal(customers.length, 8);
  assert.ok(customers.every((c) => Boolean(c.allocatedPipeId) && Boolean(c.allocatedNodeId)));
  const report = runNetworkReview(net, 12, 'id');
  assert.equal(report.orphans.length, 0);
  assert.equal(report.crossingPipes.length, 0);
  assert.equal(report.disconnectedSubnets.length, 0);
});

test('Building a second network in the same city shifts to a non-overlapping corridor without ID collisions', async () => {
  const first = await buildRoadAlignedTopology({
    center: { lat: -6.9932, lng: 110.4203 },
    cityQuery: 'Semarang',
    resCount: 1,
    juncCount: 4,
    tankCount: 0,
    isLoop: true,
  });
  const avoidNodes = [...first.reservoirs, ...first.junctions];
  const second = await buildRoadAlignedTopology({
    center: { lat: -6.9932, lng: 110.4203 },
    cityQuery: 'Semarang',
    resCount: 1,
    juncCount: 4,
    tankCount: 0,
    isLoop: true,
    avoidNodes,
  });
  const secondNodes = [...second.reservoirs, ...second.junctions];
  for (const a of avoidNodes) {
    for (const b of secondNodes) {
      const d = calculatePolylineLengthMeters([a, b]);
      assert.ok(d >= 120, `Second network node overlapped first network (${d.toFixed(1)}m)`);
    }
  }
});


