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
export type AgentMood = 'idle' | 'loading' | 'success' | 'error' | 'sad' | 'thinking';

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
  mascotMood?: AgentMood;
  isAlternativeRetry?: boolean;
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
    models: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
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
          vertices: {
            type: 'array',
            items: {
              type: 'object',
              properties: { lat: { type: 'number' }, lng: { type: 'number' } },
              required: ['lat', 'lng'],
            },
          },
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
          vertices: {
            type: 'array',
            items: {
              type: 'object',
              properties: { lat: { type: 'number' }, lng: { type: 'number' } },
              required: ['lat', 'lng'],
            },
          },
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
      name: 'create_customer_points',
      description:
        'Create customer service points (SR / pelanggan) near distribution pipes and auto-allocate them to eligible pipes and junctions.',
      parameters: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                lat: { type: 'number' },
                lng: { type: 'number' },
                baseDemand: { type: 'number' },
                zone: { type: 'string' },
              },
              required: ['lat', 'lng'],
            },
          },
          autoAllocate: { type: 'boolean' },
          maxDiameterMm: { type: 'number' },
          maxDistanceM: { type: 'number' },
        },
        required: ['items'],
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
  {
    type: 'function' as const,
    function: {
      name: 'run_crisis_simulation',
      description:
        'Run an isolated EPANET 2.2 WASM crisis scenario (main_break, pump_outage, or fire_flow) in the sandbox without mutating the active network, returning quantitative impact metrics and topology-grounded mitigation steps.',
      parameters: {
        type: 'object',
        properties: {
          prompt: {
            type: 'string',
            description: 'Natural-language emergency scenario description.',
          },
          kind: {
            type: 'string',
            description: 'Optional override: "main_break", "pump_outage", or "fire_flow".',
          },
          targetLinkId: { type: 'string' },
          targetNodeId: { type: 'string' },
          fireFlowLps: { type: 'number' },
          peakMultiplier: { type: 'number' },
          openBottomTab: { type: 'boolean' },
        },
        required: ['prompt'],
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
  const minPNum = typeof sim.minPressure === 'number' ? sim.minPressure : NaN;
  const maxPNum = typeof sim.maxPressure === 'number' ? sim.maxPressure : NaN;
  const maxVNum = typeof sim.maxVelocity === 'number' ? sim.maxVelocity : NaN;
  const minP = Number.isFinite(minPNum) ? `${minPNum.toFixed(2)} m` : String(sim.minPressure ?? '-');
  const maxP = Number.isFinite(maxPNum) ? `${maxPNum.toFixed(2)} m` : String(sim.maxPressure ?? '-');
  const maxV = Number.isFinite(maxVNum) ? `${maxVNum.toFixed(2)} m/s` : String(sim.maxVelocity ?? '-');

  const pressureHealthId =
    negNodes.length > 0
      ? 'Perlu perhatian karena masih ada node bertekanan negatif.'
      : Number.isFinite(minPNum) && minPNum < 10
        ? 'Tekanan di ujung jaringan agak rendah (< 10 m), cocok dinaikkan sedikit head sumber atau diameter pipa utama.'
        : Number.isFinite(maxPNum) && maxPNum > 65
          ? 'Tekanan di area rendah cukup tinggi (> 65 m), Anda bisa pertimbangkan pasang katup PRV.'
          : 'Rentang tekanan sudah nyaman untuk layanan distribusi harian.';
  const pressureHealthEn =
    negNodes.length > 0
      ? 'Needs attention because some nodes still show negative pressure.'
      : Number.isFinite(minPNum) && minPNum < 10
        ? 'Tail-end pressure is a bit low (< 10 m); consider raising source head or upsizing the trunk pipe.'
        : Number.isFinite(maxPNum) && maxPNum > 65
          ? 'Low-zone pressure is quite high (> 65 m); adding a PRV could protect service lines.'
          : 'Pressures sit in a comfortable range for everyday service.';

  const lines = isEn
    ? [
        `I ran the **EPANET 2.2 WASM** simulation for **${projectName}** (${counts.nodes ?? 0} nodes, ${counts.links ?? 0} links). ${sim.convergedAllSteps ? 'The model converged smoothly.' : 'There were convergence warnings to review.'} ${pressureHealthEn}`,
        `- **Min Pressure:** ${minP} at \`${String(sim.minPressureNodeId ?? '-')}\``,
        `- **Max Pressure:** ${maxP} at \`${String(sim.maxPressureNodeId ?? '-')}\``,
        `- **Max Velocity:** ${maxV} on \`${String(sim.maxVelocityLinkId ?? '-')}\``,
        `- **Negative Pressure Nodes:** ${negNodes.length > 0 ? negNodes.join(', ') : 'None'}`,
        `- **Warnings (.rpt):** ${warningsCount}`,
      ]
    : [
        `Simulasi **EPANET 2.2 WASM** pada **${projectName}** (${counts.nodes ?? 0} node, ${counts.links ?? 0} link) sudah selesai. ${sim.convergedAllSteps ? 'Perhitungan konvergen mulus.' : 'Ada catatan konvergensi yang perlu diperiksa.'} ${pressureHealthId}`,
        `- **Tekanan Minimum:** ${minP} di \`${String(sim.minPressureNodeId ?? '-')}\``,
        `- **Tekanan Maksimum:** ${maxP} di \`${String(sim.maxPressureNodeId ?? '-')}\``,
        `- **Kecepatan Maksimum:** ${maxV} di \`${String(sim.maxVelocityLinkId ?? '-')}\``,
        `- **Node Tekanan Negatif:** ${negNodes.length > 0 ? negNodes.join(', ') : 'Tidak ada'}`,
        `- **Peringatan (.rpt):** ${warningsCount}`,
      ];

  if (negNodes.length > 0) {
    lines.push(
      isEn
        ? '\n**Why this happens & quick fix:** Negative pressure means source energy cannot overcome elevation plus friction loss.\n1. Check node **Elevation** via **Fetch DEM** in the Asset Inspector.\n2. Raise Reservoir **Total Head** or adjust the **Pump Curve**.\n3. Increase bottleneck **Pipe Diameter** in the Asset Inspector or Data Table.'
        : '\n**Kenapa ini bisa terjadi & cara merapikannya:** Tekanan negatif muncul saat head sumber belum cukup menutup beda elevasi ditambah rugi gesek pipa.\n1. Cek **Elevasi** node lewat tombol **Ambil DEM** di Panel Aset.\n2. Naikkan **Total Head** Reservoir atau kapasitas kurva Pompa.\n3. Perbesar **Diameter** pipa utama lewat Inspector Aset atau Tabel Data.'
    );
  }

  return lines.join('\n');
}

function formatLocalToolResultsSummary(
  toolResults: RouterMessagePart[],
  isEn: boolean,
  snap: Record<string, unknown> | null
): string {
  const details: string[] = [];
  let cityLabel = '';
  let resCount = 0;
  let juncCount = 0;
  let tankCount = 0;
  let pipeCount = 0;
  let totalVerts = 0;
  let pumpCount = 0;
  let valveCount = 0;
  let srCount = 0;
  let srLinked = 0;
  let srUnlinked = 0;
  let reviewTotal: number | null = null;
  let reviewBreakdown = '';
  let simResultBlock: string | null = null;

  for (const part of toolResults) {
    const fn = part.functionResponse!;
    const res = (fn.response?.result ?? fn.response ?? {}) as Record<string, unknown>;

    switch (fn.name) {
      case 'fly_to_indonesia_city': {
        const city = String(res.city ?? 'Indonesia');
        const prov = String(res.province ?? '');
        cityLabel = prov ? `${city} (${prov})` : city;
        break;
      }
      case 'create_reservoirs': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        resCount += ids.length;
        if (ids.length > 0) {
          details.push(
            isEn
              ? `- **Source (Reservoir):** \`${ids.join(', ')}\` positioned higher than the service area to drive flow cleanly.`
              : `- **Sumber (Reservoir):** \`${ids.join(', ')}\` ditempatkan di sisi hulu agar energi dorong mencukupi seluruh pelanggan.`
          );
        }
        break;
      }
      case 'create_junctions': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        juncCount += ids.length;
        if (ids.length > 0) {
          details.push(
            isEn
              ? `- **Distribution Nodes (Junction):** \`${ids.join(', ')}\` spaced apart neatly with zero overlapping icons.`
              : `- **Simpul Distribusi (Junction):** \`${ids.join(', ')}\` diberi jarak rapi antar-titik supaya tidak saling bertumpuk.`
          );
        }
        break;
      }
      case 'create_tanks': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        tankCount += ids.length;
        if (ids.length > 0) {
          details.push(
            isEn
              ? `- **Balancing Tank:** \`${ids.join(', ')}\` linked directly into the distribution ring.`
              : `- **Tangki Penyeimbang (Tank):** \`${ids.join(', ')}\` sudah terhubung langsung ke jalur distribusi.`
          );
        }
        break;
      }
      case 'create_pipes': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        const errors = Array.isArray(res.errors) ? (res.errors as string[]) : [];
        const verts = Number(res.totalVertices ?? 0);
        pipeCount += ids.length;
        totalVerts += verts;
        if (ids.length > 0) {
          details.push(
            isEn
              ? `- **Connected Pipes:** \`${ids.join(', ')}\`${verts > 0 ? ` following road corridors (${verts} bend vertices)` : ''} with crossing & overlap checks.`
              : `- **Pipa Penghubung:** \`${ids.join(', ')}\`${verts > 0 ? ` mengikuti koridor jalan (${verts} vertex belokan)` : ''} dan dijaga bebas silang maupun tumpukan ganda.`
          );
        }
        if (errors.length > 0) {
          details.push(`- Catatan pipa: ${errors.join('; ')}`);
        }
        break;
      }
      case 'create_pumps': {
        if (res.ok && res.id) {
          pumpCount += 1;
          details.push(
            isEn
              ? `- **Pump:** \`${String(res.id)}\` sized to the network demand and head lift.`
              : `- **Pompa:** \`${String(res.id)}\` disesuaikan debit & head-nya dengan kebutuhan jaringan.`
          );
        }
        break;
      }
      case 'create_valves': {
        if (res.ok && res.id) {
          valveCount += 1;
          details.push(
            isEn
              ? `- **Valve:** \`${String(res.id)}\` placed inline to stabilize pressure or flow.`
              : `- **Katup (Valve):** \`${String(res.id)}\` dipasang segaris pada jalur untuk menjaga tekanan atau aliran.`
          );
        }
        break;
      }
      case 'create_customer_points': {
        const ids = Array.isArray(res.createdIds) ? (res.createdIds as string[]) : [];
        const linked = Number(res.allocatedCount ?? 0);
        const unlinked = Number(res.unallocatedCount ?? 0);
        srCount += ids.length;
        srLinked += linked;
        srUnlinked += unlinked;
        if (ids.length > 0) {
          details.push(
            isEn
              ? `- **Customer Points (SR):** ${ids.length} service points (\`${ids.slice(0, 8).join(', ')}${ids.length > 8 ? ', ...' : ''}\`) — **${linked}/${ids.length} connected** with dashed service lines right to their host pipes${unlinked > 0 ? ` (${unlinked} still unlinked)` : ''}.`
              : `- **Titik Pelanggan (SR):** ${ids.length} sambungan (\`${ids.slice(0, 8).join(', ')}${ids.length > 8 ? ', ...' : ''}\`) — **${linked}/${ids.length} terhubung** lewat garis putus-putus langsung ke pipa induknya${unlinked > 0 ? ` (${unlinked} belum tersambung)` : ''}.`
          );
        }
        break;
      }
      case 'allocate_customers': {
        details.push(
          isEn
            ? `- **SR Allocation:** ${Number(res.allocatedCount ?? 0)} linked, ${Number(res.unallocatedCount ?? 0)} unallocated.`
            : `- **Alokasi Pelanggan (SR):** ${Number(res.allocatedCount ?? 0)} tersambung ke pipa/node, ${Number(res.unallocatedCount ?? 0)} belum tersambung.`
        );
        break;
      }
      case 'run_network_review': {
        const orphans = Number(res.orphans ?? 0);
        const prox = Number(res.proximity ?? 0);
        const cross = Number(res.crossingPipes ?? 0);
        const disc = Number(res.disconnectedSubnets ?? 0);
        const attr = Number(res.attributeIssues ?? 0);
        reviewTotal = orphans + prox + cross + disc + attr;
        reviewBreakdown = isEn
          ? `Orphans: ${orphans}, Proximity: ${prox}, Crossing: ${cross}, Disconnected: ${disc}, Attributes: ${attr}`
          : `Orphan: ${orphans}, Kedekatan: ${prox}, Persilangan: ${cross}, Terputus: ${disc}, Atribut: ${attr}`;
        details.push(
          isEn
            ? `- **Topology Check:** ${reviewTotal === 0 ? 'All clean — 0 orphans, 0 crossings, 0 disconnected nodes, 0 unallocated SR.' : `${reviewTotal} item(s) flagged (${reviewBreakdown}).`}`
            : `- **Pengecekan Topologi:** ${reviewTotal === 0 ? 'Bersih — 0 node yatim, 0 pipa bersilangan, 0 sub-jaringan terputus, 0 SR lepas.' : `Ada ${reviewTotal} catatan (${reviewBreakdown}).`}`
        );
        break;
      }
      case 'run_simulation': {
        const summary = (res.summary ?? null) as Record<string, unknown> | null;
        const counts = (snap?.counts ?? {}) as { nodes?: number; links?: number };
        const proj = String(snap?.projectName ?? (isEn ? 'Active Network' : 'Jaringan Aktif'));
        if (summary) {
          simResultBlock = formatSimulationSummaryText(summary, proj, counts, isEn);
        } else if (res.ok === false) {
          details.push(
            isEn
              ? `- **Simulation note:** Could not finish cleanly (${String(res.error ?? 'Check source head and connectivity')}).`
              : `- **Catatan simulasi:** Belum berjalan mulus (${String(res.error ?? 'Periksa sambungan dan head sumber air')}).`
          );
        }
        break;
      }
      case 'run_engineering_analysis': {
        details.push(
          isEn
            ? `- **Engineering Analysis:** Finished evaluating ${Number(res.count ?? 0)} item(s) in the bottom panel.`
            : `- **Analisis Teknik:** Selesai mengevaluasi ${Number(res.count ?? 0)} item (hasil terbuka di panel bawah).`
        );
        break;
      }
      case 'run_crisis_simulation': {
        const sev = String(res.severity ?? 'waspada').toUpperCase();
        const title = String(res.title ?? (isEn ? 'Crisis Sandbox' : 'Sandbox Darurat'));
        const pMin = res.crisisMinPressure !== null && res.crisisMinPressure !== undefined ? `${res.crisisMinPressure} m` : 'N/A';
        const negCount = Array.isArray(res.negativePressureNodes) ? res.negativePressureNodes.length : 0;
        const isoCount = Array.isArray(res.isolatedNodeIds) ? res.isolatedNodeIds.length : 0;
        const srCount = Number(res.affectedCustomersCount ?? 0);
        const topSteps = Array.isArray(res.topSteps) ? res.topSteps.slice(0, 3).map(String) : [];
        details.push(
          isEn
            ? `- **AI Crisis Sandbox [${sev}] — ${title}:** Min pressure \`${pMin}\`, Negative nodes \`${negCount}\`, Isolated nodes \`${isoCount}\`, Affected SR \`${srCount}\`.`
            : `- **Sandbox Darurat AI [${sev}] — ${title}:** Tekanan min \`${pMin}\`, Node negatif \`${negCount}\`, Node terisolasi \`${isoCount}\`, SR terdampak \`${srCount}\`.`
        );
        if (topSteps.length > 0) {
          details.push(
            isEn
              ? `- **Mitigation Steps:**\n${topSteps.map((s) => `  - ${s}`).join('\n')}`
              : `- **Langkah Mitigasi:**\n${topSteps.map((s) => `  - ${s}`).join('\n')}`
          );
        }
        break;
      }
      case 'configure_map_view': {
        const applied = (res.applied ?? {}) as Record<string, unknown>;
        const parts: string[] = [];
        if (typeof applied.bottomTab === 'string') {
          parts.push(isEn ? `bottom tab \`${applied.bottomTab}\`` : `tab bawah \`${applied.bottomTab}\``);
        }
        if (typeof applied.leftTab === 'string') {
          parts.push(isEn ? `left tab \`${applied.leftTab}\`` : `tab kiri \`${applied.leftTab}\``);
        }
        if (typeof applied.openModal === 'string') {
          parts.push(isEn ? `modal \`${applied.openModal}\`` : `jendela \`${applied.openModal}\``);
        }
        if (applied.fitToNetwork) {
          parts.push(isEn ? 'framed to fit network' : 'kamera diarahkan ke seluruh jaringan');
        }
        if (typeof applied.nodeColorBy === 'string') {
          parts.push(isEn ? `node coloring \`${applied.nodeColorBy}\`` : `warna node \`${applied.nodeColorBy}\``);
        }
        if (applied.showFlowArrows === true) {
          parts.push(isEn ? 'flow arrows on' : 'panah aliran aktif');
        }
        if (typeof applied.basemap === 'string') {
          parts.push(isEn ? `basemap \`${applied.basemap}\`` : `peta dasar \`${applied.basemap}\``);
        }
        if (typeof applied.focusAssetId === 'string') {
          parts.push(isEn ? `focused \`${applied.focusAssetId}\`` : `fokus ke \`${applied.focusAssetId}\``);
        }
        const summary =
          parts.length > 0
            ? parts.join(', ')
            : isEn
              ? 'view preferences updated'
              : 'pengaturan tampilan diperbarui';
        details.push(
          isEn
            ? `- **Workspace / Map View:** Updated (${summary}).`
            : `- **Tampilan Peta / UI:** Diperbarui (${summary}).`
        );
        break;
      }
      case 'export_model_file': {
        details.push(
          isEn
            ? `- **Export:** Saved \`.${String(res.format ?? 'inp')}\` locally on your device.`
            : `- **Ekspor:** Berkas \`.${String(res.format ?? 'inp')}\` berhasil diunduh ke perangkat Anda.`
        );
        break;
      }
      default: {
        if (res.ok === false && res.error) {
          details.push(`- **${fn.name}:** ${String(res.error)}`);
        } else {
          details.push(
            isEn ? `- **${fn.name}:** Done.` : `- **${fn.name}:** Sudah selesai.`
          );
        }
        break;
      }
    }
  }

  const parts: string[] = [];
  const builtNetwork = resCount + juncCount + tankCount + pipeCount + pumpCount + valveCount > 0;
  if (builtNetwork) {
    const summaryPiecesId: string[] = [];
    if (resCount > 0) summaryPiecesId.push(`${resCount} reservoir`);
    if (tankCount > 0) summaryPiecesId.push(`${tankCount} tangki`);
    if (juncCount > 0) summaryPiecesId.push(`${juncCount} junction`);
    if (pipeCount > 0) summaryPiecesId.push(`${pipeCount} pipa${totalVerts > 0 ? ` (${totalVerts} titik belok jalan)` : ''}`);
    if (pumpCount > 0) summaryPiecesId.push(`${pumpCount} pompa`);
    if (valveCount > 0) summaryPiecesId.push(`${valveCount} katup`);
    if (srCount > 0) summaryPiecesId.push(`${srCount} pelanggan/SR (${srLinked} tersambung)`);

    const summaryPiecesEn: string[] = [];
    if (resCount > 0) summaryPiecesEn.push(`${resCount} reservoir`);
    if (tankCount > 0) summaryPiecesEn.push(`${tankCount} tank(s)`);
    if (juncCount > 0) summaryPiecesEn.push(`${juncCount} junction(s)`);
    if (pipeCount > 0) summaryPiecesEn.push(`${pipeCount} pipe(s)${totalVerts > 0 ? ` (${totalVerts} road bends)` : ''}`);
    if (pumpCount > 0) summaryPiecesEn.push(`${pumpCount} pump(s)`);
    if (valveCount > 0) summaryPiecesEn.push(`${valveCount} valve(s)`);
    if (srCount > 0) summaryPiecesEn.push(`${srCount} customer SR (${srLinked} linked)`);

    parts.push(
      isEn
        ? `Done! I built a tidy, connected water network${cityLabel ? ` around **${cityLabel}**` : ''} with **${summaryPiecesEn.join(', ')}**. Every asset was spaced apart so pipes stay clean without piling on top of each other${srCount > 0 && srUnlinked === 0 ? ', and every SR connects directly to its host pipe' : ''}.`
        : `Siap! Saya sudah menyusun jaringan air yang rapi dan saling terhubung${cityLabel ? ` di sekitar **${cityLabel}**` : ''} terdiri dari **${summaryPiecesId.join(', ')}**. Semua titik diberi jarak aman agar pipa tidak saling menimpa${srCount > 0 && srUnlinked === 0 ? ', dan seluruh pelanggan (SR) sudah tersambung rapi ke pipa induknya' : ''}.`
    );
  } else if (cityLabel) {
    parts.push(
      isEn
        ? `I moved the map smoothly to **${cityLabel}**.`
        : `Peta sudah saya arahkan ke wilayah **${cityLabel}**.`
    );
  }

  if (details.length > 0) {
    parts.push(details.join('\n'));
  }
  if (simResultBlock) {
    parts.push(simResultBlock);
  }

  if (builtNetwork) {
    parts.push(
      isEn
        ? `If you want to adjust anything—such as switching to a 24-hour EPS simulation, upsizing a pipe, adding a PRV/pump, or adding more customers—just let me know!`
        : `Kalau ada yang ingin disesuaikan—misalnya lanjut ke simulasi 24 jam (EPS), memperbesar diameter pipa, menambah pompa/PRV, atau menambah pelanggan—tinggal bilang saja.`
    );
  }

  return parts.join('\n\n') || (isEn ? 'All requested actions are complete.' : 'Semua langkah yang diminta sudah selesai dijalankan.');
}

