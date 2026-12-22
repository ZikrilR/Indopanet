import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Content, FunctionDeclaration, Part, Schema } from '@google/genai';
import {
  buildIndopanetSystemInstruction,
  OFFICIAL_AGENT_TEMPERATURE,
  OFFICIAL_GEMINI_FREE_MODELS,
  OFFICIAL_OPENAI_COMPAT_FREE_PROVIDERS,
} from './indopanetAgentPrompt.ts';
import type { AgentLang } from './indopanetAgentPrompt.ts';

export interface AgentToolCallPayload {
  id?: string;
  name?: string;
  args?: Record<string, unknown>;
}

export interface AgentProviderCandidate {
  provider: 'gemini' | 'groq' | 'openrouter';
  model: string;
  temperature?: number;
}

export interface AgentServerChatResult {
  text: string;
  functionCalls: AgentToolCallPayload[];
  assistantContent: Content | null;
  model: string;
  provider: string;
  temperature: number | null;
  attemptedModels: string[];
}

export class MissingAgentApiKeyError extends Error {
  readonly code = 'MISSING_API_KEY';
  constructor(message: string) {
    super(message);
    this.name = 'MissingAgentApiKeyError';
  }
}

export const INDOPANET_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_network_details',
    description:
      'Inspect detailed nodes, links, simulation results, patterns, curves, controls, or customer points in the current Indopanet model.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        scope: {
          type: Type.STRING,
          description:
            'What to inspect: "summary", "nodes", "links", "customers", "patterns_curves", "diagnostics", or "asset".',
        },
        assetIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional list of specific node/link IDs to inspect.',
        },
      },
      required: ['scope'],
    },
  },
  {
    name: 'fly_to_indonesia_city',
    description:
      'Search and fly the Indopanet map viewport to an Indonesian BPS village (Desa/Kelurahan), district (Kecamatan), city, or regency (e.g., Lhoksukon / Lhoksukon / Aceh Utara, Bandung, Surabaya, Medan, Makassar).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Indonesian Desa/Kelurahan, Kecamatan, city, or regency name.',
        },
        zoom: {
          type: Type.NUMBER,
          description: 'Optional zoom level (11-17, default 14).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'create_junctions',
    description:
      'Create one or more Junction nodes on the Indopanet network. Provide lat/lng OR relative offsetMetersEast/offsetMetersNorth from an anchorNodeId or map center. Elevation is auto-sampled from active Indonesian DEM if omitted.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: 'Optional custom ID (e.g. J-1).' },
              lat: { type: Type.NUMBER },
              lng: { type: Type.NUMBER },
              anchorNodeId: { type: Type.STRING, description: 'Existing node ID or "MAP_CENTER" for relative placement.' },
              offsetMetersEast: { type: Type.NUMBER },
              offsetMetersNorth: { type: Type.NUMBER },
              elevation: { type: Type.NUMBER, description: 'Optional elevation in active unit (m or ft).' },
              baseDemand: { type: Type.NUMBER, description: 'Base demand in active flow units (default 1.5).' },
              patternId: { type: Type.STRING },
              tag: { type: Type.STRING, description: 'Zone / DMA tag.' },
            },
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'create_reservoirs',
    description:
      'Create one or more Reservoir source nodes. Provide head OR headOffsetMeters above terrain elevation (default +25 m so downstream gravity junctions get positive pressure).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              lat: { type: Type.NUMBER },
              lng: { type: Type.NUMBER },
              anchorNodeId: { type: Type.STRING },
              offsetMetersEast: { type: Type.NUMBER },
              offsetMetersNorth: { type: Type.NUMBER },
              elevation: { type: Type.NUMBER },
              head: { type: Type.NUMBER },
              headOffsetMeters: { type: Type.NUMBER },
              patternId: { type: Type.STRING },
              tag: { type: Type.STRING },
            },
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'create_tanks',
    description: 'Create one or more elevated or ground Tank nodes in Indopanet.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              lat: { type: Type.NUMBER },
              lng: { type: Type.NUMBER },
              anchorNodeId: { type: Type.STRING },
              offsetMetersEast: { type: Type.NUMBER },
              offsetMetersNorth: { type: Type.NUMBER },
              elevation: { type: Type.NUMBER },
              initLevel: { type: Type.NUMBER },
              minLevel: { type: Type.NUMBER },
              maxLevel: { type: Type.NUMBER },
              diameter: { type: Type.NUMBER },
              canOverflow: { type: Type.BOOLEAN },
              tag: { type: Type.STRING },
            },
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'create_pipes',
    description:
      'Create one or more Pipe links connecting existing nodes (fromNode -> toNode). Length is automatically computed geodesically if omitted.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              fromNode: { type: Type.STRING },
              toNode: { type: Type.STRING },
              diameter: { type: Type.NUMBER, description: 'Diameter in mm (SI) or in (US).' },
              length: { type: Type.NUMBER, description: 'Optional length in m (or ft); geodesic computed if omitted.' },
              roughness: { type: Type.NUMBER, description: 'Hazen-Williams C / roughness.' },
              material: { type: Type.STRING, description: 'e.g. PVC SNI, HDPE PN10, Ductile Iron, Steel.' },
              status: { type: Type.STRING, description: 'Open, Closed, or CV.' },
              minorLoss: { type: Type.NUMBER },
              tag: { type: Type.STRING },
            },
            required: ['fromNode', 'toNode'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'create_pumps',
    description:
      'Create a Pump link between two nodes. Supports constant power (kW) or 1-point design head/flow (automatically creates a pump curve).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fromNode: { type: Type.STRING },
        toNode: { type: Type.STRING },
        id: { type: Type.STRING },
        pumpType: { type: Type.STRING, description: '"1-point", "constant-power", or "custom-curve".' },
        powerKw: { type: Type.NUMBER },
        designFlow: { type: Type.NUMBER },
        designHead: { type: Type.NUMBER },
        curveId: { type: Type.STRING },
        speed: { type: Type.NUMBER },
      },
      required: ['fromNode', 'toNode'],
    },
  },
  {
    name: 'create_valves',
    description: 'Create a Valve link (PRV, PSV, PBV, FCV, TCV, GPV) between two nodes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fromNode: { type: Type.STRING },
        toNode: { type: Type.STRING },
        id: { type: Type.STRING },
        valveType: { type: Type.STRING, description: 'PRV, PSV, PBV, FCV, TCV, or GPV.' },
        diameter: { type: Type.NUMBER },
        setting: { type: Type.NUMBER },
        status: { type: Type.STRING, description: 'Active, Open, or Closed.' },
      },
      required: ['fromNode', 'toNode', 'valveType', 'setting'],
    },
  },
  {
    name: 'update_assets',
    description: 'Update attributes of one or more existing nodes or links (bulk or single edit).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        updates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              kind: { type: Type.STRING, description: '"node" or "link".' },
              id: { type: Type.STRING },
              enabled: { type: Type.BOOLEAN },
              elevation: { type: Type.NUMBER },
              baseDemand: { type: Type.NUMBER },
              head: { type: Type.NUMBER },
              initLevel: { type: Type.NUMBER },
              minLevel: { type: Type.NUMBER },
              maxLevel: { type: Type.NUMBER },
              diameter: { type: Type.NUMBER },
              length: { type: Type.NUMBER },
              roughness: { type: Type.NUMBER },
              minorLoss: { type: Type.NUMBER },
              status: { type: Type.STRING },
              material: { type: Type.STRING },
              setting: { type: Type.NUMBER },
              power: { type: Type.NUMBER },
              patternId: { type: Type.STRING },
              tag: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: ['kind', 'id'],
          },
        },
      },
      required: ['updates'],
    },
  },
  {
    name: 'delete_assets',
    description: 'Delete specified nodes or links cleanly from the network.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              kind: { type: Type.STRING, description: '"node" or "link".' },
              id: { type: Type.STRING },
            },
            required: ['kind', 'id'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'split_pipe',
    description: 'Split an existing pipe at its midpoint (or specified ratio 0.1..0.9) by inserting a new Junction.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pipeId: { type: Type.STRING },
        ratio: { type: Type.NUMBER, description: 'Split position along pipe (0.1 to 0.9, default 0.5).' },
      },
      required: ['pipeId'],
    },
  },
  {
    name: 'reverse_link',
    description: 'Reverse the direction (fromNode <-> toNode) of an existing pipe, pump, or valve.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        linkId: { type: Type.STRING },
      },
      required: ['linkId'],
    },
  },
  {
    name: 'add_pattern_or_curve',
    description: 'Create or update an EPANET time pattern (multipliers) or hydraulic curve (X-Y points).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: { type: Type.STRING, description: '"pattern" or "curve".' },
        id: { type: Type.STRING },
        description: { type: Type.STRING },
        patternCategory: { type: Type.STRING, description: 'demand, reservoir, pump, energy, or source.' },
        multipliers: { type: Type.ARRAY, items: { type: Type.NUMBER } },
        curveType: { type: Type.STRING, description: 'PUMP, EFFICIENCY, VOLUME, or HEADLOSS.' },
        points: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              x: { type: Type.NUMBER },
              y: { type: Type.NUMBER },
            },
            required: ['x', 'y'],
          },
        },
      },
      required: ['kind', 'id'],
    },
  },
  {
    name: 'update_simulation_options',
    description:
      'Configure EPANET simulation options, Demand Scenario mode (base/all/custom), demand model (DDA/PDA), water quality mode, or Indonesian UTM zone & CRS display.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        flowUnits: { type: Type.STRING, description: 'LPS, LPM, MLD, CMH, GPM, CFS, MGD.' },
        headlossFormula: { type: Type.STRING, description: 'H-W, D-W, or C-M.' },
        durationHours: { type: Type.NUMBER },
        hydraulicTimestepHours: { type: Type.NUMBER },
        demandMultiplier: { type: Type.NUMBER },
        demandScenarioMode: { type: Type.STRING, description: 'base (Kebutuhan dasar), all (Semua kebutuhan), or custom.' },
        demandIncludeExtraCategories: { type: Type.BOOLEAN },
        demandIncludeCustomerPoints: { type: Type.BOOLEAN },
        demandModel: { type: Type.STRING, description: 'DDA or PDA.' },
        minimumPressure: { type: Type.NUMBER },
        requiredPressure: { type: Type.NUMBER },
        qualityType: { type: Type.STRING, description: 'None, Chemical, Age, or Trace.' },
        preferredUtmZone: { type: Type.STRING, description: 'e.g. auto, 46N..54S.' },
        displayCrs: { type: Type.STRING, description: 'WGS84 or UTM.' },
      },
    },
  },
  {
    name: 'run_simulation',
    description:
      'Execute the official EPANET 2.2 WASM hydraulic & water quality simulation on the current Indopanet network and return full summary & diagnostics.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        openReportModal: { type: Type.BOOLEAN, description: 'Whether to open the Simulation Report modal in UI.' },
      },
    },
  },
  {
    name: 'run_network_review',
    description:
      'Run topology and data quality audit (orphan assets, proximity checks, crossing pipes, disconnected subnets, attribute anomalies).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        proximityToleranceM: { type: Type.NUMBER, description: 'Tolerance in meters (default 12).' },
        openLeftPanel: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'create_customer_points',
    description:
      'Create customer service points (SR / pelanggan) along or near pipes and auto-allocate them to eligible nearby pipes and junctions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              label: { type: Type.STRING },
              lat: { type: Type.NUMBER },
              lng: { type: Type.NUMBER },
              baseDemand: { type: Type.NUMBER },
              zone: { type: Type.STRING },
            },
            required: ['lat', 'lng'],
          },
        },
        autoAllocate: { type: Type.BOOLEAN },
        maxDiameterMm: { type: Type.NUMBER },
        maxDistanceM: { type: Type.NUMBER },
      },
      required: ['items'],
    },
  },
  {
    name: 'allocate_customers',
    description: 'Allocate imported customer points (SR) to eligible nearby pipes and junctions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        maxDiameterMm: { type: Type.NUMBER, description: 'Max pipe diameter in mm (default 300).' },
        maxDistanceM: { type: Type.NUMBER, description: 'Max perpendicular distance in m (default 80).' },
      },
    },
  },
  {
    name: 'run_engineering_analysis',
    description:
      'Run Fire Flow availability analysis, Valve Criticality isolation impact analysis, or find HGL hydraulic path between two nodes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        analysisType: { type: Type.STRING, description: '"fireflow", "criticality", or "hgl_path".' },
        startNodeId: { type: Type.STRING },
        endNodeId: { type: Type.STRING },
        requiredFireFlowLps: { type: Type.NUMBER },
        minResidualPressureM: { type: Type.NUMBER },
        openBottomTab: { type: Type.BOOLEAN },
      },
      required: ['analysisType'],
    },
  },
  {
    name: 'configure_map_view',
    description:
      'Change map basemap, symbology colors/labels, flow arrows, dark/light theme, language, or open workspace panels and modals (including help, demands, simSettings, operationalData, modelBuilder, georeference, exportGeoJson, customerWizard, customerAlloc, report, printMap).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        basemap: { type: Type.STRING, description: 'carto-light, carto-dark, osm, satellite, satellite-hybrid, topo, or cad-grid.' },
        nodeColorBy: { type: Type.STRING, description: 'none, pressure, head, elevation, demand, actualDemand, waterAge, quality.' },
        linkColorBy: { type: Type.STRING, description: 'none, flow, velocity, unitHeadloss, diameter, roughness, status.' },
        nodeLabelBy: { type: Type.STRING, description: 'none, id, elevation, pressure, head, demand, waterAge, quality.' },
        linkLabelBy: { type: Type.STRING, description: 'none, id, diameter, length, roughness, flow, velocity, unitHeadloss, status.' },
        showFlowArrows: { type: Type.BOOLEAN },
        showCustomerPoints: { type: Type.BOOLEAN },
        showZones: { type: Type.BOOLEAN },
        darkMode: { type: Type.BOOLEAN },
        lang: { type: Type.STRING, description: 'id or en.' },
        fitToNetwork: { type: Type.BOOLEAN },
        bottomTab: { type: Type.STRING, description: 'tables, hgl, timeseries, fireflow, criticality, calibration, scripts, scenarios, boq.' },
        leftTab: { type: Type.STRING, description: 'review, collections, scripts.' },
        openModal: {
          type: Type.STRING,
          description: 'help, demands, simSettings, operationalData, modelBuilder, georeference, exportGeoJson, customerWizard, customerAlloc, report, printMap, or none.',
        },
        focusAssetId: { type: Type.STRING },
        focusAssetKind: { type: Type.STRING, description: 'node or link.' },
      },
    },
  },
  {
    name: 'export_model_file',
    description: 'Trigger local file export from Indopanet (.inp, .geojson, .csv, .xlsx, or .idpnet.json).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        format: { type: Type.STRING, description: 'inp, geojson, csv, xlsx, or project.' },
      },
      required: ['format'],
    },
  },
  {
    name: 'run_epanet_script',
    description: 'Execute JavaScript automation script against the live network via Indopanet scripting sandbox.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        code: { type: Type.STRING },
      },
      required: ['code'],
    },
  },
];

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getConfiguredApiKeys(env: Record<string, string | undefined>) {
  const geminiKey = (env.GEMINI_API_KEY || '').trim();
  const groqKey = (env.GROQ_API_KEY || '').trim();
  const openRouterKey = (env.OPENROUTER_API_KEY || '').trim();

  return {
    geminiKey: geminiKey && geminiKey !== 'MY_GEMINI_API_KEY' ? geminiKey : '',
    groqKey: groqKey && !groqKey.startsWith('MY_') ? groqKey : '',
    openRouterKey: openRouterKey && !openRouterKey.startsWith('MY_') ? openRouterKey : '',
  };
}

