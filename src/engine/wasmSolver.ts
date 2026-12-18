import { EpanetSimulationError, runEpanetWasmCore } from './epanetRunnerCore';
import { HydraulicNetwork, SimulationResult } from './types';
import { getTranslations, Language } from '../i18n/translations';

interface WorkerOutMessage {
  type: 'progress' | 'done' | 'error';
  jobId: string;
  pct?: number;
  label?: string;
  result?: SimulationResult;
  name?: string;
  message?: string;
  reportText?: string;
}

const STALL_TIMEOUT_MS = 30_000;

let sharedWorker: Worker | null = null;
let sharedWorkerBusy = false;

function disposeSharedWorker() {
  if (sharedWorker) {
    try {
      sharedWorker.terminate();
    } catch {
      // ignore termination errors
    }
    sharedWorker = null;
  }
  sharedWorkerBusy = false;
}

function getOrCreateWorker(): Worker {
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL('./epanetWorker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return sharedWorker;
}

function createAbortError(lang: Language): Error {
  const err = new Error(getTranslations(lang).simulation.aborted);
  err.name = 'AbortError';
  return err;
}

function createTimeoutError(lang: Language): Error {
  const err = new Error(
    lang === 'en'
      ? 'EPANET simulation timed out (no progress for 30s). Check network topology, timesteps, or controls.'
      : 'Simulasi EPANET melebihi batas waktu (tidak ada progres 30 detik). Periksa topologi jaringan, durasi/timestep, atau kontrol.'
  );
  err.name = 'TimeoutError';
  return err;
}

/**
 * Strips non-hydraulic UI metadata (raw projected coord maps, bookmarks, libraries, customer points)
 * before sending the network across the Web Worker structured-clone boundary.
 */
function buildLightweightSimPayload(network: HydraulicNetwork): HydraulicNetwork {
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
  };
}

/**
 * Runs official OWA EPANET 2.2+ WebAssembly (`epanet-js`) simulation.
 * - In browser: reuses a warm background Web Worker so the GIS canvas stays responsive and
 *   repeated runs skip WASM cold-start. Aborting, errors, or a 30s stall terminate and recycle the worker.
 * - Fallback if Web Workers are blocked or in Node.js test environments: executes `runEpanetWasmCore` directly.
 */
export async function runEpanetWasmSimulationAsync(
  network: HydraulicNetwork,
  opts?: {
    signal?: AbortSignal;
    onProgress?: (pct: number, label: string) => void;
    lang?: Language;
  }
): Promise<SimulationResult> {
  const signal = opts?.signal;
  const onProgress = opts?.onProgress;
  const lang: Language = opts?.lang ?? 'id';

  if (signal?.aborted) {
    throw createAbortError(lang);
  }

  // Browser Web Worker path
  if (typeof Worker !== 'undefined' && typeof window !== 'undefined') {
    let worker: Worker | null = null;
    let dedicatedWorker = false;
    try {
      if (sharedWorkerBusy) {
        // Another job is still shutting down or running concurrently; isolate in a dedicated worker
        worker = new Worker(new URL('./epanetWorker.ts', import.meta.url), {
          type: 'module',
        });
        dedicatedWorker = true;
      } else {
        worker = getOrCreateWorker();
        sharedWorkerBusy = true;
      }
      const activeWorker = worker;
      const jobId = `job_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
      const payload = buildLightweightSimPayload(network);

      return await new Promise<SimulationResult>((resolve, reject) => {
        let settled = false;
        let stallTimer: ReturnType<typeof setTimeout> | null = null;

        const clearWatchdog = () => {
          if (stallTimer !== null) {
            clearTimeout(stallTimer);
            stallTimer = null;
          }
        };

        const terminateActiveWorker = () => {
          if (dedicatedWorker) {
            try {
              activeWorker.terminate();
            } catch {
              // ignore
            }
          } else if (sharedWorker === activeWorker) {
            disposeSharedWorker();
          }
        };

        const releaseWorkerForReuse = () => {
          if (dedicatedWorker) {
            try {
              activeWorker.terminate();
            } catch {
              // ignore
            }
          } else if (sharedWorker === activeWorker) {
            sharedWorkerBusy = false;
          }
        };

        const cleanup = () => {
          clearWatchdog();
          signal?.removeEventListener('abort', handleAbort);
          activeWorker.onmessage = null;
          activeWorker.onerror = null;
        };

        const resetWatchdog = () => {
          clearWatchdog();
          stallTimer = setTimeout(() => {
            if (settled) return;
            settled = true;
            cleanup();
            terminateActiveWorker();
            reject(createTimeoutError(lang));
          }, STALL_TIMEOUT_MS);
        };

        const handleAbort = () => {
          if (settled) return;
          settled = true;
          cleanup();
          terminateActiveWorker();
          reject(createAbortError(lang));
        };

        if (signal) {
          signal.addEventListener('abort', handleAbort, { once: true });
        }

        activeWorker.onmessage = (event: MessageEvent<WorkerOutMessage>) => {
          const data = event.data;
          if (!data || data.jobId !== jobId) return;

          if (data.type === 'progress') {
            resetWatchdog();
            onProgress?.(data.pct ?? 0, data.label ?? '');
          } else if (data.type === 'done' && data.result) {
            if (settled) return;
            settled = true;
            cleanup();
            releaseWorkerForReuse();
            resolve(data.result);
          } else if (data.type === 'error') {
            if (settled) return;
            settled = true;
            cleanup();
            // Recycle worker after any WASM error to guarantee clean Emscripten heap on next run
            terminateActiveWorker();
            const err = data.reportText
              ? new EpanetSimulationError(data.message || 'EPANET simulation failed', data.reportText)
              : new Error(data.message || 'EPANET simulation failed');
            if (!data.reportText) {
              err.name = data.name || 'Error';
            }
            reject(err);
          }
        };

        activeWorker.onerror = (ev) => {
          if (settled) return;
          settled = true;
          cleanup();
          terminateActiveWorker();
          // Fall back cleanly to direct WASM if worker instantiation fails at runtime
          runEpanetWasmCore(payload, {
            lang,
            shouldAbort: () => Boolean(signal?.aborted),
            onProgress,
            yieldBetweenSteps: true,
          })
            .then(resolve)
            .catch(() => reject(new Error(ev.message || 'Worker execution failed')));
        };

        resetWatchdog();
        activeWorker.postMessage({
          type: 'start',
          jobId,
          network: payload,
          lang,
        });
      });
    } catch (err) {
      if (dedicatedWorker && worker) {
        try {
          worker.terminate();
        } catch {
          // ignore
        }
      } else if (sharedWorker === worker) {
        disposeSharedWorker();
      }
      // Re-throw genuine simulation/abort/timeout errors instead of swallowing them into a second run
      if (
        err instanceof EpanetSimulationError ||
        (err instanceof Error &&
          (err.name === 'AbortError' ||
            err.name === 'TimeoutError' ||
            err.message.includes('EPANET') ||
            err.message.includes('Error ')))
      ) {
        throw err;
      }
      // Otherwise fall through to direct WASM execution if `new Worker(...)` is blocked in current context
    }
  }

  return runEpanetWasmCore(network, {
    lang,
    shouldAbort: () => Boolean(signal?.aborted),
    onProgress,
    yieldBetweenSteps: typeof window !== 'undefined',
  });
}