export function detectUserDissatisfaction(text: string): boolean {
  const q = text.toLowerCase().trim();
  if (!q) return false;
  const cues = [
    /\b(tidak puas|kurang puas|belum puas|kecewa|tidak membantu|kurang membantu)\b/i,
    /\b(kurang jelas|tidak jelas|masih bingung|bingung|nggak ngerti|tidak mengerti)\b/i,
    /\b(salah|bukan itu|bukan begitu|tidak sesuai|nggak sesuai|tidak tepat|kurang tepat|ngawur|halu|aneh|datar)\b/i,
    /\b(cari alternatif|alternatif lain|cara lain|jawaban lain|pendekatan lain|solusi lain|coba cara lain)\b/i,
    /\b(ulangi|coba lagi|perbaiki jawaban|masih error|masih gagal|tetap error|masih salah)\b/i,
    /\b(not satisfied|unsatisfied|not helpful|unclear|wrong answer|that'?s wrong|incorrect|doesn'?t work|still broken|still failing|try again|another way|alternative approach|different answer|bad answer|poor answer|too generic|flat answer)\b/i,
  ];
  return cues.some((re) => re.test(q));
}

interface IndopanetCapabilityTopic {
  id: string;
  keywords: string[];
  titleId: string;
  titleEn: string;
  menuPath: string;
  insightId: string;
  insightEn: string;
  stepsId: string[];
  stepsEn: string[];
  altAngleId: string;
  altAngleEn: string;
  relatedTools: string[];
}

