import {
  EpanetSimulationError,
  runEpanetWasmCore,
  DEFAULT_BATCH_RECYCLE_THRESHOLD,
} from '../engine/epanetRunnerCore.ts';
import type { HydraulicNetwork, SimulationResult } from '../engine/types.ts';
import type { Language } from '../i18n/translations.ts';

export const SERVER_SIM_MAX_NODES = 50_000;
export const SERVER_SIM_MAX_LINKS = 60_000;
export const SERVER_SIM_MAX_CONCURRENCY = 2;
export const SERVER_SIM_TIMEOUT_MS = 30_000;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export class ServerSimulationValidationError extends Error {
  public readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ServerSimulationValidationError';
    this.status = status;
  }
}

export class ServerSimulationBusyError extends Error {
  public readonly status = 503;

  constructor(message: string) {
    super(message);
    this.name = 'ServerSimulationBusyError';
  }
}

export class ServerSimulationTimeoutError extends Error {
  public readonly status = 504;

  constructor(message: string) {
    super(message);
    this.name = 'ServerSimulationTimeoutError';
  }
}

let activeServerSims = 0;

export function getServerSimulationStats() {
  return {
    activeSims: activeServerSims,
    maxConcurrency: SERVER_SIM_MAX_CONCURRENCY,
    maxNodes: SERVER_SIM_MAX_NODES,
    maxLinks: SERVER_SIM_MAX_LINKS,
    timeoutMs: SERVER_SIM_TIMEOUT_MS,
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasForbiddenKeysDeep(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (hasForbiddenKeysDeep(value[i], depth + 1)) return true;
    }
    return false;
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (hasForbiddenKeysDeep((value as Record<string, unknown>)[key], depth + 1)) return true;
  }
  return false;
}

/**
 * Validates and bounds untrusted network payloads sent to POST /api/simulate.
 */
export function validateServerSimulationPayload(rawNetwork: unknown): HydraulicNetwork {
  if (!isPlainRecord(rawNetwork)) {
    throw new ServerSimulationValidationError('network must be a JSON object');
  }
  if (hasForbiddenKeysDeep(rawNetwork)) {
    throw new ServerSimulationValidationError('network contains disallowed property keys');
  }
  if (!isPlainRecord(rawNetwork.nodes) || !isPlainRecord(rawNetwork.links)) {
    throw new ServerSimulationValidationError('network.nodes and network.links must be objects');
  }
  if (!isPlainRecord(rawNetwork.options)) {
    throw new ServerSimulationValidationError('network.options must be an object');
  }

  const nodeCount = Object.keys(rawNetwork.nodes).length;
  const linkCount = Object.keys(rawNetwork.links).length;

  if (nodeCount === 0) {
    throw new ServerSimulationValidationError('network.nodes cannot be empty');
  }
  if (nodeCount > SERVER_SIM_MAX_NODES) {
    throw new ServerSimulationValidationError(
      `network exceeds server node limit (${nodeCount} > ${SERVER_SIM_MAX_NODES})`,
      413
    );
  }
  if (linkCount > SERVER_SIM_MAX_LINKS) {
    throw new ServerSimulationValidationError(
      `network exceeds server link limit (${linkCount} > ${SERVER_SIM_MAX_LINKS})`,
      413
    );
  }

  const durationHours = Number(rawNetwork.options.durationHours ?? 0);
  if (!Number.isFinite(durationHours) || durationHours < 0 || durationHours > 720) {
    throw new ServerSimulationValidationError('options.durationHours must be between 0 and 720');
  }

  const rulesArr = Array.isArray(rawNetwork.rules)
    ? (rawNetwork.rules as NonNullable<HydraulicNetwork['rules']>).slice(0, 2000)
    : [];
  const demandScenariosArr = Array.isArray(rawNetwork.demandScenarios)
    ? (rawNetwork.demandScenarios as NonNullable<HydraulicNetwork['demandScenarios']>).slice(0, 200)
    : undefined;

  const safeNetwork: HydraulicNetwork = {
    id: typeof rawNetwork.id === 'string' ? rawNetwork.id.slice(0, 128) : 'server_sim',
    name: typeof rawNetwork.name === 'string' ? rawNetwork.name.slice(0, 160) : 'Indopanet Model',
    description:
      typeof rawNetwork.description === 'string' ? rawNetwork.description.slice(0, 500) : '',
    nodes: rawNetwork.nodes as HydraulicNetwork['nodes'],
    links: rawNetwork.links as HydraulicNetwork['links'],
    patterns: isPlainRecord(rawNetwork.patterns)
      ? (rawNetwork.patterns as HydraulicNetwork['patterns'])
      : {},
    curves: isPlainRecord(rawNetwork.curves)
      ? (rawNetwork.curves as HydraulicNetwork['curves'])
      : {},
    controls: Array.isArray(rawNetwork.controls)
      ? (rawNetwork.controls as HydraulicNetwork['controls']).slice(0, 5000)
      : [],
    rules: rulesArr,
    options: rawNetwork.options as unknown as HydraulicNetwork['options'],
    customerPoints: isPlainRecord(rawNetwork.customerPoints)
      ? (rawNetwork.customerPoints as HydraulicNetwork['customerPoints'])
      : undefined,
    demandScenarios: demandScenariosArr,
  };

  return safeNetwork;
}

/**
 * Executes an EPANET 2.2 WASM simulation on the server with concurrency capping
 * and a strict execution timeout guard.
 */
export async function runServerSideSimulation(
  rawNetwork: unknown,
  lang: Language = 'id'
): Promise<SimulationResult & { executedOn: 'server' }> {
  const network = validateServerSimulationPayload(rawNetwork);

  if (activeServerSims >= SERVER_SIM_MAX_CONCURRENCY) {
    throw new ServerSimulationBusyError(
      lang === 'en'
        ? 'Server simulation queue is busy. Retrying locally or try again shortly.'
        : 'Antrean simulasi server sedang penuh. Gunakan mode lokal atau coba sesaat lagi.'
    );
  }

  activeServerSims += 1;
  let aborted = false;
  let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

  try {
    const simPromise = runEpanetWasmCore(network, {
      lang,
      shouldAbort: () => aborted,
      yieldBetweenSteps: true,
      recycleAfterRuns: DEFAULT_BATCH_RECYCLE_THRESHOLD,
    });

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        aborted = true;
        reject(
          new ServerSimulationTimeoutError(
            lang === 'en'
              ? 'Server simulation timed out after 30s.'
              : 'Simulasi server melebihi batas waktu 30 detik.'
          )
        );
      }, SERVER_SIM_TIMEOUT_MS);
    });

    const result = await Promise.race([simPromise, timeoutPromise]);
    return {
      ...result,
      executedOn: 'server',
    };
  } catch (err) {
    if (err instanceof EpanetSimulationError) {
      throw err;
    }
    throw err;
  } finally {
    if (timeoutHandle !== null) clearTimeout(timeoutHandle);
    activeServerSims = Math.max(0, activeServerSims - 1);
  }
}
