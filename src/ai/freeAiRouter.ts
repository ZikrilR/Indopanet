import {
  buildIndopanetCorePrompt,
  INDOPANET_STRICT_REFUSAL_TEXT,
  INDOPANET_STRICT_REFUSAL_TEXT_EN,
} from './indopanetCoreContext';
import { HELP_INDOPANET_MODULES } from '../data/helpIndopanetDocs';
import { getTranslations } from '../i18n/translations';
import { resolveIndonesianCityTarget } from '../services/agentTools';
import { buildRoadAlignedTopology } from '../services/roadNetworkBuilder';

export type AgentStatus = 'idle' | 'loading' | 'success' | 'error';

export type FreeAiProviderId = 'gemini' | 'groq' | 'openrouter' | 'custom' | 'local';

export const FREE_AI_TEMPERATURE = 0.2;
export const FREE_AI_STORAGE_KEY = 'indopanet_free_ai_slot_v1';

export interface FreeAiSlotConfig {
  geminiApiKey?: string;
  groqApiKey?: string;
  openRouterApiKey?: string;
  customEndpoint?: string;
  customApiKey?: string;
  customModel?: string;
  customHeaders?: Record<string, string>;
  preferredProvider?: Exclude<FreeAiProviderId, 'local'>;
}

export interface FreeAiCandidate {
  provider: Exclude<FreeAiProviderId, 'local'>;
  endpoint: string;
  model: string;
  apiKey: string;
  headers?: Record<string, string>;
}

export interface RouterToolCall {
  id?: string;
  name?: string;
  args?: Record<string, unknown>;
}

export interface RouterMessagePart {
  text?: string;
  functionCall?: RouterToolCall;
  functionResponse?: {
    id?: string;
    name: string;
    response: Record<string, unknown>;
  };
}

export interface RouterContentMessage {
  role: string;
  parts: RouterMessagePart[];
}

export interface FreeAiChatRequest {
  contents: RouterContentMessage[];
  lang: 'id' | 'en';
  workspaceContext: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  slotConfig?: FreeAiSlotConfig;
  enableTools?: boolean;
}

export interface FreeAiChatResponse {
  text: string;
  functionCalls: RouterToolCall[];
  assistantContent: RouterContentMessage | null;
  model: string;
  provider: FreeAiProviderId;
  temperature: number | null;
  attemptedModels: string[];
  agentStatus: AgentStatus;
}

export class FreeAiRouterError extends Error {
  readonly status?: number;
  readonly code: string;
  readonly switchable: boolean;
  readonly attemptedModels: string[];

  constructor(
    message: string,
    opts: {
      status?: number;
      code: string;
      switchable: boolean;
      attemptedModels?: string[];
    }
  ) {
    super(message);
    this.name = 'FreeAiRouterError';
    this.status = opts.status;
    this.code = opts.code;
    this.switchable = opts.switchable;
    this.attemptedModels = opts.attemptedModels ?? [];
  }
}

export const FREE_AI_PROVIDER_CHAINS = {
  gemini: {
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    models: ['gemini-2.5-flash', 'gemini-2.0-flash'],
  },
  groq: {
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
  },
  openrouter: {
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    models: ['google/gemma-3-27b-it:free', 'meta-llama/llama-3.3-70b-instruct:free'],
  },
} as const;