const INDOPANET_CAPABILITY_KB: IndopanetCapabilityTopic[] = [
  {
    id: 'simulation-basics',
    keywords: ['simulasi', 'simulate', 'simulation', 'epanet', 'wasm', 'f5', 'eps', '24 jam', '24h', 'single', 'run'],
    titleId: 'Simulasi Hidrolika & EPS (EPANET 2.2 WASM)',
    titleEn: 'Hydraulic & EPS Simulation (EPANET 2.2 WASM)',
    menuPath: 'Toolbar → Simulasikan (F5) / Pengaturan Simulasi',
    insightId: 'Indopanet menjalankan mesin resmi EPANET 2.2 langsung di browser (WASM) tanpa server, mendukung simulasi sesaat (Single Period) maupun 24 jam/multi-jam (EPS) beserta pemutar waktu Play/Pause di toolbar sebelum tombol AI Agent.',
    insightEn: 'Indopanet runs official EPANET 2.2 directly in the browser (WASM) with zero server calls, supporting Single Period and 24h+ Extended Period Simulations (EPS) with Play/Pause playback controls right before the AI Agent button.',
    stepsId: [
      'Pastikan ada minimal 1 sumber (`Reservoir` atau `Tank`) yang terhubung penuh ke `Junction` melalui pipa/pompa.',
      'Buka **Pengaturan Simulasi → Waktu** untuk mengatur durasi (`0` untuk Single, `24 jam` untuk EPS) dan langkah waktu hidrolika.',
      'Tekan **Simulasikan (F5)** lalu tinjau ringkasan konvergensi, tekanan, kecepatan, serta **Laporan (.rpt)** jika ada peringatan.',
    ],
    stepsEn: [
      'Ensure at least one source (`Reservoir` or `Tank`) is connected to downstream `Junction` nodes via pipes or pumps.',
      'Open **Simulation Settings → Time** to configure duration (`0` for Single, `24h` for EPS) and hydraulic timestep.',
      'Press **Simulate (F5)** and review convergence, pressures, velocities, and **Report (.rpt)** for warnings.',
    ],
    altAngleId: 'Alternatif cepat: pakai **Menu Demo** (15 jaringan siap jalan) untuk uji coba, atau perintahkan saya `"Buat jaringan gravitasi di Bandung dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan"`. Untuk otomasi parameter massal, Anda juga bisa menjalankan skrip via **Panel Bawah → Skrip**.',
    altAngleEn: 'Faster alternative: load one of the 15 ready-to-run models in **Demo**, or command `"Build a gravity network in Bandung with 1 reservoir, 4 junctions, 5 pipes, and 6 customers and run simulation"`. For batch tuning, use **Bottom Panel → Script**.',
    relatedTools: ['run_simulation', 'update_simulation_options', 'run_epanet_script'],
  },
  {
    id: 'road-vertices',
    keywords: ['vertex', 'vertices', 'jalan', 'belok', 'tikungan', 'osm', 'osrm', 'polyline', 'snap', 'bagi pipa', 'split'],
    titleId: 'Geometri Pipa Mengikuti Jalan & Editor Vertices',
    titleEn: 'Road-Aligned Pipes & Vertices Editor',
    menuPath: 'Kanvas Peta → Pipa [5] / Klik Kanan Pipa → Tambah Vertex',
    insightId: 'Setiap tikungan pipa di Indopanet disimpan sebagai koordinat `vertices` yang diekspor resmi ke seksi `[VERTICES]` file `.inp`, dan panjang pipa otomatis dihitung ulang mengikuti total segmen polyline.',
    insightEn: 'Every pipe bend in Indopanet is stored as `vertices` exported to EPANET’s `[VERTICES]` section, and pipe length recalculates automatically along the full polyline.',
    stepsId: [
      'Saat menggambar pipa (`[5]`), klik di setiap tikungan jalan sebelum mengklik node tujuan untuk membuat vertex otomatis.',
      'Pada pipa yang sudah ada, klik kanan (atau tekan-tahan 0,5 detik / ketuk **Menu Pipa** di mode sentuh tablet/iPad) → **Tambah Vertex**, lalu geser titik belok tepat ke bahu jalan.',
      'Untuk memotong pipa di persimpangan, gunakan **Bagi Pipa (Split)** atau klik pipa saat menambah node baru agar tidak ada pipa melintang tanpa sambungan.',
    ],
    stepsEn: [
      'While drawing a pipe (`[5]`), click along each road corner before clicking the end node to record vertices.',
      'On existing pipes, right-click (or long-press 0.5s / tap **Pipe Menu** in Touch Mode) → **Add Vertex** and drag handles onto road centerlines.',
      'To connect at mid-span intersections, use **Split Pipe** so crossing lines share a real junction.',
    ],
    altAngleId: 'Alternatif saat membuat jaringan contoh lewat AI: sebutkan nama kota Indonesia (mis. Bandung, Surabaya, Jakarta, Yogyakarta) agar AI menarik topologi jalan OSM/Overpass dan OSRM otomatis, lalu mengunci semua node & pelanggan tepat di sepanjang jalur pipa.',
    altAngleEn: 'Alternative via AI Agent: specify an Indonesian city (e.g., Bandung, Surabaya, Jakarta, Yogyakarta) so the agent fetches OSM/Overpass & OSRM road corridors and snaps every node and customer point along the route.',
    relatedTools: ['create_pipes', 'split_pipe', 'run_network_review'],
  },
  {
    id: 'customers-sr',
    keywords: ['pelanggan', 'customer', 'sr', 'sambungan rumah', 'alokasi', 'allocate', 'meter', 'demand kategori'],
    titleId: 'Titik Pelanggan (SR) & Alokasi Otomatis ke Pipa',
    titleEn: 'Customer Points (SR) & Automatic Pipe Allocation',
    menuPath: 'Toolbar → Alokasikan Titik Pelanggan / Alat [8]',
    insightId: 'Agar kebutuhan pelanggan ikut terhitung dalam simulasi, setiap titik SR wajib teralokasi ke pipa distribusi dan junction terdekat (bukan sekadar diletakkan di peta) lalu diaktifkan di **Demand Scenarios**.',
    insightEn: 'For customer demands to affect simulation, each SR point must be allocated to a host distribution pipe and nearest junction, then enabled in **Demand Scenarios**.',
    stepsId: [
      'Tambahkan SR melalui alat **Titik Pelanggan [8]**, **Berkas → Impor → Titik pelanggan**, atau perintah AI dengan jumlah pelanggan (mis. `"6 pelanggan"`).',
      'Klik **Alokasikan Titik Pelanggan** dan atur batas **Diameter Maks (mm)** (mis. 250–300 mm) serta **Jarak Maks (m)** (mis. 60–80 m).',
      'Buka **Skenario Kebutuhan Air** di status bar bawah dan pastikan opsi **Sertakan Titik Pelanggan (SR)** aktif pada skenario yang dijalankan.',
    ],
    stepsEn: [
      'Add SR points with tool `[8]`, **File → Import → Customer points**, or via AI command specifying customer count (e.g., `"6 customers"`).',
      'Click **Allocate Customer Points** and set **Max Diameter (mm)** (e.g., 250–300 mm) and **Max Distance (m)** (e.g., 60–80 m).',
      'Open **Demand Scenarios** in the bottom status bar and confirm **Include Customer Points (SR)** is enabled.',
    ],
    altAngleId: 'Jika SR masih gagal teralokasi, periksa apakah pipa terdekat berupa pipa transmisi berdiameter lebih besar dari batas aturan atau berjarak lebih jauh dari toleransi. Perbesar `maxDiameterMm`/`maxDistanceM` atau geser SR ke sisi jalan pipa distribusi.',
    altAngleEn: 'If SR points stay unallocated, check whether the nearest pipe exceeds `maxDiameterMm` or `maxDistanceM`. Relax the rule limits or move the SR closer to the distribution pipe.',
    relatedTools: ['create_customer_points', 'allocate_customers', 'update_simulation_options'],
  },
  {
    id: 'pressure-troubleshooting',
    keywords: ['tekanan', 'pressure', 'negatif', 'negative', 'rendah', 'low', 'headloss', 'tinggi', 'berlebih', 'unbalanced', 'error', 'gagal', 'tidak seimbang'],
    titleId: 'Diagnosa Tekanan Negatif, Rendah & Error Simulasi',
    titleEn: 'Negative/Low Pressure & Simulation Error Diagnostics',
    menuPath: 'Panel Kiri → Tinjauan Jaringan / Laporan (.rpt) / Profil HGL',
    insightId: 'Tekanan negatif atau status *unbalanced* umumnya disebabkan oleh salah satu dari 4 akar masalah: (1) elevasi node/DEM salah, (2) Total Head reservoir atau daya pompa kurang, (3) pipa putus/diameter terlalu sempit atau status katup tertutup, (4) unit aliran/demand terlalu besar.',
    insightEn: 'Negative pressure or unbalanced runs typically stem from 4 root causes: (1) wrong node/DEM elevation, (2) insufficient reservoir head or pump curve, (3) disconnected pipes, narrow bottlenecks, or closed valves, (4) mismatched flow units/over-sized demands.',
    stepsId: [
      'Jalankan **Tinjauan Jaringan** di Panel Kiri untuk memastikan 0 node *orphan* dan 0 subnet terputus.',
      'Klik **Sinkronkan Elevasi DEM Semua Node** di Panel Kanan → Tab **Peta**, lalu periksa selisih elevasi sumber terhadap titik tertinggi via **Profil HGL**.',
      'Cek pipa dengan kecepatan > 2 m/s atau headloss tinggi di **Panel Bawah → Tabel Data**; naikkan diameter atau periksa setting PRV/katup tertutup.',
    ],
    stepsEn: [
      'Run **Network Review** in the Left Panel to confirm zero orphan nodes or disconnected subnets.',
      'Click **Sync DEM Elevation for All Nodes** in Right Panel → **Map**, then inspect energy gradient via **HGL Profile**.',
      'Check high-velocity pipes (> 2 m/s) in **Bottom Panel → Data Table**; upsize bottleneck diameters or verify PRV/closed valves.',
    ],
    altAngleId: 'Pendekatan alternatif: ubah **Model Kebutuhan** ke **PDA (Pressure-Driven Analysis)** di Pengaturan Simulasi agar node bertekanan rendah tetap konvergen dan langsung terlihat persentase debit aktual yang terlayani (`Actual Demand`). Anda juga bisa memeriksa puncak/air-lock di **Profil Ketinggian Pipa**.',
    altAngleEn: 'Alternative approach: switch **Demand Model** to **PDA (Pressure-Driven Analysis)** in Simulation Settings so low-pressure nodes converge and reveal actual delivered demand. Also inspect high-point air-locks inside **Pipe Elevation Profile**.',
    relatedTools: ['run_network_review', 'run_simulation', 'run_engineering_analysis'],
  },
  {
    id: 'dem-utm-gis',
    keywords: ['dem', 'srtm', 'demnas', 'copernicus', 'elevasi', 'elevation', 'utm', 'epsg', 'wgs84', 'koordinat', 'georeferensi', 'georeference', 'profil ketinggian', 'air lock'],
    titleId: 'Elevasi DEM Indonesia, Proyeksi UTM (46N–54S) & Profil Pipa',
    titleEn: 'Indonesian DEM Elevation, UTM Zones (46N–54S) & Pipe Profile',
    menuPath: 'Panel Kanan → Tab Peta → Elevasi & Proyeksi UTM',
    insightId: 'Indopanet mendukung 17 Zona UTM resmi NKRI (`46N–54S`), switch `WGS84 ↔ UTM` dengan tombol **Sinkron** masing-masing, 4 sumber elevasi DEM (SRTM/DEMNAS regional, Copernicus 30m, atau unggah raster lokal `.tif/.asc/.xyz/.csv`), serta **Profil Ketinggian Pipa**.',
    insightEn: 'Indopanet supports all 17 Indonesian UTM zones (`46N–54S`), independent **Sync** buttons for `WGS84 ↔ UTM` and UTM zones, 4 DEM elevation sources (regional SRTM/DEMNAS, online Copernicus 30m, or local `.tif/.asc/.xyz/.csv` rasters), and **Pipe Elevation Profile**.',
    stepsId: [
      'Pilih sistem koordinat di **Sistem Tampilan Koordinat**, lalu tekan tombol **Sinkron** di sampingnya untuk menyelaraskan koordinat seluruh aset.',
      'Jika lokasi berbeda pulau/wilayah, tekan **Sinkron** pada **Zona UTM Wilayah NKRI** untuk mendeteksi zona otomatis (46N–54S).',
      'Untuk data `.inp` berkoordinat lokal (non-WGS84), gunakan **Berkas → Impor → Georeferensi (.inp → WGS84)**.',
    ],
    stepsEn: [
      'Select your coordinate display mode and click its dedicated **Sync** button to align all assets.',
      'If working in a different region, click **Sync** beside **UTM Zone** to auto-detect the right zone (46N–54S).',
      'For local non-WGS84 `.inp` coordinates, use **File → Import → Georeference (.inp → WGS84)**.',
    ],
    altAngleId: 'Jika elevasi regional terasa kurang tajam untuk kontur bukit/lembah, unggah raster **DEMNAS** atau file `.asc/.tif` lokal agar profil pipa dan deteksi *air-lock* jauh lebih presisi tanpa internet.',
    altAngleEn: 'If regional DEM feels too coarse on steep terrain, upload a local **DEMNAS** or `.asc/.tif` raster for high-precision elevations and air-lock detection fully offline.',
    relatedTools: ['update_simulation_options', 'configure_map_view'],
  },
  {
    id: 'demand-scenarios',
    keywords: ['skenario', 'scenario', 'demand scenario', 'pengali', 'multiplier', 'puncak', 'peak', 'dda', 'pda', 'kategori'],
    titleId: 'Demand Scenarios, Multi-Kategori & DDA/PDA',
    titleEn: 'Demand Scenarios, Multi-Category & DDA/PDA',
    menuPath: 'Status Bar Bawah → Skenario Kebutuhan Air',
    insightId: 'Anda bisa membandingkan kondisi normal (`Base Demands`), beban penuh (`All Demands`), hingga jam puncak/kebakaran dengan pengali global atau per kategori tanpa menduplikasi file proyek.',
    insightEn: 'Compare normal load (`Base Demands`), full load (`All Demands`), and peak/fire scenarios with global or per-category multipliers without duplicating project files.',
    stepsId: [
      'Klik tombol **Skenario Kebutuhan Air** di status bar bawah.',
      'Pilih `Base`, `All`, atau buat skenario kustom dengan mengatur **Pengali Global**, pengali kategori, dan toggle **Titik Pelanggan (SR)**.',
      'Jalankan **Simulasikan (F5)** atau bandingkan skenario berdampingan di **Panel Bawah → Skenario**.',
    ],
    stepsEn: [
      'Click **Demand Scenarios** on the bottom status bar.',
      'Pick `Base`, `All`, or create a custom scenario with global/category multipliers and **Customer Points (SR)** toggle.',
      'Run **Simulate (F5)** or compare scenarios side by side in **Bottom Panel → Scenarios**.',
    ],
    altAngleId: 'Alternatif untuk variasi beban sepanjang 24 jam: buat **Pola Waktu (Pattern)** di **Data Operasional → Patterns** (mis. faktor pagi 1,35 & malam 0,65) lalu pasang ke junction atau reservoir.',
    altAngleEn: 'Alternative for 24-hour variation: create a **Time Pattern** in **Operational Data → Patterns** (e.g., peak 1.35, night 0.65) and attach it to junctions.',
    relatedTools: ['update_simulation_options', 'add_pattern_or_curve'],
  },
  {
    id: 'water-quality',
    keywords: ['kualitas', 'quality', 'klorin', 'chlorine', 'umur air', 'water age', 'trace', 'kimia', 'chemical', 'reaksi', 'bulk', 'wall'],
    titleId: 'Simulasi Kualitas Air (Klorin, Umur Air & Trace)',
    titleEn: 'Water Quality Modeling (Chlorine, Water Age & Trace)',
    menuPath: 'Pengaturan Simulasi → Kualitas Air & Panel Kanan → Aset',
    insightId: 'Indopanet mendukung 3 mode kualitas air resmi EPANET: `AGE` (umur air untuk mendeteksi zona mati/stagnasi), `CHEMICAL` (peluruhan sisa klorin/zat kimia), dan `TRACE` (lacak persentase air dari reservoir tertentu). Tab **Kualitas Air** di Laporan Simulasi juga menampilkan **Reaction Report** (laju kehilangan massa *Bulk vs Wall vs Tank* dalam `g/day`).',
    insightEn: 'Indopanet supports all 3 EPANET water-quality modes: `AGE` (stagnation/dead zones), `CHEMICAL` (chlorine decay), and `TRACE` (source contribution percentage). The **Water Quality** tab inside Simulation Report also displays a **Reaction Report** (*Bulk vs Wall vs Tank* mass loss in `g/day`).',
    stepsId: [
      'Buka **Pengaturan Simulasi → Waktu** dan aktifkan durasi EPS (minimal 24–72 jam agar umur air/klorin stabil).',
      'Di **Pengaturan Simulasi → Kualitas Air**, pilih `AGE`, `CHEMICAL`, atau `TRACE`, lalu atur koefisien reaksi bulk/dinding.',
      'Jalankan simulasi lalu tinjau tab **Kualitas Air** di **Laporan Simulasi** (termasuk grafik *Reaction Report* & ekspor CSV) atau warnai node di **Panel Kanan → Peta → Simbologi**.',
    ],
    stepsEn: [
      'Open **Simulation Settings → Time** and set an EPS duration (24–72h for stable age/chlorine response).',
      'In **Simulation Settings → Water Quality**, choose `AGE`, `CHEMICAL`, or `TRACE` and configure bulk/wall decay coefficients.',
      'Run simulation and inspect **Water Quality** inside **Simulation Report** (including the Reaction Report chart & CSV export) or color nodes under **Right Panel → Map → Symbology**.',
    ],
    altAngleId: 'Untuk uji titik sumber klorin (booster chlorination), klik junction/reservoir lalu isi bagian **Kualitas Awal & Sumber Bahan Kimia** di Inspector Aset, lalu unduh ringkasan lengkap lewat **Ekspor PDF Eksekutif**.',
    altAngleEn: 'To test booster chlorination, select a junction/reservoir and fill **Initial Quality & Chemical Source** in the Asset Inspector, then download a unified summary via **Export Executive PDF**.',
    relatedTools: ['update_simulation_options', 'run_simulation', 'configure_map_view'],
  },
  {
    id: 'engineering-analysis',
    keywords: ['fire flow', 'kebakaran', 'hidran', 'valve criticality', 'kritikalitas', 'isolasi', 'hgl', 'garis energi', 'kalibrasi', 'calibration'],
    titleId: 'Fire Flow, Valve Criticality, Profil HGL & Kalibrasi',
    titleEn: 'Fire Flow, Valve Criticality, HGL Profile & Calibration',
    menuPath: 'Panel Bawah → Fire Flow / Valve Criticality / Profil HGL / Kalibrasi',
    insightId: 'Selain simulasi dasar, Indopanet menyediakan 4 analisis rekayasa terpadu di Panel Bawah (9 tab): uji ketersediaan debit kebakaran (**Fire Flow**), dampak penutupan pipa/katup (**Valve Criticality**), gradien hidrolik jalur (**Profil HGL**), dan perbandingan data sensor/SCADA (**Kalibrasi** lengkap dengan **Scatter Plot** observasi vs simulasi).',
    insightEn: 'Beyond baseline hydraulics, Indopanet includes 4 integrated engineering analyses in the 9-tab Bottom Panel: **Fire Flow**, **Valve Criticality** (isolation impact), **HGL Profile** path plots, and **Calibration** against field sensors complete with an observed-vs-simulated **Scatter Plot**.',
    stepsId: [
      'Buka tab **Aliran Pemadam (Fire Flow)** untuk menetapkan debit hidran minimum & sisa tekanan minimal (mis. 15 LPS / 14 m).',
      'Buka **Kekritisan Katup (Valve Criticality)** untuk melihat jumlah pelanggan terdampak bila satu pipa/katup ditutup untuk perbaikan.',
      'Buka **Profil HGL** atau **Kalibrasi** (Scatter Plot) untuk mengevaluasi kehilangan tekan & akurasi model terhadap data lapangan.',
    ],
    stepsEn: [
      'Open **Fire Flow** tab to test required hydrant flow and minimum residual pressure (e.g., 15 LPS / 14 m).',
      'Open **Valve Criticality** to quantify affected demand when isolating a pipe/valve.',
      'Open **HGL Profile** or **Calibration** (Scatter Plot) to inspect headloss and field accuracy.',
    ],
    altAngleId: 'Anda bisa langsung memerintahkan saya: `"Jalankan analisis Fire Flow"` atau `"Cek Valve Criticality"` agar panel terbuka dan tabel hasilnya langsung terisi otomatis.',
    altAngleEn: 'You can command me directly: `"Run Fire Flow analysis"` or `"Run Valve Criticality"` to execute and open the results tab automatically.',
    relatedTools: ['run_engineering_analysis', 'configure_map_view'],
  },
  {
    id: 'map-query-labels-print',
    keywords: ['filter kondisi', 'map query', 'query', 'sorot', 'label peta', 'labels', 'anotasi', 'tag', 'tags', 'cetak peta', 'print map', 'layout peta', 'pdf peta'],
    titleId: 'Filter Kondisi (Map Query), Label Peta [LABELS] & Cetak Peta',
    titleEn: 'Map Query Filter, Draggable Map [LABELS] & Print Layout',
    menuPath: 'Panel Kanan → Tab Peta / Toolbar → Cetak Peta',
    insightId: 'Anda dapat menyorot aset yang memenuhi kriteria kondisi hidrolika lewat **Filter Kondisi (Map Query)**, menaruh anotasi bebas yang dapat digeser pada peta (**Label Peta / `[LABELS]`** lengkap dengan garis jangkar & round-trip `.inp`), serta menyusun tata letak cetak bergrid UTM/WGS84 via **Cetak Peta**.',
    insightEn: 'Highlight assets matching hydraulic rules using **Map Query**, place draggable canvas annotations (**Map Labels / `[LABELS]`** with dashed leader lines & `.inp` round-trip), and compose UTM/WGS84 gridded exports inside **Print Map Layout**.',
    stepsId: [
      'Buka **Panel Kanan → Tab Peta → Filter Kondisi** untuk menyorot node/link dengan kriteria tekanan, kecepatan, headloss, atau status tertentu tanpa berpindah tab.',
      'Pada bagian **Label Peta (`[LABELS]`)**, klik tambah lalu geser label langsung di kanvas peta; koordinat tersimpan dalam proyek dan file `.inp`.',
      'Klik ikon **Cetak Peta** di toolbar atas untuk mengatur grid UTM/WGS84, judul, skala, legenda, dan unduh PDF/PNG.',
    ],
    stepsEn: [
      'Open **Right Panel → Map → Map Query** to highlight nodes/links matching pressure, velocity, headloss, or status rules.',
      'Under **Map Labels (`[LABELS]`)**, add annotations and drag them directly on the map canvas; positions round-trip with `.inp`.',
      'Click **Print Map** in the top toolbar to configure UTM/WGS84 grids, title, scale bar, legend, and export PDF/PNG.',
    ],
    altAngleId: 'Untuk menyaring aset secara terprogram atau mengubah properti massal berdasarkan `[TAGS]`, gunakan **Panel Bawah → Tabel Data** atau jalankan skrip singkat di **JS Scripting Sandbox**.',
    altAngleEn: 'To filter or batch-edit assets programmatically by `[TAGS]`, use **Bottom Panel → Data Table** or run a short snippet in **JS Scripting Sandbox**.',
    relatedTools: ['configure_map_view', 'export_model_file', 'run_epanet_script'],
  },
  {
    id: 'audit-iwa-energy-boq',
    keywords: ['audit teknis', 'spam', 'auto-size', 'saran diameter', 'skeletonisasi', 'skeleton', 'neraca air', 'iwa', 'nrw', 'energi pompa', 'kwh', 'rab', 'boq', 'biaya', 'pdf eksekutif', 'executive pdf'],
    titleId: 'Audit Teknis SPAM, Skeletonisasi, IWA/NRW, Energi Pompa & RAB/BoQ',
    titleEn: 'Technical SPAM Audit, Skeletonization, IWA/NRW, Pump Energy & BoQ',
    menuPath: 'Panel Kiri → Tinjauan Jaringan / Laporan Simulasi / Panel Bawah → RAB / BoQ',
    insightId: 'Indopanet menyatukan audit teknis tekanan/kecepatan/diameter, **Skeletonisasi Jaringan**, saran diameter otomatis (**Terapkan Ø Otomatis** di Tabel Data Pipa), laporan **Neraca Air IWA & NRW**, **Energi Pompa**, **RAB / BoQ** dengan harga satuan yang dapat diedit, serta **Ekspor PDF Eksekutif**.',
    insightEn: 'Indopanet combines technical pressure/velocity/diameter checks, **Network Skeletonization**, pipe **Auto-Size** recommendations, **IWA Water Balance & NRW**, **Pump Energy**, editable **BoQ / Cost**, and unified **Executive PDF** export.',
    stepsId: [
      'Buka **Panel Kiri → Tinjauan Jaringan** untuk melihat skor **Audit Teknis SPAM** serta opsi **Skeletonisasi Jaringan**.',
      'Di **Panel Bawah → Tabel Data → Pipa**, tinjau kolom **Saran Ø** dan klik **Terapkan Ø Otomatis** bila perlu penyesuaian diameter.',
      'Setelah simulasi, buka **Laporan Simulasi** untuk tab **Neraca Air IWA & NRW**, **Energi Pompa**, **Kualitas Air**, dan tombol **Ekspor PDF Eksekutif**; cek biaya konstruksi di tab **RAB / BoQ**.',
    ],
    stepsEn: [
      'Open **Left Panel → Network Review** to inspect **SPAM Technical Audit** and **Network Skeletonization**.',
      'In **Bottom Panel → Data Table → Pipes**, check **Suggested Ø** and click **Auto-Size** when adjustments are needed.',
      'After running simulation, open **Simulation Report** for **IWA Water Balance & NRW**, **Pump Energy**, **Water Quality**, and **Export Executive PDF**; review estimates in the **BoQ / Cost** tab.',
    ],
    altAngleId: 'Semua metrik audit dan RAB langsung mengikuti perubahan aset di peta maupun Tabel Data Inline (Single Source of Truth), sehingga Anda bisa menguji beberapa alternatif diameter lalu membandingkan selisih biayanya secara instan.',
    altAngleEn: 'All audit and BoQ numbers update directly from map and Inline Data Table edits so you can test diameter alternatives and compare cost deltas instantly.',
    relatedTools: ['run_network_review', 'run_simulation', 'configure_map_view'],
  },
  {
    id: 'pumps-valves',
    keywords: ['pompa', 'pump', 'kurva', 'curve', 'booster', 'katup', 'valve', 'prv', 'psv', 'fcv', 'tcv', 'pbv', 'gpv', 'energi', 'energy'],
    titleId: 'Pompa, Kurva Pompa, Efisiensi Energi & Katup Kendali',
    titleEn: 'Pumps, Pump Curves, Energy & Control Valves',
    menuPath: 'Alat [6]/[7] / Data Operasional → Curves & Pustaka Pompa',
    insightId: 'Indopanet mendukung 4 mode pompa (`1-point`, `3-point`, `constant-power`, `custom-curve`) dan 6 tipe katup (`PRV`, `PSV`, `PBV`, `FCV`, `TCV`, `GPV`).',
    insightEn: 'Indopanet supports 4 pump modes (`1-point`, `3-point`, `constant-power`, `custom-curve`) and 6 valve types (`PRV`, `PSV`, `PBV`, `FCV`, `TCV`, `GPV`).',
    stepsId: [
      'Gunakan alat **Pompa [6]** dari node sumber/isap ke node tekan, lalu pilih kurva dari **Pustaka Pompa** atau buat kurva 1/3 titik.',
      'Gunakan alat **Katup [7]** (mis. **PRV** untuk memangkas tekanan berlebih di lembah), lalu isi nilai **Setting** (mis. 25 m).',
      'Tambahkan aturan otomatis berbasis level tangki atau jam di **Data Operasional → Controls / Rules**.',
    ],
    stepsEn: [
      'Draw a **Pump [6]** from suction to discharge node, then pick a curve from **Pump Library** or define a 1/3-point curve.',
      'Draw a **Valve [7]** (e.g., **PRV** to cap excess pressure in low zones) and enter its **Setting** (e.g., 25 m).',
      'Add tank-level or clock automation under **Operational Data → Controls / Rules**.',
    ],
    altAngleId: 'Jika pompa *cannot deliver head* atau keluar kurva, perbesar `designHead`/`shutoffHead` atau periksa apakah arah pompa (`fromNode → toNode`) terbalik—gunakan **Balik Arah (Reverse Link)** bila perlu.',
    altAngleEn: 'If a pump cannot deliver head, raise `designHead`/`shutoffHead` or check if direction (`fromNode → toNode`) is reversed—use **Reverse Link** to flip it.',
    relatedTools: ['create_pumps', 'create_valves', 'add_pattern_or_curve', 'reverse_link'],
  },
  {
    id: 'scripting-export-touch',
    keywords: ['script', 'skrip', 'api', 'ekspor', 'export', 'impor', 'import', 'inp', 'geojson', 'xlsx', 'excel', 'csv', 'touch', 'tablet', 'ipad', 'hp', 'sentuh', 'pwa', 'basemap', 'monochrome', 'dark canvas', 'satelit'],
    titleId: 'JS Scripting, Ekspor File, Basemap Adaptif & Mode Sentuh',
    titleEn: 'JS Scripting, File Exports, Adaptive Basemap & Touch Mode',
    menuPath: 'Panel Bawah → Skrip / Berkas → Ekspor / Panel Kanan → Lapisan Peta',
    insightId: 'Indopanet menyediakan JS Scripting Sandbox untuk otomasi massal, ekspor lokal penuh (`.inp`, `.geojson`, `.csv`, `.xlsx`, `.idpnet.json`), basemap adaptif (**Monochrome** untuk tema terang, **Dark Canvas** untuk tema gelap, plus pilihan manual **Satellite / Hybrid**), serta deteksi otomatis **Mode Sentuh** (tablet/iPad/HP) vs **Mode Desktop**.',
    insightEn: 'Indopanet includes a built-in JS Scripting Sandbox for batch edits, full local exports (`.inp`, `.geojson`, `.csv`, `.xlsx`, `.idpnet.json`), adaptive basemaps (**Monochrome** light, **Dark Canvas** dark, plus manual **Satellite / Hybrid**), and automatic **Touch Mode** (tablet/iPad/phone) vs **Desktop Mode** detection.',
    stepsId: [
      'Buka **Panel Kiri / Bawah → Skrip** untuk membaca atau mengubah diameter/elevasi/demand semua aset sekaligus dengan JavaScript.',
      'Gunakan **Berkas → Ekspor** untuk mengunduh `.inp` (kompatibel EPANET desktop), `.geojson` (QGIS/ArcGIS), `.csv`, atau `.xlsx`.',
      'Saat dibuka di tablet/iPad/HP tanpa mouse, Indopanet otomatis mengaktifkan chip aksi sentuh (`Berantai`, `Lewati Potong`, `Multi-Pilih`, `Menu Pipa`) dan memperluas radius ketuk.',
    ],
    stepsEn: [
      'Open **Left / Bottom Panel → Script** to query or batch-update diameters/elevations/demands with JavaScript.',
      'Use **File → Export** to download `.inp`, `.geojson` (QGIS/ArcGIS), `.csv`, or `.xlsx`.',
      'On tablets/iPads/phones without a mouse, Indopanet automatically enables touch chips (`Chain`, `No Split`, `Multi-Select`, `Pipe Menu`) and wider tap targets.',
    ],
    altAngleId: 'Alternatif cepat dari AI Agent: katakan `"Ekspor GeoJSON"`, `"Ekspor INP"`, `"Ekspor XLSX"`, atau `"Tampilkan label tekanan di peta"` tanpa membuka menu satu per satu.',
    altAngleEn: 'Quick AI Agent shortcut: say `"Export GeoJSON"`, `"Export INP"`, `"Export XLSX"`, or `"Show pressure labels on map"`.',
    relatedTools: ['run_epanet_script', 'export_model_file', 'configure_map_view'],
  },
];