export function listConfiguredAgentCandidates(
  env: Record<string, string | undefined> = process.env
): AgentProviderCandidate[] {
  const keys = getConfiguredApiKeys(env);
  const candidates: AgentProviderCandidate[] = [];

  if (keys.geminiKey) {
    for (const model of OFFICIAL_GEMINI_FREE_MODELS) {
      candidates.push({
        provider: 'gemini',
        model,
        // Per gemini-api guidelines: omit temperature on gemini-4-*, set 0.2 on Flash Lite fallback
        temperature: model === 'gemini-4-hydrogen' ? undefined : OFFICIAL_AGENT_TEMPERATURE,
      });
    }
  }

  if (keys.groqKey) {
    const groqCfg = OFFICIAL_OPENAI_COMPAT_FREE_PROVIDERS.find((p) => p.id === 'groq-free');
    if (groqCfg) {
      for (const model of groqCfg.models) {
        candidates.push({
          provider: 'groq',
          model,
          temperature: OFFICIAL_AGENT_TEMPERATURE,
        });
      }
    }
  }

  if (keys.openRouterKey) {
    const orCfg = OFFICIAL_OPENAI_COMPAT_FREE_PROVIDERS.find((p) => p.id === 'openrouter-free');
    if (orCfg) {
      for (const model of orCfg.models) {
        candidates.push({
          provider: 'openrouter',
          model,
          temperature: OFFICIAL_AGENT_TEMPERATURE,
        });
      }
    }
  }

  return candidates;
}

