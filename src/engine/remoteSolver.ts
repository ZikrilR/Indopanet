import { EpanetSimulationError } from './epanetRunnerCore';
import { HydraulicNetwork, SimulationResult } from './types';
import { Language } from '../i18n/translations';
import { runEpanetWasmSimulationAsync } from './wasmSolver';

export type SimulationComputeMode = 'local' | 'auto' | 'server';

export const COMPUTE_MODE_STORAGE_KEY = 'indopanet_sim_compute_mode';
export const AUTO_SERVER_OFFLOAD_ASSET_THRESHOLD = 5000;

export function getSavedComputeMode(): SimulationComputeMode {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return 'auto';
  }
  try {
    const raw = localStorage.getItem(COMPUTE_MODE_STORAGE_KEY);
    if (raw === 'local' || raw === 'auto' || raw === 'server') {
      return raw;
    }
  } catch {
    // ignore storage access issues
  }
  return 'auto';
}

export function saveComputeMode(mode: SimulationComputeMode): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(COMPUTE_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage access issues
  }
}

export function countNetworkComputeAssets(network: HydraulicNetwork): number {
  return Object.keys(network.nodes).length + Object.keys(network.links).length;
}

export async function checkServerSimulationHealth(): Promise<{
  available: boolean;
  maxNodes?: number;
  maxLinks?: number;
  activeSims?: number;
  maxConcurrency?: number;
}> {
  if (typeof fetch === 'undefined') return { available: false };
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    let resp: Response;
    try {
      resp = await fetch('/api/simulate/health', {
        method: 'GET',
        signal: ctrl.signal,
        headers: { 'X-Requested-With': 'Indopanet' },
      });
    } finally {
      clearTimeout(timer);
    }
    if (!resp.ok) return { available: false };
    const data = (await resp.json()) as {
      ok?: boolean;
      maxNodes?: number;
      maxLinks?: number;
      activeSims?: number;
      maxConcurrency?: number;
    };
    return {
      available: Boolean(data?.ok),
      maxNodes: data?.maxNodes,
      maxLinks: data?.maxLinks,
      activeSims: data?.activeSims,
      maxConcurrency: data?.maxConcurrency,
    };
  } catch {
    return { available: false };
  }
}

function buildCompactServerPayload(network: HydraulicNetwork) {
  return {
    id: network.id,
    name: network.name,
    description: network.description,
    nodes: network.nodes,
    links: network.links,
    patterns: network.patterns,
    curves: network.curves,
    controls: network.controls,
    rules: network.rules,
    options: network.options,
    customerPoints: network.customerPoints,
    demandScenarios: network.demandScenarios,
  };
}

/**
 * Offloads an EPANET 2.2 WASM simulation to the backend `/api/simulate` endpoint.
 */
export async function runServerSimulationAsync(
  network: HydraulicNetwork,
  opts?: {
    signal?: AbortSignal;
    onProgress?: (pct: number, label: string) => void;
    lang?: Language;
  }
): Promise<SimulationResult> {
  const lang: Language = opts?.lang ?? 'id';
  opts?.onProgress?.(
    18,
    lang === 'en' ? 'Sending network to simulation server...' : 'Mengirim jaringan ke server simulasi...'
  );

  const resp = await fetch('/api/simulate', {
    method: 'POST',
    signal: opts?.signal,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'Indopanet',
    },
    body: JSON.stringify({
      network: buildCompactServerPayload(network),
      lang,
    }),
  });

  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      lang === 'en'
        ? 'Server simulation endpoint unavailable.'
        : 'Endpoint simulasi server tidak tersedia.'
    );
  }

  const data = (await resp.json()) as Partial<SimulationResult> & {
    error?: string;
    reportText?: string;
    code?: string;
  };

  if (!resp.ok) {
    if (data.code === 'EPANET_SIM_ERROR') {
      throw new EpanetSimulationError(
        data.error || 'Server EPANET simulation failed',
        data.reportText
      );
    }
    throw new Error(data.error || `Server simulation failed (${resp.status})`);
  }

  opts?.onProgress?.(
    100,
    lang === 'en' ? 'Server simulation complete.' : 'Simulasi server selesai.'
  );
  return data as SimulationResult;
}

/**
 * Runs simulation according to the user's compute policy:
 * - 'local': always runs in the local browser Web Worker (100% offline-ready).
 * - 'auto': runs locally for small/medium networks (<5,000 assets), automatically offloads
 *           to `/api/simulate` for large networks when online, with seamless local fallback.
 * - 'server': prefers `/api/simulate` and falls back to local Web Worker if offline/busy.
 */
export async function runSimulationWithComputePolicyAsync(
  network: HydraulicNetwork,
  opts?: {
    signal?: AbortSignal;
    onProgress?: (pct: number, label: string) => void;
    lang?: Language;
    computeMode?: SimulationComputeMode;
  }
): Promise<SimulationResult> {
  const lang: Language = opts?.lang ?? 'id';
  const mode = opts?.computeMode ?? getSavedComputeMode();
  const assetCount = countNetworkComputeAssets(network);
  const canTryServer =
    typeof window !== 'undefined' &&
    typeof fetch !== 'undefined' &&
    (typeof navigator === 'undefined' || navigator.onLine !== false);

  const shouldTryServer =
    canTryServer &&
    (mode === 'server' || (mode === 'auto' && assetCount >= AUTO_SERVER_OFFLOAD_ASSET_THRESHOLD));

  if (shouldTryServer) {
    try {
      return await runServerSimulationAsync(network, opts);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      // Genuine hydraulic/EPANET model error from server should surface immediately
      if (err instanceof EpanetSimulationError) {
        throw err;
      }
      // Endpoint unavailable / offline / server busy / timeout -> seamless local Web Worker fallback
      opts?.onProgress?.(
        10,
        lang === 'en'
          ? 'Server unavailable — continuing locally in Web Worker...'
          : 'Server tidak terjangkau — beralih ke Web Worker lokal...'
      );
    }
  }

  return runEpanetWasmSimulationAsync(network, opts);
}