function summarizeLiveWorkspaceContext(
  snap: Record<string, unknown> | null,
  isEn: boolean
): string {
  if (!snap) return '';
  const projectName = String(snap.projectName ?? (isEn ? 'Active Project' : 'Proyek Aktif'));
  const counts = (snap.counts ?? {}) as Record<string, number>;
  const nodeCount = counts.nodes ?? 0;
  const linkCount = counts.links ?? 0;
  const customerCount = counts.customerPoints ?? counts.customers ?? 0;
  const labelCount = counts.mapLabels ?? 0;
  const crs = String(snap.displayCrs ?? 'WGS84');
  const utm = String(snap.preferredUtmZone ?? 'auto');
  const basemap = String(snap.basemap ?? '-');
  const elev = String(snap.elevationSource ?? '-');
  const sim = snap.simulationSummary as Record<string, unknown> | null;
  const labelSeg = labelCount > 0 ? ` · ${labelCount} label` : '';

  if (isEn) {
    const simLine = sim
      ? `Sim: ${sim.convergedAllSteps ? 'Converged' : 'Warning/Unbalanced'} (P=${Number(sim.minPressure ?? 0).toFixed(1)}–${Number(sim.maxPressure ?? 0).toFixed(1)} m, Vmax=${Number(sim.maxVelocity ?? 0).toFixed(2)} m/s)`
      : 'Sim: Not run yet';
    return `**Workspace Observation (\`${projectName}\`):** ${nodeCount} nodes · ${linkCount} links · ${customerCount} SR${labelSeg} · ${crs} (${utm}) · DEM \`${elev}\` · Basemap \`${basemap}\` · ${simLine}`;
  }
  const simLine = sim
    ? `Simulasi: ${sim.convergedAllSteps ? 'Konvergen' : 'Ada peringatan'} (P=${Number(sim.minPressure ?? 0).toFixed(1)}–${Number(sim.maxPressure ?? 0).toFixed(1)} m, Vmaks=${Number(sim.maxVelocity ?? 0).toFixed(2)} m/s)`
    : 'Simulasi: Belum dijalankan';
  return `**Observasi Workspace (\`${projectName}\`):** ${nodeCount} node · ${linkCount} link · ${customerCount} SR${labelSeg} · ${crs} (${utm}) · DEM \`${elev}\` · Basemap \`${basemap}\` · ${simLine}`;
}

