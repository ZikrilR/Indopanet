import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndopanetRefusalTemplate,
  buildIndopanetSystemInstruction,
  OFFICIAL_AGENT_TEMPERATURE,
} from './indopanetAgentPrompt.ts';
import {
  convertGeminiContentsToOpenAiMessages,
  convertToolsToOpenAiFormat,
  INDOPANET_TOOLS,
  listConfiguredAgentCandidates,
  MissingAgentApiKeyError,
  runIndopanetAgentServerChat,
} from './indopanetAgentServer.ts';
import { runIndopanetAgentLoop } from './agentClient.ts';
import { buildEmptyNetwork } from '../engine/pipeLibraryPresets.ts';

test('Official Indopanet system prompt enforces strict scope, refusal policy, and full Indopanet capabilities', () => {
  const idPrompt = buildIndopanetSystemInstruction('id', '{"counts":{"nodes":0}}');
  const enPrompt = buildIndopanetSystemInstruction('en', '{"counts":{"nodes":0}}');

  assert.ok(idPrompt.includes('Cakupan Indopanet'));
  assert.ok(idPrompt.includes('Demand Scenarios'));
  assert.ok(idPrompt.includes('EPANET 2.2 WebAssembly'));
  assert.ok(idPrompt.includes(buildIndopanetRefusalTemplate('id')));

  assert.ok(enPrompt.includes('Indopanet Scope'));
  assert.ok(enPrompt.includes('STRICT SCOPE & MANDATORY REFUSAL POLICY'));
  assert.ok(enPrompt.includes(buildIndopanetRefusalTemplate('en')));
});

test('listConfiguredAgentCandidates excludes placeholders and orders free fallback chain with temperature 0.2', () => {
  assert.deepEqual(
    listConfiguredAgentCandidates({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }),
    []
  );

  const geminiOnly = listConfiguredAgentCandidates({ GEMINI_API_KEY: 'real-gem-key' });
  assert.equal(geminiOnly.length, 2);
  assert.equal(geminiOnly[0].model, 'gemini-4-hydrogen');
  assert.equal(geminiOnly[0].temperature, undefined);
  assert.equal(geminiOnly[1].model, 'gemini-3.5-flash-lite');
  assert.equal(geminiOnly[1].temperature, OFFICIAL_AGENT_TEMPERATURE);

  const multi = listConfiguredAgentCandidates({
    GEMINI_API_KEY: 'gem',
    GROQ_API_KEY: 'gsk_test',
    OPENROUTER_API_KEY: 'sk-or-test',
  });
  assert.ok(multi.some((c) => c.provider === 'groq' && c.temperature === 0.2));
  assert.ok(multi.some((c) => c.provider === 'openrouter' && c.temperature === 0.2));
});