export const INDOPANET_ROUTER_TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'get_network_details',
      description:
        'Inspect detailed nodes, links, simulation results, patterns, curves, controls, or customer points in the current Indopanet model.',
      parameters: {
        type: 'object',
        properties: {
          scope: {
            type: 'string',
            description:
              'What to inspect: "summary", "nodes", "links", "customers", "patterns_curves", "diagnostics", or "asset".',
          },
          assetIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional list of specific node/link IDs to inspect.',
          },
        },
        required: ['scope'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'fly_to_indonesia_city',
      description:
        'Search and fly the Indopanet map viewport to an Indonesian BPS village (Desa/Kelurahan), district (Kecamatan), city, or regency.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Indonesian region, city, district, or village name.' },
          zoom: { type: 'number', description: 'Optional zoom level (11-17, default 14).' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_junctions',
      description:
        'Create one or more Junction nodes on the Indopanet network using lat/lng or relative offsets from an anchorNodeId or MAP_CENTER.',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                lat: { type: 'number' },
                lng: { type: 'number' },
                anchorNodeId: { type: 'string' },
                offsetMetersEast: { type: 'number' },
                offsetMetersNorth: { type: 'number' },
                elevation: { type: 'number' },
                baseDemand: { type: 'number' },
                patternId: { type: 'string' },
                tag: { type: 'string' },
              },
            },
          },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_reservoirs',
      description: 'Create one or more Reservoir source nodes with head or headOffsetMeters.',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                lat: { type: 'number' },
                lng: { type: 'number' },
                anchorNodeId: { type: 'string' },
                offsetMetersEast: { type: 'number' },
                offsetMetersNorth: { type: 'number' },
                elevation: { type: 'number' },
                head: { type: 'number' },
                headOffsetMeters: { type: 'number' },
                patternId: { type: 'string' },
                tag: { type: 'string' },
              },
            },
          },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_tanks',
      description: 'Create one or more elevated or ground Tank nodes in Indopanet.',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                lat: { type: 'number' },
                lng: { type: 'number' },
                anchorNodeId: { type: 'string' },
                offsetMetersEast: { type: 'number' },
                offsetMetersNorth: { type: 'number' },
                elevation: { type: 'number' },
                initLevel: { type: 'number' },
                minLevel: { type: 'number' },
                maxLevel: { type: 'number' },
                diameter: { type: 'number' },
                canOverflow: { type: 'boolean' },
                tag: { type: 'string' },
              },
            },
          },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_pipes',
      description: 'Create one or more Pipe links connecting existing nodes (fromNode -> toNode).',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                fromNode: { type: 'string' },
                toNode: { type: 'string' },
                diameter: { type: 'number' },
                length: { type: 'number' },
                roughness: { type: 'number' },
                material: { type: 'string' },
                status: { type: 'string' },
                minorLoss: { type: 'number' },
                tag: { type: 'string' },
                alignToRoad: {
                  type: 'boolean',
                  description: 'Auto-insert street-bend vertices when true.',
                },
                vertices: {
                  type: 'array',
                  description: 'Intermediate road bend coordinates [{lat, lng}] along the street corridor.',
                  items: {
                    type: 'object',
                    properties: {
                      lat: { type: 'number' },
                      lng: { type: 'number' },
                    },
                    required: ['lat', 'lng'],
                  },
                },
              },
              required: ['fromNode', 'toNode'],
            },
          },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_pumps',
      description: 'Create a Pump link between two nodes.',
      parameters: {
        type: 'object',
        properties: {
          fromNode: { type: 'string' },
          toNode: { type: 'string' },
          id: { type: 'string' },
          pumpType: { type: 'string' },
          powerKw: { type: 'number' },
          designFlow: { type: 'number' },
          designHead: { type: 'number' },
          curveId: { type: 'string' },
          speed: { type: 'number' },
        },
        required: ['fromNode', 'toNode'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_valves',
      description: 'Create a Valve link (PRV, PSV, PBV, FCV, TCV, GPV) between two nodes.',
      parameters: {
        type: 'object',
        properties: {
          fromNode: { type: 'string' },
          toNode: { type: 'string' },
          id: { type: 'string' },
          valveType: { type: 'string' },
          diameter: { type: 'number' },
          setting: { type: 'number' },
          status: { type: 'string' },
        },
        required: ['fromNode', 'toNode', 'valveType', 'setting'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'update_assets',
      description: 'Update attributes of existing nodes or links.',
      parameters: {
        type: 'object',
        properties: {
          updates: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string' },
                id: { type: 'string' },
                enabled: { type: 'boolean' },
                elevation: { type: 'number' },
                baseDemand: { type: 'number' },
                head: { type: 'number' },
                diameter: { type: 'number' },
                length: { type: 'number' },
                roughness: { type: 'number' },
                status: { type: 'string' },
                setting: { type: 'number' },
                tag: { type: 'string' },
              },
              required: ['kind', 'id'],
            },
          },
        },
        required: ['updates'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'delete_assets',
      description: 'Delete specified nodes or links from the network.',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string' },
                id: { type: 'string' },
              },
              required: ['kind', 'id'],
            },
          },
        },
        required: ['items'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'split_pipe',
      description: 'Split an existing pipe by inserting a new Junction.',
      parameters: {
        type: 'object',
        properties: {
          pipeId: { type: 'string' },
          ratio: { type: 'number' },
        },
        required: ['pipeId'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'reverse_link',
      description: 'Reverse the direction (fromNode <-> toNode) of an existing link.',
      parameters: {
        type: 'object',
        properties: {
          linkId: { type: 'string' },
        },
        required: ['linkId'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'add_pattern_or_curve',
      description: 'Create or update an EPANET time pattern or hydraulic curve.',
      parameters: {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          id: { type: 'string' },
          description: { type: 'string' },
          patternCategory: { type: 'string' },
          multipliers: { type: 'array', items: { type: 'number' } },
          curveType: { type: 'string' },
          points: {
            type: 'array',
            items: {
              type: 'object',
              properties: { x: { type: 'number' }, y: { type: 'number' } },
              required: ['x', 'y'],
            },
          },
        },
        required: ['kind', 'id'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'update_simulation_options',
      description:
        'Configure EPANET simulation options, Demand Scenario mode, DDA/PDA, water quality, or Indonesian UTM zone & CRS display.',
      parameters: {
        type: 'object',
        properties: {
          flowUnits: { type: 'string' },
          headlossFormula: { type: 'string' },
          durationHours: { type: 'number' },
          hydraulicTimestepHours: { type: 'number' },
          demandMultiplier: { type: 'number' },
          demandScenarioMode: { type: 'string' },
          demandIncludeExtraCategories: { type: 'boolean' },
          demandIncludeCustomerPoints: { type: 'boolean' },
          demandModel: { type: 'string' },
          minimumPressure: { type: 'number' },
          requiredPressure: { type: 'number' },
          qualityType: { type: 'string' },
          preferredUtmZone: { type: 'string' },
          displayCrs: { type: 'string' },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'run_simulation',
      description: 'Execute EPANET 2.2 WASM hydraulic & water quality simulation.',
      parameters: {
        type: 'object',
        properties: {
          openReportModal: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'run_network_review',
      description: 'Run topology and data quality audit on the network.',
      parameters: {
        type: 'object',
        properties: {
          proximityToleranceM: { type: 'number' },
          openLeftPanel: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'allocate_customers',
      description: 'Allocate imported customer points (SR) to eligible nearby pipes and junctions.',
      parameters: {
        type: 'object',
        properties: {
          maxDiameterMm: { type: 'number' },
          maxDistanceM: { type: 'number' },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'run_engineering_analysis',
      description: 'Run Fire Flow, Valve Criticality, or HGL Path analysis.',
      parameters: {
        type: 'object',
        properties: {
          analysisType: { type: 'string' },
          startNodeId: { type: 'string' },
          endNodeId: { type: 'string' },
          requiredFireFlowLps: { type: 'number' },
          minResidualPressureM: { type: 'number' },
          openBottomTab: { type: 'boolean' },
        },
        required: ['analysisType'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'configure_map_view',
      description: 'Change basemap, symbology colors/labels, theme, language, panels, or modals.',
      parameters: {
        type: 'object',
        properties: {
          basemap: { type: 'string' },
          nodeColorBy: { type: 'string' },
          linkColorBy: { type: 'string' },
          nodeLabelBy: { type: 'string' },
          linkLabelBy: { type: 'string' },
          showFlowArrows: { type: 'boolean' },
          showCustomerPoints: { type: 'boolean' },
          showZones: { type: 'boolean' },
          darkMode: { type: 'boolean' },
          lang: { type: 'string' },
          fitToNetwork: { type: 'boolean' },
          bottomTab: { type: 'string' },
          leftTab: { type: 'string' },
          openModal: { type: 'string' },
          focusAssetId: { type: 'string' },
          focusAssetKind: { type: 'string' },
        },
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'export_model_file',
      description: 'Trigger local file export (.inp, .geojson, .csv, .xlsx, or project).',
      parameters: {
        type: 'object',
        properties: {
          format: { type: 'string' },
        },
        required: ['format'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'run_epanet_script',
      description: 'Execute JavaScript automation script in the Indopanet sandbox.',
      parameters: {
        type: 'object',
        properties: {
          code: { type: 'string' },
        },
        required: ['code'],
      },
    },
  },
];

function cleanKey(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('MY_')) return '';
  return trimmed;
}

export function readFreeAiSlotFromStorage(): FreeAiSlotConfig {
  const out: FreeAiSlotConfig = {};

  // Read optional Vite client env variables if present at build time
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
    if (metaEnv) {
      if (cleanKey(metaEnv.VITE_GEMINI_API_KEY)) out.geminiApiKey = cleanKey(metaEnv.VITE_GEMINI_API_KEY);
      if (cleanKey(metaEnv.VITE_GROQ_API_KEY)) out.groqApiKey = cleanKey(metaEnv.VITE_GROQ_API_KEY);
      if (cleanKey(metaEnv.VITE_OPENROUTER_API_KEY)) out.openRouterApiKey = cleanKey(metaEnv.VITE_OPENROUTER_API_KEY);
      if (cleanKey(metaEnv.VITE_CUSTOM_AI_ENDPOINT)) out.customEndpoint = cleanKey(metaEnv.VITE_CUSTOM_AI_ENDPOINT);
      if (cleanKey(metaEnv.VITE_CUSTOM_AI_API_KEY)) out.customApiKey = cleanKey(metaEnv.VITE_CUSTOM_AI_API_KEY);
      if (cleanKey(metaEnv.VITE_CUSTOM_AI_MODEL)) out.customModel = cleanKey(metaEnv.VITE_CUSTOM_AI_MODEL);
    }
  } catch {
    // ignore outside Vite runtime (e.g. Node unit tests)
  }

  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return out;
  }

  try {
    const raw =
      window.localStorage.getItem(FREE_AI_STORAGE_KEY) ||
      window.localStorage.getItem('indopanet_custom_ai_slot');
    if (!raw) return out;
    const parsed = JSON.parse(raw) as Partial<FreeAiSlotConfig> & {
      endpoint?: string;
      apiKey?: string;
      model?: string;
    };
    if (cleanKey(parsed.geminiApiKey)) out.geminiApiKey = cleanKey(parsed.geminiApiKey);
    if (cleanKey(parsed.groqApiKey)) out.groqApiKey = cleanKey(parsed.groqApiKey);
    if (cleanKey(parsed.openRouterApiKey)) out.openRouterApiKey = cleanKey(parsed.openRouterApiKey);
    const customEndpoint = cleanKey(parsed.customEndpoint ?? parsed.endpoint);
    const customApiKey = cleanKey(parsed.customApiKey ?? parsed.apiKey);
    const customModel = cleanKey(parsed.customModel ?? parsed.model);
    if (customEndpoint) out.customEndpoint = customEndpoint;
    if (customApiKey) out.customApiKey = customApiKey;
    if (customModel) out.customModel = customModel;
    if (parsed.customHeaders && typeof parsed.customHeaders === 'object') {
      out.customHeaders = parsed.customHeaders;
    }
    if (
      parsed.preferredProvider === 'gemini' ||
      parsed.preferredProvider === 'groq' ||
      parsed.preferredProvider === 'openrouter' ||
      parsed.preferredProvider === 'custom'
    ) {
      out.preferredProvider = parsed.preferredProvider;
    }
  } catch {
    // ignore malformed localStorage JSON
  }

  return out;
}

export function saveFreeAiSlotToStorage(config: FreeAiSlotConfig): FreeAiSlotConfig {
  const sanitized: FreeAiSlotConfig = {};
  if (cleanKey(config.geminiApiKey)) sanitized.geminiApiKey = cleanKey(config.geminiApiKey);
  if (cleanKey(config.groqApiKey)) sanitized.groqApiKey = cleanKey(config.groqApiKey);
  if (cleanKey(config.openRouterApiKey)) sanitized.openRouterApiKey = cleanKey(config.openRouterApiKey);
  if (cleanKey(config.customEndpoint)) sanitized.customEndpoint = cleanKey(config.customEndpoint);
  if (cleanKey(config.customApiKey)) sanitized.customApiKey = cleanKey(config.customApiKey);
  if (cleanKey(config.customModel)) sanitized.customModel = cleanKey(config.customModel);
  if (config.customHeaders && typeof config.customHeaders === 'object') {
    sanitized.customHeaders = config.customHeaders;
  }
  if (
    config.preferredProvider === 'gemini' ||
    config.preferredProvider === 'groq' ||
    config.preferredProvider === 'openrouter' ||
    config.preferredProvider === 'custom'
  ) {
    sanitized.preferredProvider = config.preferredProvider;
  }
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      window.localStorage.setItem(FREE_AI_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // ignore storage quota errors
    }
  }
  return sanitized;
}

export function clearFreeAiSlotFromStorage(): void {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      window.localStorage.removeItem(FREE_AI_STORAGE_KEY);
      window.localStorage.removeItem('indopanet_custom_ai_slot');
    } catch {
      // ignore storage errors
    }
  }
}

export function listFreeAiCandidates(slotConfig?: FreeAiSlotConfig): FreeAiCandidate[] {
  const cfg = slotConfig ?? readFreeAiSlotFromStorage();
  const candidates: FreeAiCandidate[] = [];

  const pushProvider = (provider: Exclude<FreeAiProviderId, 'local'>) => {
    if (provider === 'gemini') {
      const key = cleanKey(cfg.geminiApiKey);
      if (!key) return;
      for (const model of FREE_AI_PROVIDER_CHAINS.gemini.models) {
        candidates.push({
          provider: 'gemini',
          endpoint: FREE_AI_PROVIDER_CHAINS.gemini.endpoint,
          model,
          apiKey: key,
        });
      }
      return;
    }
    if (provider === 'groq') {
      const key = cleanKey(cfg.groqApiKey);
      if (!key) return;
      for (const model of FREE_AI_PROVIDER_CHAINS.groq.models) {
        candidates.push({
          provider: 'groq',
          endpoint: FREE_AI_PROVIDER_CHAINS.groq.endpoint,
          model,
          apiKey: key,
        });
      }
      return;
    }
    if (provider === 'openrouter') {
      const key = cleanKey(cfg.openRouterApiKey);
      if (!key) return;
      for (const model of FREE_AI_PROVIDER_CHAINS.openrouter.models) {
        candidates.push({
          provider: 'openrouter',
          endpoint: FREE_AI_PROVIDER_CHAINS.openrouter.endpoint,
          model,
          apiKey: key,
          headers: {
            'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://indopanet.local',
            'X-Title': 'Indopanet AI Agent',
          },
        });
      }
      return;
    }
    if (provider === 'custom') {
      const endpoint = cleanKey(cfg.customEndpoint);
      if (!endpoint) return;
      candidates.push({
        provider: 'custom',
        endpoint,
        model: cleanKey(cfg.customModel) || 'gpt-4o-mini',
        apiKey: cleanKey(cfg.customApiKey),
        headers: cfg.customHeaders,
      });
    }
  };

  const order: Array<Exclude<FreeAiProviderId, 'local'>> = ['gemini', 'groq', 'openrouter', 'custom'];
  if (cfg.preferredProvider) {
    pushProvider(cfg.preferredProvider);
    for (const p of order) {
      if (p !== cfg.preferredProvider) pushProvider(p);
    }
  } else {
    for (const p of order) pushProvider(p);
  }

  return candidates;
}

export function getActiveFreeAiModelLabel(slotConfig?: FreeAiSlotConfig): string {
  const candidates = listFreeAiCandidates(slotConfig);
  if (candidates.length > 0) {
    return `${candidates[0].model} (${candidates[0].provider})`;
  }
  return 'indopanet-local-core';
}

export function shouldAutoSwitchHttpStatus(status: number): boolean {
  return status === 429 || status === 401 || status === 403 || status === 404 || status >= 500;
}

export async function parseJsonDefensively<T>(
  resp: Response,
  providerLabel: string,
  attemptedModels: string[],
  lang: 'id' | 'en' = 'id'
): Promise<T> {
  const aiText = getTranslations(lang).aiAgent;
  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  const rawBody = await resp.text();
  const looksLikeHtml = /^\s*</.test(rawBody) || contentType.includes('text/html');

  if (!contentType.includes('application/json') || looksLikeHtml) {
    const template = looksLikeHtml ? aiText.errorNonJsonHtml : aiText.errorNonJsonType;
    const message = template
      .replace('{provider}', providerLabel)
      .replace('{status}', String(resp.status))
      .replace('{contentType}', contentType || (lang === 'en' ? 'empty' : 'kosong'));
    throw new FreeAiRouterError(
      message,
      {
        status: resp.status,
        code: 'NON_JSON_RESPONSE',
        switchable: true,
        attemptedModels,
      }
    );
  }

  if (!rawBody.trim()) {
    throw new FreeAiRouterError(
      aiText.errorEmptyJson
        .replace('{provider}', providerLabel)
        .replace('{status}', String(resp.status)),
      {
        status: resp.status,
        code: 'EMPTY_JSON_RESPONSE',
        switchable: true,
        attemptedModels,
      }
    );
  }

  try {
    return JSON.parse(rawBody) as T;
  } catch {
    throw new FreeAiRouterError(
      aiText.errorInvalidJson
        .replace('{provider}', providerLabel)
        .replace('{status}', String(resp.status)),
      {
        status: resp.status,
        code: 'INVALID_JSON',
        switchable: true,
        attemptedModels,
      }
    );
  }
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

export function convertContentsToOpenAiMessages(
  contents: RouterContentMessage[],
  systemPrompt: string
): OpenAiChatMessage[] {
  const messages: OpenAiChatMessage[] = [{ role: 'system', content: systemPrompt }];

  let toolSeq = 0;
  for (const item of contents) {
    const parts = Array.isArray(item.parts) ? item.parts : [];
    const role = item.role === 'model' ? 'assistant' : 'user';
    const textChunks: string[] = [];
    const toolCalls: NonNullable<OpenAiChatMessage['tool_calls']> = [];
    const toolResponses: OpenAiChatMessage[] = [];

    for (const part of parts) {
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

interface OpenAiCompatPayload {
  // OpenAI-compatible schema
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        id?: string;
        function?: { name?: string; arguments?: string };
      }>;
    };
  }>;
  error?: { message?: string } | string;
  // Direct turn schema (for test mocks / compatible adapters)
  text?: string;
  functionCalls?: RouterToolCall[];
  assistantContent?: RouterContentMessage | null;
  model?: string;
  provider?: FreeAiProviderId;
  temperature?: number | null;
}

function isStrictOffTopicQuery(text: string): boolean {
  const q = text.toLowerCase();
  const indopanetKeywords = [
    'indopanet', 'epanet', 'pipa', 'pipe', 'junction', 'reservoir', 'tank', 'tangki',
    'pompa', 'pump', 'katup', 'valve', 'prv', 'psv', 'fcv', 'tcv', 'pbv', 'gpv',
    'head', 'headloss', 'tekanan', 'pressure', 'debit', 'flow', 'velocity', 'kecepatan',
    'elevasi', 'elevation', 'dem', 'srtm', 'demnas', 'copernicus', 'utm', 'epsg', 'wgs84',
    'gis', 'geojson', 'shapefile', 'shp', 'dxf', 'inp', 'rpt', 'xlsx', 'csv', 'idpnet',
    'hazen', 'darcy', 'manning', 'dda', 'pda', 'emitter', 'emitor', 'klorin', 'chlorine',
    'water age', 'umur air', 'trace', 'kualitas air', 'water quality', 'fire flow',
    'criticality', 'hgl', 'kalibrasi', 'calibration', 'demand', 'kebutuhan', 'pattern',
    'pola', 'curve', 'kurva', 'control', 'rule', 'scada', 'sensor', 'pdam', 'perumda',
    'spam', 'hidrolika', 'hydraulic', 'jaringan', 'network', 'simulasi', 'simulate',
    'review', 'tinjauan', 'pelanggan', 'customer', 'sr', 'zona', 'dma', 'basemap',
    'simbologi', 'symbology', 'vertices', 'vertex', 'script', 'skrip', 'skenario',
    'scenario', 'help.indopanet', 'bantuan', 'pwa', 'instal', 'tabel', 'table',
    'bandung', 'jakarta', 'surabaya', 'medan', 'makassar', 'semarang', 'yogyakarta',
    'aceh', 'bali', 'lombok', 'papua', 'kalimantan', 'sulawesi', 'sumatera', 'jawa',
    'fitur', 'feature', 'menu', 'tombol', 'input', 'error', 'warning', 'gagal', 'negatif',
  ];

  if (indopanetKeywords.some((kw) => q.includes(kw))) {
    return false;
  }

  const offTopicKeywords = [
    'resep', 'masak', 'nasi goreng', 'rendang', 'kue', 'politik', 'pemilu', 'presiden',
    'partai', 'selebriti', 'artis', 'gosip', 'film', 'drakor', 'bola', 'skor pertandingan',
    'saham', 'kripto', 'bitcoin', 'crypto', 'forex', 'sahabat', 'puisi', 'cerpen',
    'zodiak', 'ramalan', 'recipe', 'cook', 'movie', 'celebrity', 'politics', 'election',
    'stock market', 'horoscope', 'chord gitar', 'lirik lagu',
  ];
  return offTopicKeywords.some((kw) => q.includes(kw));
}

const KNOWN_INDONESIA_CITIES = [
  'banda aceh', 'lhokseumawe', 'medan', 'padang', 'pekanbaru', 'palembang', 'bandar lampung',
  'jakarta pusat', 'jakarta selatan', 'jakarta utara', 'jakarta barat', 'jakarta timur', 'jakarta',
  'bogor', 'depok', 'tangerang selatan', 'tangerang', 'bekasi', 'bandung', 'cirebon', 'tasikmalaya',
  'semarang', 'surakarta', 'solo', 'yogyakarta', 'jogja', 'sleman', 'bantul', 'surabaya', 'malang',
  'sidoarjo', 'gresik', 'kediri', 'denpasar', 'bali', 'mataram', 'lombok', 'kupang',
  'pontianak', 'palangkaraya', 'banjarmasin', 'balikpapan', 'samarinda',
  'makassar', 'manado', 'palu', 'kendari', 'gorontalo', 'ambon', 'ternate', 'jayapura', 'sorong',
];

function extractIndonesianLocation(rawText: string): string | null {
  const lower = rawText.toLowerCase();
  for (const city of KNOWN_INDONESIA_CITIES) {
    const escaped = city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
      return city
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
  }

  const m = rawText.match(
    /\b(?:di|in|at|wilayah|kota|kabupaten|kecamatan|desa|ke)\s+([a-zA-Z][a-zA-Z\s.-]{2,32}?)(?=\s*(?:\(|,|lalu|dan|and|then|dengan|with|\d|$))/i
  );
  if (m && m[1]) {
    const candidate = m[1].trim();
    const stopWords = ['indopanet', 'jaringan', 'network', 'peta', 'map', 'proyek', 'project', 'sini', 'here'];
    if (!stopWords.includes(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return null;
}

function allocateUniqueIds(prefix: string, count: number, existingMap: Record<string, unknown> | undefined): string[] {
  const used = new Set(Object.keys(existingMap ?? {}));
  const ids: string[] = [];
  let n = 1;
  while (ids.length < count) {
    const candidate = `${prefix}-${n}`;
    n += 1;
    if (!used.has(candidate)) {
      used.add(candidate);
      ids.push(candidate);
    }
  }
  return ids;
}

function formatSimulationSummaryText(
  sim: Record<string, unknown>,
  projectName: string,
  counts: { nodes?: number; links?: number },
  isEn: boolean
): string {
  const negNodes = Array.isArray(sim.negativePressureNodes) ? (sim.negativePressureNodes as string[]) : [];
  const warningsCount = Number(sim.warningsCount ?? 0);
  const minP = typeof sim.minPressure === 'number' ? `${sim.minPressure.toFixed(2)} m` : String(sim.minPressure ?? '-');
  const maxP = typeof sim.maxPressure === 'number' ? `${sim.maxPressure.toFixed(2)} m` : String(sim.maxPressure ?? '-');
  const maxV = typeof sim.maxVelocity === 'number' ? `${sim.maxVelocity.toFixed(2)} m/s` : String(sim.maxVelocity ?? '-');

  const lines = isEn
    ? [
        `EPANET 2.2 WASM diagnostic summary for **${projectName}** (${counts.nodes ?? 0} nodes, ${counts.links ?? 0} links):`,
        `- **Convergence:** ${sim.convergedAllSteps ? 'Converged cleanly' : 'Unbalanced / Check warnings'}`,
        `- **Min Pressure:** ${minP} at \`${String(sim.minPressureNodeId ?? '-')}\``,
        `- **Max Pressure:** ${maxP} at \`${String(sim.maxPressureNodeId ?? '-')}\``,
        `- **Max Velocity:** ${maxV} on \`${String(sim.maxVelocityLinkId ?? '-')}\``,
        `- **Negative Pressure Nodes:** ${negNodes.length > 0 ? negNodes.join(', ') : 'None'}`,
        `- **Warnings:** ${warningsCount}`,
      ]
    : [
        `Ringkasan hasil simulasi EPANET 2.2 WASM **${projectName}** (${counts.nodes ?? 0} node, ${counts.links ?? 0} link):`,
        `- **Konvergensi:** ${sim.convergedAllSteps ? 'Konvergen normal' : 'Tidak seimbang / Periksa warning'}`,
        `- **Tekanan Minimum:** ${minP} pada \`${String(sim.minPressureNodeId ?? '-')}\``,
        `- **Tekanan Maksimum:** ${maxP} pada \`${String(sim.maxPressureNodeId ?? '-')}\``,
        `- **Kecepatan Maksimum:** ${maxV} pada \`${String(sim.maxVelocityLinkId ?? '-')}\``,
        `- **Node Tekanan Negatif:** ${negNodes.length > 0 ? negNodes.join(', ') : 'Tidak ada'}`,
        `- **Peringatan (.rpt):** ${warningsCount}`,
      ];

  if (negNodes.length > 0) {
    lines.push(
      isEn
        ? '\n**Logical Cause & Fix:** Negative pressure occurs when source head or pipe diameter cannot overcome elevation + headloss.\n1. Check node **Elevation** via **Fetch DEM** in the Asset Inspector.\n2. Raise Reservoir **Total Head** or inspect the **Pump Curve**.\n3. Increase bottleneck **Pipe Diameter** in the Asset Inspector or Data Tables.'
        : '\n**Penyebab Logis & Perbaikan:** Tekanan negatif terjadi saat energi head sumber (Reservoir/Pompa) atau diameter pipa belum cukup mengatasi beda elevasi + headloss.\n1. Periksa **Elevasi** node dengan **Ambil DEM** di Panel Aset.\n2. Naikkan **Total Head** Reservoir atau kapasitas kurva Pompa.\n3. Perbesar **Diameter** pipa utama melalui Inspector Aset atau Tabel Data.'
    );
  }

  return lines.join('\n');
}

function formatLocalToolResultsSummary(
  toolResults: RouterMessagePart[],
  isEn: boolean,
  snap: Record<string, unknown> | null
): string {
  const bullets: string[] = [];
  let simResultBlock: string | null = null;

  for (const part of toolResults) {
    const fn = part.functionResponse!;
    const res = (fn.response?.result ?? fn.response ?? {}) as Record<string, unknown>;

    switch (fn.name) {
      case 'fly_to_indonesia_city': {
        const city = String(res.city ?? 'Indonesia');
        const prov = String(res.province ?? '');
        bullets.push(
          isEn
            ? `- **Map Viewport:** Centered on **${city}**${prov ? ` (${prov})` : ''}.`
            : `- **Lokasi Peta:** Diarahkan ke **${city}**${prov ? ` (${prov})` : ''}.`
        );
        break;
      }
      case 'create_reservoirs': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        if (ids.length > 0) {
          bullets.push(
            isEn
              ? `- **Reservoir(s) Created:** \`${ids.join(', ')}\``
              : `- **Reservoir Dibuat:** \`${ids.join(', ')}\``
          );
        }
        break;
      }
      case 'create_junctions': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        if (ids.length > 0) {
          bullets.push(
            isEn
              ? `- **Junction(s) Created:** \`${ids.join(', ')}\``
              : `- **Junction Dibuat:** \`${ids.join(', ')}\``
          );
        }
        break;
      }
      case 'create_tanks': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        if (ids.length > 0) {
          bullets.push(
            isEn
              ? `- **Tank(s) Created:** \`${ids.join(', ')}\``
              : `- **Tank Dibuat:** \`${ids.join(', ')}\``
          );
        }
        break;
      }
      case 'create_pipes': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        const errors = Array.isArray(res.errors) ? (res.errors as string[]) : [];
        const totalVerts = Number(res.totalVertices ?? 0);
        if (ids.length > 0) {
          const vertNote =
            totalVerts > 0
              ? isEn
                ? ` (${totalVerts} road bend vertices)`
                : ` (${totalVerts} vertex tikungan jalan)`
              : '';
          bullets.push(
            isEn
              ? `- **Pipe(s) Connected:** \`${ids.join(', ')}\`${vertNote}`
              : `- **Pipa Penghubung Dibuat:** \`${ids.join(', ')}\`${vertNote}`
          );
        }
        if (errors.length > 0) {
          bullets.push(`- ⚠️ ${errors.join('; ')}`);
        }
        break;
      }
      case 'create_pumps': {
        if (res.ok && res.id) {
          bullets.push(
            isEn
              ? `- **Pump Created:** \`${String(res.id)}\``
              : `- **Pompa Dibuat:** \`${String(res.id)}\``
          );
        }
        break;
      }
      case 'create_valves': {
        if (res.ok && res.id) {
          bullets.push(
            isEn
              ? `- **Valve Created:** \`${String(res.id)}\``
              : `- **Katup Dibuat:** \`${String(res.id)}\``
          );
        }
        break;
      }
      case 'run_simulation': {
        const summary = (res.summary ?? null) as Record<string, unknown> | null;
        const counts = (snap?.counts ?? {}) as { nodes?: number; links?: number };
        const proj = String(snap?.projectName ?? (isEn ? 'Active Network' : 'Jaringan Aktif'));
        if (summary) {
          simResultBlock = formatSimulationSummaryText(summary, proj, counts, isEn);
        } else if (res.ok === false) {
          bullets.push(
            isEn
              ? `- **Simulation:** Failed (${String(res.error ?? 'Check network connectivity and source head')}).`
              : `- **Simulasi:** Gagal (${String(res.error ?? 'Periksa konektivitas jaringan dan sumber air')}).`
          );
        }
        break;
      }
      case 'run_network_review': {
        const orphans = Number(res.orphans ?? 0);
        const prox = Number(res.proximity ?? 0);
        const cross = Number(res.crossingPipes ?? 0);
        const disc = Number(res.disconnectedSubnets ?? 0);
        const attr = Number(res.attributeIssues ?? 0);
        const total = orphans + prox + cross + disc + attr;
        bullets.push(
          isEn
            ? `- **Network Review:** ${total === 0 ? 'No topology or attribute issues found.' : `${total} issue(s) found (Orphans: ${orphans}, Proximity: ${prox}, Crossing: ${cross}, Disconnected: ${disc}, Attributes: ${attr}).`}`
            : `- **Tinjauan Jaringan:** ${total === 0 ? 'Tidak ada masalah topologi atau atribut.' : `Ditemukan ${total} temuan (Orphan: ${orphans}, Kedekatan: ${prox}, Persilangan: ${cross}, Terputus: ${disc}, Atribut: ${attr}).`}`
        );
        break;
      }
      case 'allocate_customers': {
        bullets.push(
          isEn
            ? `- **Customer Allocation (SR):** ${Number(res.allocatedCount ?? 0)} allocated, ${Number(res.unallocatedCount ?? 0)} unallocated.`
            : `- **Alokasi Pelanggan (SR):** ${Number(res.allocatedCount ?? 0)} teralokasi, ${Number(res.unallocatedCount ?? 0)} belum teralokasi.`
        );
        break;
      }
      case 'run_engineering_analysis': {
        bullets.push(
          isEn
            ? `- **Engineering Analysis:** Completed (${Number(res.count ?? 0)} item(s) evaluated).`
            : `- **Analisis Teknik:** Selesai mengevaluasi ${Number(res.count ?? 0)} item.`
        );
        break;
      }
      case 'configure_map_view': {
        bullets.push(
          isEn
            ? `- **Map View:** Updated camera fit and pressure/flow symbology.`
            : `- **Tampilan Peta:** Kamera dan simbologi tekanan/aliran diperbarui.`
        );
        break;
      }
      case 'export_model_file': {
        bullets.push(
          isEn
            ? `- **File Export:** Exported \`.${String(res.format ?? 'inp')}\` locally.`
            : `- **Ekspor Berkas:** Berkas \`.${String(res.format ?? 'inp')}\` berhasil diekspor lokal.`
        );
        break;
      }
      default: {
        if (res.ok === false && res.error) {
          bullets.push(`- **${fn.name}:** ${String(res.error)}`);
        } else {
          bullets.push(
            isEn ? `- **${fn.name}:** Completed.` : `- **${fn.name}:** Selesai dijalankan.`
          );
        }
        break;
      }
    }
  }

  const header = isEn ? 'Completed Indopanet actions:' : 'Aksi Indopanet selesai dijalankan:';
  const parts: string[] = [];
  if (bullets.length > 0) {
    parts.push(`${header}\n${bullets.join('\n')}`);
  }
  if (simResultBlock) {
    parts.push(simResultBlock);
  }
  return parts.join('\n\n') || header;
}

async function buildLocalNetworkPlan(
  rawText: string,
  snap: Record<string, unknown> | null
): Promise<RouterToolCall[]> {
  const q = rawText.toLowerCase();
  const calls: RouterToolCall[] = [];
  const city = extractIndonesianLocation(rawText);

  const vp = (snap?.viewportCenter ?? {}) as { lat?: number; lng?: number };
  let targetCenter = {
    lat: Number.isFinite(Number(vp.lat)) ? Number(vp.lat) : -6.8852,
    lng: Number.isFinite(Number(vp.lng)) ? Number(vp.lng) : 107.6152,
  };

  if (city) {
    calls.push({
      id: 'local_fly_1',
      name: 'fly_to_indonesia_city',
      args: { query: city, zoom: 15 },
    });
    const cityEntry = await resolveIndonesianCityTarget(city);
    targetCenter = { lat: cityEntry.lat, lng: cityEntry.lng };
  }

  const existingNodesList = Array.isArray(snap?.nodes)
    ? (snap!.nodes as Array<{ id: string }>)
    : [];
  const existingLinksList = Array.isArray(snap?.links)
    ? (snap!.links as Array<{ id: string }>)
    : [];
  const existingNodeMap = Object.fromEntries(existingNodesList.map((n) => [n.id, true]));
  const existingLinkMap = Object.fromEntries(existingLinksList.map((l) => [l.id, true]));

  const resMatch = q.match(/(\d+)\s*(?:buah\s*)?reservoir/i);
  const juncMatch = q.match(/(\d+)\s*(?:buah\s*)?junction/i);
  const tankMatch = q.match(/(\d+)\s*(?:buah\s*)?(?:tank|tangki)/i);
  const pumpMatch = q.match(/(\d+)\s*(?:buah\s*)?(?:pump|pompa|booster)/i);
  const valveMatch = q.match(/(\d+)\s*(?:buah\s*)?(?:valve|katup|prv|psv|fcv)/i);

  const mentionsNetworkBuild = /\b(jaringan|network|gravitasi|gravity|sistem|loop|cabang)\b/i.test(q);
  const resCount = resMatch
    ? Math.min(4, Math.max(0, Number(resMatch[1])))
    : mentionsNetworkBuild || /\breservoir\b/i.test(q)
      ? 1
      : 0;
  const juncCount = juncMatch
    ? Math.min(12, Math.max(0, Number(juncMatch[1])))
    : mentionsNetworkBuild
      ? 3
      : /\bjunction\b/i.test(q)
        ? 1
        : 0;
  const tankCount = tankMatch
    ? Math.min(4, Math.max(0, Number(tankMatch[1])))
    : /\b(tank|tangki)\b/i.test(q)
      ? 1
      : 0;
  const hasPump =
    (pumpMatch && Number(pumpMatch[1]) > 0) ||
    (/\b(pompa|pump|booster)\b/i.test(q) && !/\b(gravitasi|gravity)\b/i.test(q));
  const hasValve =
    (valveMatch && Number(valveMatch[1]) > 0) || /\b(valve|katup|prv|psv|fcv)\b/i.test(q);
  const isLoop = /\b(loop|ring|melingkar|tertutup)\b/i.test(q);
  const wantSim = /\b(simulasi(?:kan)?|simulate|simulation|hitung|run)\b/i.test(q);

  const roadLayout = await buildRoadAlignedTopology({
    center: targetCenter,
    cityQuery: city,
    resCount,
    juncCount,
    tankCount,
    isLoop,
  });

  const resIds = allocateUniqueIds('R', roadLayout.reservoirs.length, existingNodeMap);
  const juncIds = allocateUniqueIds('J', roadLayout.junctions.length, existingNodeMap);
  const tankIds = allocateUniqueIds('T', roadLayout.tanks.length, existingNodeMap);

  if (resIds.length > 0) {
    calls.push({
      id: 'local_res_1',
      name: 'create_reservoirs',
      args: {
        items: resIds.map((id, idx) => {
          const pt = roadLayout.reservoirs[idx];
          return {
            id,
            lat: pt.lat,
            lng: pt.lng,
            headOffsetMeters: hasPump ? 8 : 45,
            tag: pt.streetName ? `Sumber · ${pt.streetName}` : 'Sumber Utama',
          };
        }),
      },
    });
  }

  if (juncIds.length > 0) {
    calls.push({
      id: 'local_junc_1',
      name: 'create_junctions',
      args: {
        items: juncIds.map((id, idx) => {
          const pt = roadLayout.junctions[idx];
          return {
            id,
            lat: pt.lat,
            lng: pt.lng,
            baseDemand: Number((1.8 + idx * 0.4).toFixed(1)),
            tag: pt.streetName ? `Simpang · ${pt.streetName}` : 'Distribusi Jalan',
          };
        }),
      },
    });
  }

  if (tankIds.length > 0) {
    calls.push({
      id: 'local_tank_1',
      name: 'create_tanks',
      args: {
        items: tankIds.map((id, idx) => {
          const pt = roadLayout.tanks[idx];
          return {
            id,
            lat: pt.lat,
            lng: pt.lng,
            initLevel: 4,
            minLevel: 0.5,
            maxLevel: 8,
            diameter: 12,
            tag: pt.streetName ? `Tangki · ${pt.streetName}` : 'Reservoir Distribusi',
          };
        }),
      },
    });
  }

  const resolveRoleId = (role: 'R' | 'J' | 'T', idx: number): string | null => {
    if (role === 'R') return resIds[idx] ?? null;
    if (role === 'J') return juncIds[idx] ?? null;
    return tankIds[idx] ?? null;
  };

  const pipeItems: Array<Record<string, unknown>> = [];
  let pumpAllocated = false;
  let valveAllocated = false;

  for (let i = 0; i < roadLayout.pipes.length; i += 1) {
    const seg = roadLayout.pipes[i];
    const fromNode = resolveRoleId(seg.fromRole, seg.fromIndex);
    const toNode = resolveRoleId(seg.toRole, seg.toIndex);
    if (!fromNode || !toNode || fromNode === toNode) continue;

    if (hasPump && !pumpAllocated && seg.fromRole === 'R') {
      const pumpId = allocateUniqueIds('PUMP', 1, existingLinkMap)[0];
      existingLinkMap[pumpId] = true;
      calls.push({
        id: 'local_pump_1',
        name: 'create_pumps',
        args: {
          id: pumpId,
          fromNode,
          toNode,
          pumpType: '1-point',
          designFlow: 25,
          designHead: 40,
        },
      });
      pumpAllocated = true;
      continue;
    }

    if (hasValve && !valveAllocated && seg.fromRole === 'J' && seg.toRole === 'J') {
      const valveId = allocateUniqueIds('V', 1, existingLinkMap)[0];
      existingLinkMap[valveId] = true;
      calls.push({
        id: 'local_valve_1',
        name: 'create_valves',
        args: {
          id: valveId,
          fromNode,
          toNode,
          valveType: /\bpsv\b/i.test(q) ? 'PSV' : /\bfcv\b/i.test(q) ? 'FCV' : 'PRV',
          diameter: 150,
          setting: 25,
        },
      });
      valveAllocated = true;
      continue;
    }

    pipeItems.push({
      fromNode,
      toNode,
      diameter: seg.isTrunk ? 200 : 150,
      roughness: 140,
      material: 'PVC SNI',
      vertices: seg.vertices,
      alignToRoad: true,
      tag: seg.isTrunk ? 'Transmisi Jalan' : 'Distribusi Jalan',
    });
  }

  if (pipeItems.length > 0) {
    const pipeIds = allocateUniqueIds('P', pipeItems.length, existingLinkMap);
    calls.push({
      id: 'local_pipes_1',
      name: 'create_pipes',
      args: {
        items: pipeItems.map((item, idx) => ({
          ...item,
          id: pipeIds[idx],
        })),
      },
    });
  }

  if (wantSim && (resIds.length > 0 || tankIds.length > 0) && juncIds.length > 0) {
    calls.push({
      id: 'local_sim_1',
      name: 'run_simulation',
      args: { openReportModal: false },
    });
  }

  calls.push({
    id: 'local_view_fit',
    name: 'configure_map_view',
    args: {
      fitToNetwork: true,
      ...(wantSim
        ? { nodeColorBy: 'pressure', nodeLabelBy: 'pressure', showFlowArrows: true }
        : {}),
    },
  });

  return calls;
}

async function buildLocalFirstResponse(
  contents: RouterContentMessage[],
  lang: 'id' | 'en',
  workspaceContext: string,
  attemptedModels: string[]
): Promise<FreeAiChatResponse> {
  const isEn = lang === 'en';

  // Parse live workspace snapshot for factual awareness & non-colliding IDs
  let snap: Record<string, unknown> | null = null;
  try {
    snap = workspaceContext ? (JSON.parse(workspaceContext) as Record<string, unknown>) : null;
  } catch {
    snap = null;
  }

  // Turn 2+: summarize executed tool responses cleanly without raw JSON
  const lastMsg = contents[contents.length - 1];
  const toolResults = (lastMsg?.parts ?? []).filter((p) => p.functionResponse);
  if (toolResults.length > 0) {
    const summaryText = formatLocalToolResultsSummary(toolResults, isEn, snap);
    return {
      text: summaryText,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: summaryText }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
    };
  }

  const lastUserText =
    [...contents]
      .reverse()
      .find((m) => m.role === 'user')
      ?.parts.map((p) => p.text || '')
      .join(' ')
      .trim() || '';

  if (isStrictOffTopicQuery(lastUserText)) {
    const refusal = isEn ? INDOPANET_STRICT_REFUSAL_TEXT_EN : INDOPANET_STRICT_REFUSAL_TEXT;
    return {
      text: refusal,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: refusal }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
    };
  }

  const q = lastUserText.toLowerCase();
  const isQuestionAboutHowOrFeatures =
    /\b(jelaskan|apa itu|fitur|keunggulan|kelebihan|bagaimana cara|explain|what is|features|advantages|how to)\b/i.test(q);

  // 1. Network Construction Command (e.g. "Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan")
  const isNetworkBuildCommand =
    !isQuestionAboutHowOrFeatures &&
    /\b(buat(?:kan)?|bangun|bikin|rancang|tambah(?:kan)?|create|build|generate|make|add)\b/i.test(q) &&
    /\b(jaringan|network|gravitasi|gravity|sistem|reservoir|junction|tank|tangki|pompa|pump|pipa|pipe|loop)\b/i.test(q);

  if (isNetworkBuildCommand) {
    const plannedCalls = await buildLocalNetworkPlan(lastUserText, snap);
    if (plannedCalls.length > 0) {
      return {
        text: '',
        functionCalls: plannedCalls,
        assistantContent: {
          role: 'model',
          parts: plannedCalls.map((fc) => ({ functionCall: fc })),
        },
        model: 'indopanet-local-core',
        provider: 'local',
        temperature: null,
        attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
        agentStatus: 'success',
      };
    }
  }

  // 2. Direct Map / Review / Simulation / Analysis / Export Action Commands
  const plannedCalls: RouterToolCall[] = [];

  if (
    /\b(pindah ke|terbang ke|arahkan peta ke|cari lokasi|fly to|go to|zoom to)\b/i.test(q)
  ) {
    const loc = extractIndonesianLocation(lastUserText);
    if (loc) {
      plannedCalls.push({ id: 'local_fly_only', name: 'fly_to_indonesia_city', args: { query: loc, zoom: 14 } });
    }
  }

  if (/\b(tinjauan jaringan|network review|audit topologi)\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    plannedCalls.push({ id: 'local_rev_1', name: 'run_network_review', args: { openLeftPanel: true } });
  }

  if (/\b(label tekanan|pressure labels)\b/i.test(q)) {
    plannedCalls.push({
      id: 'local_view_1',
      name: 'configure_map_view',
      args: { nodeColorBy: 'pressure', nodeLabelBy: 'pressure' },
    });
  }

  if (/\b(alokasi(?:kan)? pelanggan|allocate customer)\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    plannedCalls.push({ id: 'local_alloc_1', name: 'allocate_customers', args: {} });
  }

  if (/\bfire\s*flow\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    plannedCalls.push({
      id: 'local_fire_1',
      name: 'run_engineering_analysis',
      args: { analysisType: 'fireflow', openBottomTab: true },
    });
  }

  if (/\b(valve criticality|kritikalitas katup|kritikalitas)\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    plannedCalls.push({
      id: 'local_crit_1',
      name: 'run_engineering_analysis',
      args: { analysisType: 'criticality', openBottomTab: true },
    });
  }

  if (/\b(ekspor|export)\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    const fmt = /\bgeojson\b/i.test(q)
      ? 'geojson'
      : /\bcsv\b/i.test(q)
        ? 'csv'
        : /\bxlsx\b/i.test(q)
          ? 'xlsx'
          : /\bjson\b/i.test(q)
            ? 'project'
            : 'inp';
    plannedCalls.push({ id: 'local_exp_1', name: 'export_model_file', args: { format: fmt } });
  }

  if (/\b(buka bantuan|open help|buka help\.indopanet)\b/i.test(q)) {
    plannedCalls.push({ id: 'local_help_1', name: 'configure_map_view', args: { openModal: 'help' } });
  }

  if (/\b(run simulation|jalankan simulasi|simulasikan)\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    const counts = (snap?.counts ?? {}) as { nodes?: number; links?: number };
    if ((counts.nodes ?? 0) === 0 || (counts.links ?? 0) === 0) {
      const emptyMsg = isEn
        ? 'The active network is still empty (0 nodes, 0 links). Load one of the 15 demo networks from the Project menu, or ask me to build a network first (e.g., `"Build a gravity network in Bandung (1 reservoir + 3 junctions) and run simulation"`).'
        : 'Jaringan aktif masih kosong (0 node, 0 link). Muat salah satu dari 15 demo di menu Proyek, atau perintahkan saya membuat jaringan terlebih dahulu (misal: `"Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan"`).';
      return {
        text: emptyMsg,
        functionCalls: [],
        assistantContent: { role: 'model', parts: [{ text: emptyMsg }] },
        model: 'indopanet-local-core',
        provider: 'local',
        temperature: null,
        attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
        agentStatus: 'success',
      };
    }
    plannedCalls.push({ id: 'local_sim_1', name: 'run_simulation', args: { openReportModal: false } });
  }

  if (plannedCalls.length > 0) {
    return {
      text: '',
      functionCalls: plannedCalls,
      assistantContent: {
        role: 'model',
        parts: plannedCalls.map((fc) => ({ functionCall: fc })),
      },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
    };
  }

  // 3. Network issue / pressure / velocity analysis query
  if (/\b(masalah|analisis|analy[sz]e|tekanan|pressure|kecepatan|velocity|diagnos|error|negatif|unbalanced)\b/i.test(q) && snap) {
    const counts = (snap.counts || {}) as Record<string, number>;
    const sim = snap.simulationSummary as Record<string, unknown> | null;
    const utm = String(snap.preferredUtmZone ?? 'auto');
    const crs = String(snap.displayCrs ?? 'WGS84');

    if ((counts.nodes ?? 0) === 0) {
      const msg = isEn
        ? 'The active workspace is currently empty (0 nodes, 0 links). Load a demo from **New / Demo** or tell me `"Build a gravity network in Bandung (1 reservoir + 3 junctions) and run simulation"` so I can analyze live pressures and velocities.'
        : 'Kanvas jaringan saat ini masih kosong (0 node, 0 link). Muat salah satu demo atau perintahkan `"Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan"` agar saya dapat menganalisis tekanan dan kecepatan aktualnya.';
      return {
        text: msg,
        functionCalls: [],
        assistantContent: { role: 'model', parts: [{ text: msg }] },
        model: 'indopanet-local-core',
        provider: 'local',
        temperature: null,
        attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
        agentStatus: 'success',
      };
    }

    if (!sim) {
      // Automatically run Network Review + EPANET 2.2 WASM simulation so Turn 2 delivers real metrics
      const autoDiagCalls: RouterToolCall[] = [
        { id: 'local_diag_rev', name: 'run_network_review', args: { openLeftPanel: false } },
        ...(counts.links > 0
          ? [{ id: 'local_diag_sim', name: 'run_simulation', args: { openReportModal: false } }]
          : []),
      ];
      return {
        text: '',
        functionCalls: autoDiagCalls,
        assistantContent: {
          role: 'model',
          parts: autoDiagCalls.map((fc) => ({ functionCall: fc })),
        },
        model: 'indopanet-local-core',
        provider: 'local',
        temperature: null,
        attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
        agentStatus: 'success',
      };
    }

    const msg = `${formatSimulationSummaryText(
      sim,
      String(snap.projectName ?? (isEn ? 'Project' : 'Proyek')),
      counts,
      isEn
    )}\n- **CRS / UTM:** ${crs} (\`${utm}\`)`;
    return {
      text: msg,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: msg }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
    };
  }

  // 4. Match against help.indopanet modules when user asks about features/guides
  if (isQuestionAboutHowOrFeatures) {
    const tokens = q.split(/\s+/).filter((w) => w.length >= 3);
    const scored = HELP_INDOPANET_MODULES.map((mod) => {
      const hay = `${mod.title} ${mod.menuPath} ${mod.shortHook} ${mod.tocSubItems.join(' ')}`.toLowerCase();
      const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
      return { mod, score };
    })
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const moduleBullets =
      scored.length > 0
        ? `\n\n${scored.map(({ mod }) => `- **${mod.title}** (\`${mod.menuPath}\`): ${mod.shortHook}`).join('\n')}`
        : '';

    const overview = isEn
      ? `**Indopanet** is a free, open-source (MIT © ZeecDev), 100% local-first browser hydraulic & water quality modeling platform powered by **EPANET 2.2 WASM** (\`epanet-js\`).\n\n- **Drawing & Topology:** 10 map tools (\`1–8\`, \`M\`, \`B\`), pipe snap/split, bend \`Vertices\`, Inline Editing tables, and BPS Indonesian village/city search.\n- **Indonesian GIS & DEM:** 17 UTM zones (\`46N–54S\`), \`WGS84 / UTM\` toggle, SRTM/DEMNAS/Copernicus/local raster DEM, and Pipe Elevation Profile.\n- **Engineering Analysis:** Demand Scenarios (\`Base\`, \`All\`, custom multipliers), Customer Points (SR), Fire Flow, Valve Criticality, HGL Path, Calibration, JS Scripting Sandbox, and full \`.rpt\` / \`.inp\` / \`.geojson\` / \`.xlsx\` local export.${moduleBullets}`
      : `**Indopanet** adalah platform pemodelan hidrolika & kualitas air minum berbasis browser (*local-first*, 100% gratis Lisensi MIT © ZeecDev) bertenaga solver resmi **EPANET 2.2 WASM** (\`epanet-js\`).\n\n- **Gambar & Topologi:** 10 alat peta (\`1–8\`, \`M\`, \`B\`), snap/bagi pipa, editor tikungan \`Vertices\`, Inline Editing tabel aset, dan pencarian wilayah BPS Indonesia.\n- **GIS & DEM Indonesia:** 17 Zona UTM (\`46N–54S\`), toggle \`WGS84 / UTM\`, elevasi SRTM/DEMNAS/Copernicus/DEM lokal, dan Profil Ketinggian Pipa.\n- **Analisis & Skenario:** Demand Scenarios (\`Base\`, \`All\`, pengali kustom), Customer Point (SR), Fire Flow, Valve Criticality, Profil HGL, Kalibrasi, JS Scripting Sandbox, serta ekspor lokal \`.rpt\`, \`.inp\`, \`.geojson\`, dan \`.xlsx\`.${moduleBullets}`;

    return {
      text: overview,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: overview }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
    };
  }

  // 5. Fallback search in help.indopanet docs
  const tokens = q.split(/\s+/).filter((w) => w.length >= 3);
  const scored = HELP_INDOPANET_MODULES.map((mod) => {
    const hay = `${mod.title} ${mod.menuPath} ${mod.shortHook} ${mod.tocSubItems.join(' ')}`.toLowerCase();
    const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
    return { mod, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  if (scored.length > 0) {
    const bullets = scored.map(
      ({ mod }) => `- **${mod.title}** (\`${mod.menuPath}\`): ${mod.shortHook}`
    );
    const reply = isEn
      ? `Here are the relevant Indopanet capabilities & \`help.indopanet\` references:\n${bullets.join('\n')}`
      : `Berikut fitur & rujukan \`help.indopanet\` yang sesuai:\n${bullets.join('\n')}`;

    return {
      text: reply,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: reply }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
    };
  }

  const fallbackGuide = isEn
    ? `I am the official **Indopanet AI Agent**. Give me a network command or ask a hydraulic/GIS question — for example:\n- \`"Build a gravity network in Bandung (1 reservoir + 3 junctions) and run simulation"\`\n- \`"Analyze current network pressure & velocity issues"\`\n- \`"Run Network Review and show pressure labels on map"\``
    : `Saya **AI Agent Resmi Indopanet**. Berikan perintah jaringan atau pertanyaan teknis hidrolika/GIS — contoh:\n- \`"Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan"\`\n- \`"Analisis masalah tekanan & kecepatan di jaringan saya saat ini"\`\n- \`"Jalankan Tinjauan Jaringan dan tampilkan label tekanan di peta"\``;

  return {
    text: fallbackGuide,
    functionCalls: [],
    assistantContent: { role: 'model', parts: [{ text: fallbackGuide }] },
    model: 'indopanet-local-core',
    provider: 'local',
    temperature: null,
    attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
    agentStatus: 'success',
  };
}

export async function routeFreeAiChat(req: FreeAiChatRequest): Promise<FreeAiChatResponse> {
  const fetchFn = req.fetchImpl ?? fetch;
  const candidates = listFreeAiCandidates(req.slotConfig);
  const attemptedModels: string[] = [];

  // If no client-side API key is configured, check if a test mock fetchImpl was passed;
  // otherwise serve via 100% local-first Indopanet Core Engine.
  if (candidates.length === 0 && !req.fetchImpl) {
    return await buildLocalFirstResponse(req.contents, req.lang, req.workspaceContext, attemptedModels);
  }

  const effectiveCandidates: FreeAiCandidate[] =
    candidates.length > 0
      ? candidates
      : [
          {
            provider: 'custom',
            endpoint: 'https://openrouter.ai/api/v1/chat/completions',
            model: 'google/gemma-3-27b-it:free',
            apiKey: '',
          },
        ];

  const enableTools = req.enableTools !== false;
  const systemPrompt = buildIndopanetCorePrompt({
    lang: req.lang,
    workspaceContext: req.workspaceContext,
    supportsToolCalling: enableTools,
  });
  const openAiMessages = convertContentsToOpenAiMessages(req.contents, systemPrompt);

  let lastError: unknown = null;

  for (const candidate of effectiveCandidates) {
    const attemptTag = `${candidate.provider}:${candidate.model}`;
    attemptedModels.push(attemptTag);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(candidate.headers ?? {}),
    };
    if (candidate.apiKey) {
      headers.Authorization = `Bearer ${candidate.apiKey}`;
    }

    const sendCandidate = async (withTools: boolean) => {
      const bodyPayload: Record<string, unknown> = {
        model: candidate.model,
        temperature: FREE_AI_TEMPERATURE,
        messages: openAiMessages,
      };
      if (withTools) {
        bodyPayload.tools = INDOPANET_ROUTER_TOOLS;
        bodyPayload.tool_choice = 'auto';
      }

      const resp = await fetchFn(candidate.endpoint, {
        method: 'POST',
        headers,
        signal: req.signal,
        body: JSON.stringify(bodyPayload),
      });

      const payload = await parseJsonDefensively<OpenAiCompatPayload>(
        resp,
        attemptTag,
        [...attemptedModels],
        req.lang
      );

      if (!resp.ok) {
        const errMsg =
          typeof payload.error === 'string'
            ? payload.error
            : payload.error?.message || resp.statusText || 'Upstream API error';
        throw new FreeAiRouterError(`${resp.status} ${errMsg}`, {
          status: resp.status,
          code: `HTTP_${resp.status}`,
          switchable: shouldAutoSwitchHttpStatus(resp.status) || resp.status === 400,
          attemptedModels: [...attemptedModels],
        });
      }

      return payload;
    };

    try {
      let payload: OpenAiCompatPayload;
      try {
        payload = await sendCandidate(enableTools);
      } catch (innerErr) {
        // Retry same candidate without tools if upstream free model rejects tool schemas with 400
        if (
          enableTools &&
          innerErr instanceof FreeAiRouterError &&
          innerErr.status === 400
        ) {
          payload = await sendCandidate(false);
        } else {
          throw innerErr;
        }
      }

      // Support both standard OpenAI-compatible choices[] and direct AgentTurnResponse adapters
      if (Array.isArray(payload.choices)) {
        const msg = payload.choices[0]?.message;
        const text = (msg?.content || '').trim();
        const rawCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : [];
        const functionCalls: RouterToolCall[] = rawCalls.map((tc, idx) => {
          let parsedArgs: Record<string, unknown> = {};
          try {
            parsedArgs = tc.function?.arguments
              ? (JSON.parse(tc.function.arguments) as Record<string, unknown>)
              : {};
          } catch {
            parsedArgs = {};
          }
          return {
            id: tc.id || `tc_${idx}`,
            name: tc.function?.name || '',
            args: parsedArgs,
          };
        });

        const assistantParts: RouterMessagePart[] = [];
        if (text) assistantParts.push({ text });
        for (const fc of functionCalls) {
          if (fc.name) {
            assistantParts.push({ functionCall: fc });
          }
        }

        return {
          text,
          functionCalls,
          assistantContent:
            assistantParts.length > 0 ? { role: 'model', parts: assistantParts } : null,
          model: candidate.model,
          provider: candidate.provider,
          temperature: FREE_AI_TEMPERATURE,
          attemptedModels,
          agentStatus: 'success',
        };
      }

      // Normalized adapter response shape (e.g., mocked JSON responses)
      const text = (payload.text || '').trim();
      const functionCalls = Array.isArray(payload.functionCalls) ? payload.functionCalls : [];
      return {
        text,
        functionCalls,
        assistantContent:
          payload.assistantContent ??
          (text ? { role: 'model', parts: [{ text }] } : null),
        model: payload.model || candidate.model,
        provider: payload.provider || candidate.provider,
        temperature:
          typeof payload.temperature === 'number' ? payload.temperature : FREE_AI_TEMPERATURE,
        attemptedModels,
        agentStatus: 'success',
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      lastError = err;
      const isLast = candidate === effectiveCandidates[effectiveCandidates.length - 1];
      const canSwitch =
        err instanceof FreeAiRouterError ? err.switchable : true;
      if (isLast || !canSwitch) {
        if (err instanceof FreeAiRouterError) {
          throw err;
        }
        throw new FreeAiRouterError(
          err instanceof Error ? err.message : String(err),
          {
            code: 'NETWORK_OR_PROVIDER_ERROR',
            switchable: false,
            attemptedModels,
          }
        );
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new FreeAiRouterError(getTranslations(req.lang).aiAgent.errorAllFailed, {
        code: 'ALL_PROVIDERS_FAILED',
        switchable: false,
        attemptedModels,
      });
}