export function isTransientModelError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('500') ||
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('resource_exhausted') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('rate limit') ||
    msg.includes('timeout') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset')
  );
}

function schemaToJsonSchema(schema: Schema | undefined): Record<string, unknown> {
  if (!schema) return { type: 'object', properties: {} };
  const rawType = typeof schema.type === 'string' ? schema.type.toLowerCase() : 'object';
  const out: Record<string, unknown> = { type: rawType };
  if (schema.description) out.description = schema.description;
  if (schema.properties) {
    const props: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(schema.properties)) {
      props[k] = schemaToJsonSchema(v);
    }
    out.properties = props;
  }
  if (schema.items) {
    out.items = schemaToJsonSchema(schema.items);
  }
  if (Array.isArray(schema.required) && schema.required.length > 0) {
    out.required = schema.required;
  }
  return out;
}

export function convertToolsToOpenAiFormat(tools: FunctionDeclaration[]) {
  return tools.map((fn) => ({
    type: 'function' as const,
    function: {
      name: fn.name,
      description: fn.description || '',
      parameters: schemaToJsonSchema(fn.parameters),
    },
  }));
}

interface OpenAiChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_call_id?: string;
  name?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
}

export function convertGeminiContentsToOpenAiMessages(
  contents: Content[],
  systemInstruction: string
): OpenAiChatMessage[] {
  const messages: OpenAiChatMessage[] = [
    { role: 'system', content: systemInstruction },
  ];

  let toolSeq = 0;
  for (const item of contents) {
    const parts = Array.isArray(item.parts) ? item.parts : [];
    const role = item.role === 'model' ? 'assistant' : 'user';

    const textChunks: string[] = [];
    const toolCalls: NonNullable<OpenAiChatMessage['tool_calls']> = [];
    const toolResponses: OpenAiChatMessage[] = [];

    for (const part of parts as Part[]) {
      if (typeof part.text === 'string' && part.text.trim()) {
        textChunks.push(part.text);
      }
      if (part.functionCall && part.functionCall.name) {
        toolSeq += 1;
        toolCalls.push({
          id: part.functionCall.id || `call_${toolSeq}`,
          type: 'function',
          function: {
            name: part.functionCall.name,
            arguments: JSON.stringify(part.functionCall.args ?? {}),
          },
        });
      }
      if (part.functionResponse && part.functionResponse.name) {
        toolSeq += 1;
        toolResponses.push({
          role: 'tool',
          tool_call_id: part.functionResponse.id || `call_${toolSeq}`,
          name: part.functionResponse.name,
          content: JSON.stringify(part.functionResponse.response ?? {}),
        });
      }
    }

    if (toolResponses.length > 0) {
      messages.push(...toolResponses);
    }
    if (textChunks.length > 0 || toolCalls.length > 0) {
      messages.push({
        role,
        content: textChunks.length > 0 ? textChunks.join('\n') : null,
        ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
      });
    }
  }

  return messages;
}