test('runIndopanetAgentServerChat fails clearly without keys and falls back across free models on 429/503', async () => {
  await assert.rejects(
    () =>
      runIndopanetAgentServerChat({
        contents: [{ role: 'user', parts: [{ text: 'Halo' }] }],
        lang: 'id',
        workspaceContext: '{}',
        env: {},
      }),
    (err: unknown) => err instanceof MissingAgentApiKeyError && err.code === 'MISSING_API_KEY'
  );

  // 1. Gemini primary 429 -> automatic fallback to gemini-3.5-flash-lite (temperature: 0.2)
  const seenTemperatures: Array<number | undefined> = [];
  const res1 = await runIndopanetAgentServerChat({
    contents: [{ role: 'user', parts: [{ text: 'Jelaskan fitur Indopanet' }] }],
    lang: 'id',
    workspaceContext: '{}',
    env: { GEMINI_API_KEY: 'gem-key' },
    geminiInvoker: async (req) => {
      seenTemperatures.push(req.temperature);
      if (req.model === 'gemini-4-hydrogen') {
        throw new Error('429 RESOURCE_EXHAUSTED');
      }
      return {
        text: 'Indopanet memiliki simulasi EPANET 2.2 WASM & DEM Indonesia.',
        functionCalls: [],
        assistantContent: { role: 'model', parts: [{ text: 'OK' }] },
      };
    },
  });

  assert.equal(res1.model, 'gemini-3.5-flash-lite');
  assert.equal(res1.temperature, 0.2);
  assert.deepEqual(seenTemperatures, [undefined, 0.2]);
  assert.deepEqual(res1.attemptedModels, [
    'gemini:gemini-4-hydrogen',
    'gemini:gemini-3.5-flash-lite',
  ]);

  // 2. Gemini exhausted -> automatic fallback to Groq OpenAI-compatible free API with temperature 0.2 + tool call normalization
  let capturedOpenAiBody: Record<string, unknown> | null = null;
  const res2 = await runIndopanetAgentServerChat({
    contents: [{ role: 'user', parts: [{ text: 'Inspect network summary' }] }],
    lang: 'en',
    workspaceContext: '{}',
    env: { GEMINI_API_KEY: 'gem-key', GROQ_API_KEY: 'groq-key' },
    geminiInvoker: async () => {
      throw new Error('503 Service Unavailable');
    },
    fetchImpl: (async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedOpenAiBody = JSON.parse(String(init?.body || '{}')) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: '',
                tool_calls: [
                  {
                    id: 'call_1',
                    function: {
                      name: 'get_network_details',
                      arguments: JSON.stringify({ scope: 'summary' }),
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch,
  });

  assert.equal(res2.provider, 'groq');
  assert.equal(res2.temperature, 0.2);
  assert.equal(capturedOpenAiBody?.['temperature'], 0.2);
  assert.equal(res2.functionCalls.length, 1);
  assert.equal(res2.functionCalls[0].name, 'get_network_details');
});

test('OpenAI tool & message conversion preserves multi-turn tool responses', () => {
  const openAiTools = convertToolsToOpenAiFormat(INDOPANET_TOOLS);
  assert.ok(openAiTools.length >= 20);
  assert.equal(openAiTools[0].type, 'function');

  const msgs = convertGeminiContentsToOpenAiMessages(
    [
      { role: 'user', parts: [{ text: 'Cek ringkasan' }] },
      { role: 'model', parts: [{ functionCall: { id: 'c1', name: 'get_network_details', args: { scope: 'summary' } } }] },
      { role: 'user', parts: [{ functionResponse: { id: 'c1', name: 'get_network_details', response: { result: { nodeCount: 4 } } } }] },
    ],
    'SYSTEM PROMPT'
  );
  assert.equal(msgs[0].role, 'system');
  assert.equal(msgs[1].role, 'user');
  assert.equal(msgs[2].role, 'assistant');
  assert.equal(msgs[3].role, 'tool');
});

test('Modular browser agentClient orchestrates multi-turn tool execution cleanly', async () => {
  const net = buildEmptyNetwork('Agent Loop Test');
  let turnCount = 0;

  const mockFetch = (async () => {
    turnCount += 1;
    if (turnCount === 1) {
      return new Response(
        JSON.stringify({
          text: '',
          functionCalls: [{ id: 'fc1', name: 'get_network_details', args: { scope: 'summary' } }],
          assistantContent: {
            role: 'model',
            parts: [{ functionCall: { id: 'fc1', name: 'get_network_details', args: { scope: 'summary' } } }],
          },
          model: 'gemini-3.5-flash-lite',
          provider: 'gemini',
          temperature: 0.2,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({
        text: 'Model memiliki 0 node dan 0 link.',
        functionCalls: [],
        assistantContent: { role: 'model', parts: [{ text: 'Model memiliki 0 node dan 0 link.' }] },
        model: 'gemini-3.5-flash-lite',
        provider: 'gemini',
        temperature: 0.2,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const out = await runIndopanetAgentLoop({
    prompt: 'Periksa jaringan',
    history: [],
    lang: 'id',
    fetchImpl: mockFetch,
    snapshotDeps: {
      network: net,
      simResult: null,
      timestepIndex: 0,
      basemap: 'carto-light',
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      viewportCenter: { lat: -6.2, lng: 106.8, zoom: 12 },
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
      setNetworkState: () => {},
      getSimResult: () => null,
      setSimResultState: () => {},
      getViewportCenter: () => ({ lat: -6.2, lng: 106.8, zoom: 12 }),
      flyTo: () => {},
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

  assert.equal(out.replyText, 'Model memiliki 0 node dan 0 link.');
  assert.deepEqual(out.executedActions, ['Inspect summary']);
  assert.equal(out.modelUsed, 'gemini-3.5-flash-lite');
  assert.equal(out.temperatureUsed, 0.2);
});