function findMatchingCapabilities(query: string): IndopanetCapabilityTopic[] {
  const q = query.toLowerCase();
  const rawTokens = q.split(/[\s,.;:!?()]+/).filter((w) => w.length >= 3);
  return INDOPANET_CAPABILITY_KB.map((topic) => {
    let score = 0;
    for (const kw of topic.keywords) {
      if (q.includes(kw)) score += 3;
    }
    const hay = `${topic.titleId} ${topic.titleEn} ${topic.insightId} ${topic.insightEn} ${topic.menuPath}`.toLowerCase();
    for (const tok of rawTokens) {
      if (hay.includes(tok)) score += 1;
    }
    return { topic, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.topic);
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
    ? (snap!.nodes as Array<{ id: string; lat?: number; lng?: number }>)
    : [];
  const allNodeIdList = Array.isArray(snap?.allNodeIds)
    ? (snap!.allNodeIds as string[])
    : existingNodesList.map((n) => n.id);
  const allLinkIdList = Array.isArray(snap?.allLinkIds)
    ? (snap!.allLinkIds as string[])
    : (Array.isArray(snap?.links) ? (snap!.links as Array<{ id: string }>).map((l) => l.id) : []);
  const existingNodeMap = Object.fromEntries(allNodeIdList.map((id) => [id, true]));
  const existingLinkMap = Object.fromEntries(allLinkIdList.map((id) => [id, true]));
  const avoidNodes = existingNodesList
    .filter((n) => Number.isFinite(Number(n.lat)) && Number.isFinite(Number(n.lng)))
    .map((n) => ({ lat: Number(n.lat), lng: Number(n.lng) }));

  const resMatch = q.match(/(\d+)\s*(?:buah\s*|unit\s*)?(?:reservoir|sumber\s*air|bak\s*penampung|intake|ipa)/i);
  const juncMatch = q.match(/(\d+)\s*(?:buah\s*|unit\s*|titik\s*)?(?:junction|simpul)/i);
  const tankMatch = q.match(/(\d+)\s*(?:buah\s*|unit\s*)?(?:tank|tangki|tandon|menara\s*air)/i);
  const pumpMatch = q.match(/(\d+)\s*(?:buah\s*|unit\s*)?(?:pump|pompa|booster)/i);
  const valveMatch = q.match(/(\d+)\s*(?:buah\s*|unit\s*)?(?:valve|katup|prv|psv|fcv|tcv|pbv)/i);
  const pipeMatch = q.match(/(\d+)\s*(?:buah\s*|ruas\s*|batang\s*|jalur\s*)?(?:pipa|pipe)/i);
  const customerMatch = q.match(/(\d+)\s*(?:buah\s*|titik\s*|unit\s*|rumah\s*)?(?:pelanggan|customer|sambungan\s*rumah|rumah|\bsr\b)/i);

  const mentionsNetworkBuild = /\b(jaringan|network|gravitasi|gravity|sistem|loop|cabang|bercabang|branch|distribusi|sederhana|pdam|spam)\b/i.test(q);
  const resCount = resMatch
    ? Math.min(4, Math.max(0, Number(resMatch[1])))
    : mentionsNetworkBuild || /\b(reservoir|sumber\s*air|intake|ipa)\b/i.test(q)
      ? 1
      : 0;
  let juncCount = juncMatch
    ? Math.min(12, Math.max(0, Number(juncMatch[1])))
    : mentionsNetworkBuild
      ? 4
      : /\bjunction|simpul\b/i.test(q)
        ? 1
        : 0;
  const tankCount = tankMatch
    ? Math.min(4, Math.max(0, Number(tankMatch[1])))
    : /\b(tank|tangki|tandon|menara\s*air)\b/i.test(q)
      ? 1
      : 0;
  const targetPumpCount = pumpMatch
    ? Math.min(3, Math.max(0, Number(pumpMatch[1])))
    : /\b(pompa|pump|booster)\b/i.test(q) && !/\b(gravitasi|gravity)\b/i.test(q)
      ? 1
      : 0;
  const targetValveCount = valveMatch
    ? Math.min(3, Math.max(0, Number(valveMatch[1])))
    : /\b(valve|katup|prv|psv|fcv|tcv|pbv)\b/i.test(q)
      ? 1
      : 0;
  const requestedPipeCount = pipeMatch ? Math.min(30, Math.max(1, Number(pipeMatch[1]))) : undefined;
  const requestedCustomerCount = customerMatch
    ? Math.min(60, Math.max(0, Number(customerMatch[1])))
    : /\b(pelanggan|customer|sambungan\s*rumah|rumah|\bsr\b)\b/i.test(q)
      ? Math.max(4, juncCount * 2)
      : 0;

  // If user asked for pipes/customers without stating junctions, ensure enough nodes exist cleanly
  if (juncCount === 0 && (requestedPipeCount || requestedCustomerCount > 0)) {
    juncCount = Math.max(3, Math.min(6, (requestedPipeCount ?? 3) + 1 - resCount));
  }

  const explicitBranch = /\b(bercabang|branch|radial|pohon|tree)\b/i.test(q);
  const explicitLoop = /\b(loop|ring|melingkar|tertutup)\b/i.test(q);
  const isLoop =
    explicitLoop ||
    (!explicitBranch &&
      typeof requestedPipeCount === 'number' &&
      requestedPipeCount >= resCount + juncCount + tankCount);
  const wantSim =
    /\b(simulasi(?:kan)?|simulate|simulation|hitung|run)\b/i.test(q) ||
    mentionsNetworkBuild;

  // Account for requested pumps/valves occupying edge slots so total link count stays clean
  const edgeTargetCount = requestedPipeCount
    ? requestedPipeCount + targetPumpCount + targetValveCount
    : undefined;

  const roadLayout = await buildRoadAlignedTopology({
    center: targetCenter,
    cityQuery: city,
    resCount,
    juncCount,
    tankCount,
    pipeCount: edgeTargetCount,
    customerCount: requestedCustomerCount,
    isLoop,
    avoidNodes,
  });

  const resIds = allocateUniqueIds('R', roadLayout.reservoirs.length, existingNodeMap);
  const juncIds = allocateUniqueIds('J', roadLayout.junctions.length, existingNodeMap);
  const tankIds = allocateUniqueIds('T', roadLayout.tanks.length, existingNodeMap);

  const junctionDemands = juncIds.map((_, idx) => Number((1.4 + (idx % 4) * 0.35).toFixed(2)));
  const totalJunctionDemand = junctionDemands.reduce((a, b) => a + b, 0);
  const totalCustomerDemand = (roadLayout.customers ?? []).reduce((a, c) => a + c.baseDemand, 0);
  const totalNetworkDemand = Math.max(2, totalJunctionDemand + totalCustomerDemand);
  const trunkDiameter = totalNetworkDemand > 28 ? 250 : totalNetworkDemand > 14 ? 200 : 150;
  const distDiameter = totalNetworkDemand > 28 ? 150 : 125;

  // Create junctions & tanks FIRST so create_reservoirs computes head safely above max junction elevation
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
            baseDemand: junctionDemands[idx],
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
            headOffsetMeters: targetPumpCount > 0 ? 12 : 42,
            tag: pt.streetName ? `Sumber · ${pt.streetName}` : 'Sumber Utama',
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
  let pumpsAllocated = 0;
  let valvesAllocated = 0;
  const designFlowLps = Math.max(12, Math.ceil(totalNetworkDemand * 1.45));

  for (let i = 0; i < roadLayout.pipes.length; i += 1) {
    const seg = roadLayout.pipes[i];
    const fromNode = resolveRoleId(seg.fromRole, seg.fromIndex);
    const toNode = resolveRoleId(seg.toRole, seg.toIndex);
    if (!fromNode || !toNode || fromNode === toNode) continue;

    if (pumpsAllocated < targetPumpCount && (seg.fromRole === 'R' || seg.toRole === 'R')) {
      const pumpFrom = seg.fromRole === 'R' ? fromNode : toNode;
      const pumpTo = seg.fromRole === 'R' ? toNode : fromNode;
      const pumpVerts = seg.fromRole === 'R' ? seg.vertices : [...seg.vertices].reverse();
      const pumpId = allocateUniqueIds('PUMP', 1, existingLinkMap)[0];
      existingLinkMap[pumpId] = true;
      calls.push({
        id: `local_pump_${pumpsAllocated + 1}`,
        name: 'create_pumps',
        args: {
          id: pumpId,
          fromNode: pumpFrom,
          toNode: pumpTo,
          pumpType: '1-point',
          designFlow: designFlowLps,
          designHead: 38,
          vertices: pumpVerts,
        },
      });
      pumpsAllocated += 1;
      continue;
    }

    if (valvesAllocated < targetValveCount && seg.fromRole === 'J' && seg.toRole === 'J') {
      const valveId = allocateUniqueIds('V', 1, existingLinkMap)[0];
      existingLinkMap[valveId] = true;
      calls.push({
        id: `local_valve_${valvesAllocated + 1}`,
        name: 'create_valves',
        args: {
          id: valveId,
          fromNode,
          toNode,
          valveType: /\bpsv\b/i.test(q) ? 'PSV' : /\bfcv\b/i.test(q) ? 'FCV' : 'PRV',
          diameter: distDiameter,
          setting: 28,
          vertices: seg.vertices,
        },
      });
      valvesAllocated += 1;
      continue;
    }

    pipeItems.push({
      fromNode,
      toNode,
      diameter: seg.isTrunk ? trunkDiameter : distDiameter,
      roughness: 140,
      material: 'PVC SNI',
      vertices: seg.vertices,
      alignToRoad: seg.vertices.length === 0,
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

  // Create customer points (SR / pelanggan) aligned beside distribution pipes with guaranteed auto-allocation
  if (roadLayout.customers && roadLayout.customers.length > 0) {
    calls.push({
      id: 'local_sr_1',
      name: 'create_customer_points',
      args: {
        items: roadLayout.customers.map((c) => ({
          label: c.label,
          lat: c.lat,
          lng: c.lng,
          baseDemand: c.baseDemand,
          zone: city ? `DMA ${city}` : 'DMA Utama',
        })),
        autoAllocate: true,
        maxDiameterMm: 400,
        maxDistanceM: 120,
      },
    });
  }

  // Silently verify topology (0 orphans, 0 crossings, 0 disconnected, 0 unallocated SR) before simulation
  calls.push({
    id: 'local_review_check',
    name: 'run_network_review',
    args: { openLeftPanel: false },
  });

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
      ...(roadLayout.customers && roadLayout.customers.length > 0
        ? { showCustomerPoints: true }
        : {}),
      ...(wantSim
        ? { nodeColorBy: 'pressure', nodeLabelBy: 'pressure', showFlowArrows: true }
        : {}),
    },
  });

  return calls;
}

function buildAlternativeReasoningReply(params: {
  topicQuery: string;
  prevAssistantText: string;
  snap: Record<string, unknown> | null;
  isEn: boolean;
}): string {
  const { topicQuery, prevAssistantText, snap, isEn } = params;
  const obsLine = summarizeLiveWorkspaceContext(snap, isEn);
  const matches = findMatchingCapabilities(topicQuery);
  const counts = (snap?.counts ?? {}) as Record<string, number>;
  const nodeCount = counts.nodes ?? 0;
  const linkCount = counts.links ?? 0;
  const customerCount = counts.customerPoints ?? counts.customers ?? 0;

  const helpMatches = HELP_INDOPANET_MODULES.map((mod) => {
    const tokens = topicQuery.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    const hay = `${mod.title} ${mod.menuPath} ${mod.shortHook} ${mod.tocSubItems.join(' ')}`.toLowerCase();
    const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
    return { mod, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const primary = matches[0] ?? INDOPANET_CAPABILITY_KB[0];
  const secondary = matches[1] ?? INDOPANET_CAPABILITY_KB.find((t) => t.id !== primary.id) ?? INDOPANET_CAPABILITY_KB[3];

  const prevSnippet = prevAssistantText.trim().slice(0, 80);
  const lines: string[] = [];

  if (isEn) {
    lines.push('Understood — my previous answer was not helpful enough. I re-checked all Indopanet tools, modules, and your live workspace to give you a **different, actionable approach**:');
    if (obsLine) lines.push(obsLine);
    lines.push('');
    lines.push(`**Alternative Angle — ${primary.titleEn} (\`${primary.menuPath}\`):**`);
    lines.push(primary.altAngleEn);
    lines.push('');
    lines.push(`**Additional Tool Path — ${secondary.titleEn} (\`${secondary.menuPath}\`):**`);
    lines.push(secondary.insightEn);
    secondary.stepsEn.forEach((s, idx) => lines.push(`${idx + 1}. ${s}`));
    if (helpMatches.length > 0) {
      lines.push('');
      lines.push('**Relevant `help.indopanet` References:**');
      helpMatches.forEach(({ mod }) => lines.push(`- **${mod.title}** (\`${mod.menuPath}\`): ${mod.shortHook}`));
    }
    lines.push('');
    lines.push(
      nodeCount === 0
        ? '**Suggested Direct Action:** Load a model from **Demo** or command `"Build a gravity network in Bandung with 1 reservoir, 4 junctions, 5 pipes, and 6 customers and run simulation"`.'
        : `**Suggested Direct Action:** Run **Network Review** (${nodeCount} nodes / ${linkCount} links / ${customerCount} SR), inspect **Data Table**, or try **Fire Flow / HGL / JS Script** directly.`
    );
    lines.push(`*(Tools checked: ${Array.from(new Set([...primary.relatedTools, ...secondary.relatedTools])).map((t) => `\`${t}\``).join(', ')})*`);
    const result = lines.join('\n');
    return result === prevAssistantText ? `${result}\n\n_(Refocused away from: "${prevSnippet}...")_` : result;
  }

  lines.push('Maaf, jawaban sebelumnya belum memuaskan. Saya sudah meninjau ulang **seluruh tool, modul `help.indopanet`, dan kondisi workspace aktif** untuk memberi **pendekatan alternatif yang berbeda**:');
  if (obsLine) lines.push(obsLine);
  lines.push('');
  lines.push(`**Pendekatan Alternatif — ${primary.titleId} (\`${primary.menuPath}\`):**`);
  lines.push(primary.altAngleId);
  lines.push('');
  lines.push(`**Jalur Tool Pendukung — ${secondary.titleId} (\`${secondary.menuPath}\`):**`);
  lines.push(secondary.insightId);
  secondary.stepsId.forEach((s, idx) => lines.push(`${idx + 1}. ${s}`));
  if (helpMatches.length > 0) {
    lines.push('');
    lines.push('**Rujukan Modul `help.indopanet`:**');
    helpMatches.forEach(({ mod }) => lines.push(`- **${mod.title}** (\`${mod.menuPath}\`): ${mod.shortHook}`));
  }
  lines.push('');
  lines.push(
    nodeCount === 0
      ? '**Langkah Langsung yang Bisa Dicoba:** Muat contoh dari **Demo** atau perintahkan `"Buat jaringan gravitasi di Bandung dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan"`.'
      : `**Langkah Langsung pada Model Anda (${nodeCount} node · ${linkCount} link · ${customerCount} SR):** Coba jalankan **Tinjauan Jaringan**, cek **Tabel Data Inline**, buka **Profil HGL**, atau jalankan **Skrip JS** untuk diagnosa lebih dalam.`
  );
  lines.push(`*(Tool relevan: ${Array.from(new Set([...primary.relatedTools, ...secondary.relatedTools])).map((t) => `\`${t}\``).join(', ')})*`);
  const result = lines.join('\n');
  return result === prevAssistantText ? `${result}\n\n_(Dialihkan dari jawaban sebelumnya: "${prevSnippet}...")_` : result;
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
    const hasToolFailure = toolResults.some((p) => {
      const res = (p.functionResponse?.response?.result ?? {}) as Record<string, unknown>;
      return res.ok === false;
    });
    return {
      text: summaryText,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: summaryText }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
      mascotMood: hasToolFailure ? 'sad' : 'success',
    };
  }

  const userMessages = contents
    .filter((m) => m.role === 'user')
    .map((m) => m.parts.map((p) => p.text || '').join(' ').trim())
    .filter(Boolean);
  const assistantMessages = contents
    .filter((m) => m.role === 'model')
    .map((m) => m.parts.map((p) => p.text || '').join(' ').trim())
    .filter(Boolean);

  const lastUserText = userMessages[userMessages.length - 1] || '';
  const prevAssistantText = assistantMessages[assistantMessages.length - 1] || '';

  // Detect dissatisfaction / request for alternative reasoning BEFORE strict refusal
  const isDissatisfied = detectUserDissatisfaction(lastUserText);
  if (isDissatisfied) {
    const priorTopic =
      [...userMessages]
        .slice(0, -1)
        .reverse()
        .find((msg) => !detectUserDissatisfaction(msg) && msg.length > 3) ||
      lastUserText;
    const altText = buildAlternativeReasoningReply({
      topicQuery: priorTopic,
      prevAssistantText,
      snap,
      isEn,
    });
    return {
      text: altText,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: altText }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
      mascotMood: 'sad',
      isAlternativeRetry: true,
    };
  }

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
      mascotMood: 'sad',
    };
  }

  const q = lastUserText.toLowerCase();
  const isQuestionAboutHowOrFeatures =
    /\b(jelaskan|apa itu|apa saja|fitur|keunggulan|kelebihan|bagaimana cara|gimana|kenapa|mengapa|beda|perbedaan|fungsi|kegunaan|explain|what is|what are|features|advantages|how to|why|difference)\b/i.test(q);

  // 1. Network Construction Command (supports reservoir, junction, tank, pump, valve, pipa/pipe, AND pelanggan/SR!)
  const isNetworkBuildCommand =
    !isQuestionAboutHowOrFeatures &&
    /\b(buat(?:kan)?|bangun|bikin|rancang|tambah(?:kan)?|create|build|generate|make|add)\b/i.test(q) &&
    /\b(jaringan|network|gravitasi|gravity|sistem|reservoir|junction|tank|tangki|pompa|pump|pipa|pipe|loop|pelanggan|customer|\bsr\b)\b/i.test(q);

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
        mascotMood: 'thinking',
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

  const isCrisisIntent =
    !isQuestionAboutHowOrFeatures &&
    /\b(pecah|putus|burst|rupture|main\s*break|pipa.*bocor|pemadaman\s*pompa|pump\s*outage|pompa.*mati|skenario\s*darurat|crisis\s*simulation|simulasi\s*darurat|uji\s*kebakaran|fire\s*flow\s+\d+)\b/i.test(
      q
    );
  if (isCrisisIntent) {
    plannedCalls.push({
      id: 'local_crisis_1',
      name: 'run_crisis_simulation',
      args: { prompt: lastUserText, openBottomTab: true },
    });
  } else if (/\bfire\s*flow\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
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
  if (/\b(buka cetak peta|open print map|cetak peta|print layout)\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    plannedCalls.push({ id: 'local_print_1', name: 'configure_map_view', args: { openModal: 'printMap' } });
  }
  if (/\b(buka rab|buka boq|open boq|open cost)\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    plannedCalls.push({ id: 'local_boq_1', name: 'configure_map_view', args: { bottomTab: 'boq' } });
  }

  if (!isCrisisIntent && /\b(run simulation|jalankan simulasi|simulasikan)\b/i.test(q) && !isQuestionAboutHowOrFeatures) {
    const counts = (snap?.counts ?? {}) as { nodes?: number; links?: number };
    if ((counts.nodes ?? 0) === 0 || (counts.links ?? 0) === 0) {
      const emptyMsg = isEn
        ? 'The active network is still empty (0 nodes, 0 links). Load one of the 15 demo networks from **Demo**, or ask me to build a connected road-aligned network first (e.g., `"Build a gravity network in Bandung with 1 reservoir, 4 junctions, 5 pipes, and 6 customers and run simulation"`).'
        : 'Jaringan aktif masih kosong (0 node, 0 link). Muat salah satu dari 15 demo di menu **Demo**, atau perintahkan saya membuat jaringan terhubung mengikuti jalan terlebih dahulu (misal: `"Buat jaringan gravitasi di Bandung dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan"`).';
      return {
        text: emptyMsg,
        functionCalls: [],
        assistantContent: { role: 'model', parts: [{ text: emptyMsg }] },
        model: 'indopanet-local-core',
        provider: 'local',
        temperature: null,
        attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
        agentStatus: 'success',
        mascotMood: 'sad',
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
      mascotMood: 'thinking',
    };
  }

  // 3. Network issue / pressure / velocity analysis query
  if (/\b(masalah|analisis|analy[sz]e|tekanan|pressure|kecepatan|velocity|diagnos|error|negatif|unbalanced)\b/i.test(q) && snap && !isQuestionAboutHowOrFeatures) {
    const counts = (snap.counts || {}) as Record<string, number>;
    const sim = snap.simulationSummary as Record<string, unknown> | null;
    const utm = String(snap.preferredUtmZone ?? 'auto');
    const crs = String(snap.displayCrs ?? 'WGS84');

    if ((counts.nodes ?? 0) === 0) {
      const msg = isEn
        ? 'The active workspace is currently empty (0 nodes, 0 links). Load a demo from **Demo** or tell me `"Build a gravity network in Bandung with 1 reservoir, 4 junctions, 5 pipes, and 6 customers and run simulation"` so I can analyze live pressures and velocities.'
        : 'Kanvas jaringan saat ini masih kosong (0 node, 0 link). Muat salah satu demo atau perintahkan `"Buat jaringan gravitasi di Bandung dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan"` agar saya dapat menganalisis tekanan dan kecepatan aktualnya.';
      return {
        text: msg,
        functionCalls: [],
        assistantContent: { role: 'model', parts: [{ text: msg }] },
        model: 'indopanet-local-core',
        provider: 'local',
        temperature: null,
        attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
        agentStatus: 'success',
        mascotMood: 'success',
      };
    }

    if (!sim) {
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
        mascotMood: 'thinking',
      };
    }

    const negNodes = Array.isArray(sim.negativePressureNodes) ? sim.negativePressureNodes : [];
    const msg = `${formatSimulationSummaryText(
      sim,
      String(snap.projectName ?? (isEn ? 'Project' : 'Proyek')),
      counts,
      isEn
    )}\n- **CRS / UTM:** ${crs} (\`${utm}\`)\n${summarizeLiveWorkspaceContext(snap, isEn)}`;
    return {
      text: msg,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: msg }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
      mascotMood: negNodes.length > 0 ? 'sad' : 'success',
    };
  }

  // 4. Contextual Reasoning Synthesizer using Capability KB + Live Workspace + help.indopanet
  const matchedCaps = findMatchingCapabilities(lastUserText);
  const tokens = q.split(/\s+/).filter((w) => w.length >= 3);
  const helpScored = HELP_INDOPANET_MODULES.map((mod) => {
    const hay = `${mod.title} ${mod.menuPath} ${mod.shortHook} ${mod.tocSubItems.join(' ')}`.toLowerCase();
    const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
    return { mod, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const obsLine = summarizeLiveWorkspaceContext(snap, isEn);

  if (matchedCaps.length > 0) {
    const primary = matchedCaps[0];
    const extra = matchedCaps[1];
    const blocks: string[] = [];

    if (isEn) {
      blocks.push(`### ${primary.titleEn}\n${primary.insightEn}`);
      blocks.push(`**Menu Location:** \`${primary.menuPath}\``);
      blocks.push(`**Recommended Steps:**\n${primary.stepsEn.map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
      if (extra) {
        blocks.push(`**Related Capability — ${extra.titleEn} (\`${extra.menuPath}\`):** ${extra.insightEn}`);
      }
      if (obsLine) blocks.push(obsLine);
      if (helpScored.length > 0) {
        blocks.push(
          `**\`help.indopanet\` Reference:**\n${helpScored.map(({ mod }) => `- **${mod.title}** (\`${mod.menuPath}\`): ${mod.shortHook}`).join('\n')}`
        );
      }
      blocks.push(`*Tip: If this answer isn't quite what you need, tap 👎 or say "cari alternatif lain" and I'll inspect other Indopanet tools for a fresh angle.*`);
    } else {
      blocks.push(`### ${primary.titleId}\n${primary.insightId}`);
      blocks.push(`**Lokasi Menu:** \`${primary.menuPath}\``);
      blocks.push(`**Langkah Praktis:**\n${primary.stepsId.map((s, i) => `${i + 1}. ${s}`).join('\n')}`);
      if (extra) {
        blocks.push(`**Fitur Terkait — ${extra.titleId} (\`${extra.menuPath}\`):** ${extra.insightId}`);
      }
      if (obsLine) blocks.push(obsLine);
      if (helpScored.length > 0) {
        blocks.push(
          `**Rujukan \`help.indopanet\`:**\n${helpScored.map(({ mod }) => `- **${mod.title}** (\`${mod.menuPath}\`): ${mod.shortHook}`).join('\n')}`
        );
      }
      blocks.push(`*Tips: Jika jawaban ini kurang sesuai, klik tombol 👎 atau ketik "kurang puas / cara lain" agar saya mencari alternatif lain dari semua tool Indopanet.*`);
    }

    const reply = blocks.join('\n\n');
    return {
      text: reply,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: reply }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
      mascotMood: 'success',
    };
  }

  // 5. General feature overview (still tailored with live workspace context!)
  if (isQuestionAboutHowOrFeatures || helpScored.length > 0) {
    const moduleBullets =
      helpScored.length > 0
        ? `\n\n**${isEn ? 'Relevant Modules' : 'Modul Terkait'} (\`help.indopanet\`):**\n${helpScored
            .map(({ mod }) => `- **${mod.title}** (\`${mod.menuPath}\`): ${mod.shortHook}`)
            .join('\n')}`
        : '';

    const overview = isEn
      ? `**Indopanet** is a free, open-source (MIT © ZeecDev), 100% local-first browser hydraulic & water quality modeling platform powered by **EPANET 2.2 WASM**.\n\n- **Drawing & Map Annotations:** 10 map tools (\`1–8\`, \`M\`, \`B\`), pipe snap/split, road-aligned \`Vertices\`, **Map Query** filters, draggable **Map Labels (\`[LABELS]\`)**, \`[TAGS]\`, Inline Editing tables with **Auto-Size**, Touch Mode, and BPS Indonesian location search.\n- **Indonesian GIS & Printing:** 17 UTM zones (\`46N–54S\`) with dedicated **Sync** buttons, \`WGS84 / UTM\`, SRTM/DEMNAS/Copernicus/local DEM rasters, adaptive **Monochrome / Dark Canvas** basemaps, Pipe Elevation Profile, and **Print Map Layout**.\n- **Analysis & Reporting:** Demand Scenarios, Customer Points (SR) auto-allocation, **Audit Teknis SPAM** & **Skeletonization**, 9-tab Bottom Panel (Fire Flow, Valve Criticality, HGL Path, **Calibration Scatter Plot**, **BoQ / Cost**, JS Scripting Sandbox), 4-tab Simulation Report (\`.rpt\`, **IWA/NRW**, **Pump Energy**, **Water Quality Reaction Report**), **Executive PDF**, and local \`.inp\` / \`.geojson\` / \`.xlsx\` export.${obsLine ? `\n\n${obsLine}` : ''}${moduleBullets}`
      : `**Indopanet** adalah platform pemodelan hidrolika & kualitas air minum berbasis browser (*local-first*, 100% gratis Lisensi MIT © ZeecDev) bertenaga solver resmi **EPANET 2.2 WASM**.\n\n- **Gambar & Anotasi Peta:** 10 alat peta (\`1–8\`, \`M\`, \`B\`), snap/bagi pipa, editor tikungan \`Vertices\`, **Filter Kondisi (Map Query)**, **Label Peta (\`[LABELS]\`)** yang dapat digeser, \`[TAGS]\`, tabel Inline Editing lengkap dengan **Saran Ø Otomatis**, Mode Sentuh otomatis, dan pencarian wilayah BPS Indonesia.\n- **GIS & Cetak Peta:** 17 Zona UTM (\`46N–54S\`) dengan tombol **Sinkron** masing-masing, toggle \`WGS84 / UTM\`, elevasi SRTM/DEMNAS/Copernicus/DEM lokal, basemap adaptif **Monochrome / Dark Canvas**, Profil Ketinggian Pipa, dan **Cetak Peta**.\n- **Analisis & Laporan:** Demand Scenarios, Titik Pelanggan (SR) teralokasi otomatis, **Audit Teknis SPAM** & **Skeletonisasi**, Panel Bawah 9 tab (Fire Flow, Valve Criticality, Profil HGL, **Kalibrasi Scatter Plot**, **RAB / BoQ**, JS Scripting Sandbox), Laporan Simulasi 4 tab (\`.rpt\`, **IWA/NRW**, **Energi Pompa**, **Kualitas Air & Reaction Report**), **PDF Eksekutif**, serta ekspor lokal \`.inp\`, \`.geojson\`, dan \`.xlsx\`.${obsLine ? `\n\n${obsLine}` : ''}${moduleBullets}`;

    return {
      text: overview,
      functionCalls: [],
      assistantContent: { role: 'model', parts: [{ text: overview }] },
      model: 'indopanet-local-core',
      provider: 'local',
      temperature: null,
      attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
      agentStatus: 'success',
      mascotMood: 'success',
    };
  }

  // 6. Contextual non-flat fallback pointing to concrete Indopanet capabilities
  const fallbackGuide = isEn
    ? `I'm the **Indopanet AI Agent**, ready to help with your model${obsLine ? `:\n${obsLine}` : '.'}\n\nTry asking or commanding me directly:\n- \`"Build a gravity network in Bandung with 1 reservoir, 4 junctions, 5 pipes, and 6 customers and run simulation"\`\n- \`"Explain how Demand Scenarios and PDA work"\`\n- \`"Analyze current network pressure & velocity issues"\`\n- \`"Run Network Review and show pressure labels on map"\``
    : `Saya **AI Agent Indopanet**, siap membantu analisis & pemodelan Anda${obsLine ? `:\n${obsLine}` : '.'}\n\nCoba tanyakan atau perintahkan langsung:\n- \`"Buat jaringan gravitasi di Bandung dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan"\`\n- \`"Bagaimana cara kerja Demand Scenarios dan mode PDA?"\`\n- \`"Analisis masalah tekanan & kecepatan di jaringan saya saat ini"\`\n- \`"Jalankan Tinjauan Jaringan dan tampilkan label tekanan di peta"\``;

  return {
    text: fallbackGuide,
    functionCalls: [],
    assistantContent: { role: 'model', parts: [{ text: fallbackGuide }] },
    model: 'indopanet-local-core',
    provider: 'local',
    temperature: null,
    attemptedModels: [...attemptedModels, 'local:indopanet-local-core'],
    agentStatus: 'success',
    mascotMood: 'idle',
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