interface OpenAiCompatResponsePayload {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        id?: string;
        function?: { name?: string; arguments?: string };
      }>;
    };
  }>;
  error?: { message?: string };
}

export async function runIndopanetAgentServerChat(params: {
  contents: Content[];
  lang: AgentLang;
  workspaceContext: string;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  geminiInvoker?: (req: {
    apiKey: string;
    model: string;
    contents: Content[];
    systemInstruction: string;
    temperature?: number;
  }) => Promise<{
    text: string;
    functionCalls: AgentToolCallPayload[];
    assistantContent: Content | null;
  }>;
}): Promise<AgentServerChatResult> {
  const env = params.env ?? process.env;
  const fetchFn = params.fetchImpl ?? fetch;
  const keys = getConfiguredApiKeys(env);
  const candidates = listConfiguredAgentCandidates(env);

  if (candidates.length === 0) {
    throw new MissingAgentApiKeyError(
      params.lang === 'en'
        ? 'No AI API key is configured on the server. Set GEMINI_API_KEY in Settings > Secrets to enable Indopanet AI Agent.'
        : 'GEMINI_API_KEY belum dikonfigurasi pada server. Atur secret GEMINI_API_KEY di panel Settings > Secrets AI Studio untuk mengaktifkan Indopanet AI Agent versi Web.'
    );
  }

  const systemInstruction = buildIndopanetSystemInstruction(
    params.lang,
    params.workspaceContext
  );
  const attemptedModels: string[] = [];
  let lastError: unknown = null;

  for (const candidate of candidates) {
    attemptedModels.push(`${candidate.provider}:${candidate.model}`);
    try {
      if (candidate.provider === 'gemini') {
        if (params.geminiInvoker) {
          const out = await params.geminiInvoker({
            apiKey: keys.geminiKey,
            model: candidate.model,
            contents: params.contents,
            systemInstruction,
            temperature: candidate.temperature,
          });
          return {
            ...out,
            model: candidate.model,
            provider: candidate.provider,
            temperature: candidate.temperature ?? null,
            attemptedModels,
          };
        }

        const ai = createGeminiClient(keys.geminiKey);
        const config: Record<string, unknown> = {
          systemInstruction,
          tools: [{ functionDeclarations: INDOPANET_TOOLS }],
        };
        if (candidate.model === 'gemini-4-hydrogen') {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        } else if (typeof candidate.temperature === 'number') {
          config.temperature = candidate.temperature;
        }

        const response = await ai.models.generateContent({
          model: candidate.model,
          contents: params.contents,
          config,
        });

        const candidateContent = response.candidates?.[0]?.content ?? null;
        const functionCalls = (response.functionCalls ?? []) as AgentToolCallPayload[];
        const text = response.text ?? '';

        return {
          text,
          functionCalls,
          assistantContent: candidateContent,
          model: candidate.model,
          provider: candidate.provider,
          temperature: candidate.temperature ?? null,
          attemptedModels,
        };
      }

      // OpenAI-compatible Free Tier Provider (Groq / OpenRouter) with strict temperature: 0.2
      const providerCfg = OFFICIAL_OPENAI_COMPAT_FREE_PROVIDERS.find(
        (p) =>
          (candidate.provider === 'groq' && p.id === 'groq-free') ||
          (candidate.provider === 'openrouter' && p.id === 'openrouter-free')
      );
      if (!providerCfg) continue;

      const apiKey = candidate.provider === 'groq' ? keys.groqKey : keys.openRouterKey;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      };
      if (candidate.provider === 'openrouter') {
        headers['HTTP-Referer'] = 'https://indopanet.local';
        headers['X-Title'] = 'Indopanet AI Agent';
      }

      const resp = await fetchFn(providerCfg.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: candidate.model,
          temperature: OFFICIAL_AGENT_TEMPERATURE,
          messages: convertGeminiContentsToOpenAiMessages(params.contents, systemInstruction),
          tools: convertToolsToOpenAiFormat(INDOPANET_TOOLS),
          tool_choice: 'auto',
        }),
      });

      const rawBody = await resp.text();
      let payload: OpenAiCompatResponsePayload | null = null;
      if (rawBody && !rawBody.trim().startsWith('<')) {
        try {
          payload = JSON.parse(rawBody) as OpenAiCompatResponsePayload;
        } catch {
          payload = null;
        }
      }
      if (!resp.ok || !payload) {
        throw new Error(
          `${resp.status} ${payload?.error?.message || resp.statusText || 'Upstream AI error (non-JSON response)'}`
        );
      }

      const msg = payload.choices?.[0]?.message;
      const text = (msg?.content || '').trim();
      const rawCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
      const functionCalls: AgentToolCallPayload[] = rawCalls.map((tc, idx) => {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = tc.function?.arguments
            ? (JSON.parse(tc.function.arguments) as Record<string, unknown>)
            : {};
        } catch {
          parsedArgs = {};
        }
        return {
          id: tc.id || `oa_${idx}`,
          name: tc.function?.name || '',
          args: parsedArgs,
        };
      });

      const assistantParts: Part[] = [];
      if (text) assistantParts.push({ text });
      for (const fc of functionCalls) {
        if (fc.name) {
          assistantParts.push({
            functionCall: {
              id: fc.id,
              name: fc.name,
              args: fc.args,
            },
          });
        }
      }

      return {
        text,
        functionCalls,
        assistantContent: assistantParts.length > 0 ? { role: 'model', parts: assistantParts } : null,
        model: candidate.model,
        provider: candidate.provider,
        temperature: OFFICIAL_AGENT_TEMPERATURE,
        attemptedModels,
      };
    } catch (err) {
      lastError = err;
      if (!isTransientModelError(err) && candidates.length === 1) {
        throw err;
      }
      // Continue trying fallback free models if error is transient OR another provider remains
      const isLast = candidate === candidates[candidates.length - 1];
      if (isLast) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All configured free AI models failed to respond.');
}
