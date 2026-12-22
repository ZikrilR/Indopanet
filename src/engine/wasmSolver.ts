import {
  cloneNetworkForSandbox,
  DEFAULT_BATCH_RECYCLE_THRESHOLD,
  EpanetSimulationError,
  getWasmWorkspaceStats,
  runEpanetWasmCore,
  runSandboxBatchCore,
  SandboxBatchItem,
  SandboxBatchItemResult,
} from './epanetRunnerCore';
import { HydraulicNetwork, SimulationResult } from './types';
import { getTranslations, Language } from '../i18n/translations';

interface WorkerOutMessage {
  type: 'progress' | 'done' | 'batch-progress' | 'batch-done' | 'error';
  jobId: string;
  pct?: number;
  label?: string;
  completed?: number;
  total?: number;
  currentId?: string;
  result?: SimulationResult;
  results?: SandboxBatchItemResult[];
  name?: string;
  message?: string;
  reportText?: string;
}

const STALL_TIMEOUT_MS = 30_000;
const SANDBOX_IDLE_DISPOSE_MS = 60_000;

let sharedWorker: Worker | null = null;
let sharedWorkerBusy = false;

let sandboxWorker: Worker | null = null;
let sandboxRunCount = 0;
let sandboxIdleTimer: ReturnType<typeof setTimeout> | null = null;
let sandboxQueue: Promise<void> = Promise.resolve();
let sandboxBusy = false;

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

function clearSandboxIdleTimer() {
  if (sandboxIdleTimer !== null) {
    clearTimeout(sandboxIdleTimer);
    sandboxIdleTimer = null;
  }
}

export function disposeSandboxWorker(): void {
  clearSandboxIdleTimer();
  if (sandboxWorker) {
    try {
      sandboxWorker.terminate();
    } catch {
      // ignore termination errors
    }
    sandboxWorker = null;
  }
  sandboxRunCount = 0;
  sandboxBusy = false;
}

function scheduleSandboxIdleDispose() {
  clearSandboxIdleTimer();
  if (typeof setTimeout === 'undefined') return;
  sandboxIdleTimer = setTimeout(() => {
    if (!sandboxBusy) {
      disposeSandboxWorker();
    }
  }, SANDBOX_IDLE_DISPOSE_MS);
}

function getOrCreateWorker(): Worker {
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL('./epanetWorker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return sharedWorker;
}

function getOrCreateSandboxWorker(): Worker {
  clearSandboxIdleTimer();
  if (sandboxWorker && sandboxRunCount >= DEFAULT_BATCH_RECYCLE_THRESHOLD) {
    disposeSandboxWorker();
  }
  if (!sandboxWorker) {
    sandboxWorker = new Worker(new URL('./epanetWorker.ts', import.meta.url), {
      type: 'module',
    });
    sandboxRunCount = 0;
  }
  return sandboxWorker;
}

export function getSolverPoolDiagnostics(): {
  hasPrimaryWorker: boolean;
  primaryBusy: boolean;
  hasSandboxWorker: boolean;
  sandboxBusy: boolean;
  sandboxRunCount: number;
  inProcessWasmStats: ReturnType<typeof getWasmWorkspaceStats>;
} {
  return {
    hasPrimaryWorker: Boolean(sharedWorker),
    primaryBusy: sharedWorkerBusy,
    hasSandboxWorker: Boolean(sandboxWorker),
    sandboxBusy,
    sandboxRunCount,
    inProcessWasmStats: getWasmWorkspaceStats(),
  };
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
 * Strips non-hydraulic UI metadata (raw projected coord maps, bookmarks, libraries)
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
    demandScenarios: network.demandScenarios,
  };
}

/**
 * Runs official OWA EPANET 2.2+ WebAssembly simulation on the primary interactive worker.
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
          activeWorker.onmessageerror = null;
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

        activeWorker.onmessageerror = () => {
          if (settled) return;
          settled = true;
          cleanup();
          terminateActiveWorker();
          reject(new Error('Worker message serialization failed'));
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
            .catch((fbErr) =>
              reject(fbErr instanceof Error ? fbErr : new Error(ev.message || 'Worker execution failed'))
            );
        };

        resetWatchdog();
        activeWorker.postMessage({
          type: 'start',
          jobId,
          network: payload,
          lang,
          recycleAfterRuns: DEFAULT_BATCH_RECYCLE_THRESHOLD,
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
    }
  }

  return runEpanetWasmCore(network, {
    lang,
    shouldAbort: () => Boolean(signal?.aborted),
    onProgress,
    yieldBetweenSteps: typeof window !== 'undefined',
    recycleAfterRuns: DEFAULT_BATCH_RECYCLE_THRESHOLD,
  });
}

function enqueueSandboxTask<T>(task: () => Promise<T>): Promise<T> {
  const next = sandboxQueue.then(task, task);
  sandboxQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

/**
 * Executes an isolated What-If / Calibration / AI Crisis simulation inside the dedicated
 * Sandbox Worker Pool so background evaluations never block or corrupt the primary simulation worker.
 */
export async function runSandboxSimulationAsync(
  network: HydraulicNetwork,
  opts?: {
    signal?: AbortSignal;
    onProgress?: (pct: number, label: string) => void;
    lang?: Language;
  }
): Promise<SimulationResult> {
  const lang: Language = opts?.lang ?? 'id';
  const signal = opts?.signal;
  if (signal?.aborted) {
    throw createAbortError(lang);
  }

  const sandboxCopy = cloneNetworkForSandbox(network);

  return enqueueSandboxTask(async () => {
    if (signal?.aborted) {
      throw createAbortError(lang);
    }

    if (typeof Worker !== 'undefined' && typeof window !== 'undefined') {
      try {
        const activeWorker = getOrCreateSandboxWorker();
        sandboxBusy = true;
        const jobId = `sbx_${Date.now()}_${Math.floor(Math.random() * 100000)}`;

        return await new Promise<SimulationResult>((resolve, reject) => {
          let settled = false;
          let stallTimer: ReturnType<typeof setTimeout> | null = null;

          const clearWatchdog = () => {
            if (stallTimer !== null) {
              clearTimeout(stallTimer);
              stallTimer = null;
            }
          };

          const cleanup = () => {
            clearWatchdog();
            signal?.removeEventListener('abort', handleAbort);
            activeWorker.onmessage = null;
            activeWorker.onmessageerror = null;
            activeWorker.onerror = null;
            sandboxBusy = false;
          };

          const resetWatchdog = () => {
            clearWatchdog();
            stallTimer = setTimeout(() => {
              if (settled) return;
              settled = true;
              cleanup();
              disposeSandboxWorker();
              reject(createTimeoutError(lang));
            }, STALL_TIMEOUT_MS);
          };

          const handleAbort = () => {
            if (settled) return;
            settled = true;
            cleanup();
            disposeSandboxWorker();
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
              opts?.onProgress?.(data.pct ?? 0, data.label ?? '');
            } else if (data.type === 'done' && data.result) {
              if (settled) return;
              settled = true;
              sandboxRunCount += 1;
              cleanup();
              if (sandboxRunCount >= DEFAULT_BATCH_RECYCLE_THRESHOLD) {
                disposeSandboxWorker();
              } else {
                scheduleSandboxIdleDispose();
              }
              resolve(data.result);
            } else if (data.type === 'error') {
              if (settled) return;
              settled = true;
              cleanup();
              disposeSandboxWorker();
              const err = data.reportText
                ? new EpanetSimulationError(
                    data.message || 'EPANET sandbox simulation failed',
                    data.reportText
                  )
                : new Error(data.message || 'EPANET sandbox simulation failed');
              if (!data.reportText) err.name = data.name || 'Error';
              reject(err);
            }
          };

          activeWorker.onmessageerror = () => {
            if (settled) return;
            settled = true;
            cleanup();
            disposeSandboxWorker();
            reject(new Error('Sandbox worker message serialization failed'));
          };

          activeWorker.onerror = () => {
            if (settled) return;
            settled = true;
            cleanup();
            disposeSandboxWorker();
            runEpanetWasmCore(sandboxCopy, {
              lang,
              shouldAbort: () => Boolean(signal?.aborted),
              onProgress: opts?.onProgress,
              yieldBetweenSteps: true,
              recycleAfterRuns: DEFAULT_BATCH_RECYCLE_THRESHOLD,
            })
              .then(resolve)
              .catch(reject);
          };

          resetWatchdog();
          activeWorker.postMessage({
            type: 'start',
            jobId,
            network: sandboxCopy,
            lang,
            recycleAfterRuns: DEFAULT_BATCH_RECYCLE_THRESHOLD,
          });
        });
      } catch (err) {
        disposeSandboxWorker();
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
      }
    }

    return runEpanetWasmCore(sandboxCopy, {
      lang,
      shouldAbort: () => Boolean(signal?.aborted),
      onProgress: opts?.onProgress,
      yieldBetweenSteps: typeof window !== 'undefined',
      recycleAfterRuns: DEFAULT_BATCH_RECYCLE_THRESHOLD,
    });
  });
}

/**
 * Executes a batch of variant networks in a single dedicated Sandbox Worker round-trip
 * with automatic periodic WASM workspace recycling every 25 runs.
 */
export async function runSandboxBatchAsync(
  items: SandboxBatchItem[],
  opts?: {
    signal?: AbortSignal;
    onProgress?: (completed: number, total: number, currentId: string) => void;
    lang?: Language;
    recycleEveryRuns?: number;
  }
): Promise<SandboxBatchItemResult[]> {
  const lang: Language = opts?.lang ?? 'id';
  const signal = opts?.signal;
  if (signal?.aborted) {
    throw createAbortError(lang);
  }
  if (items.length === 0) return [];

  const clonedItems: SandboxBatchItem[] = items.map((it) => ({
    id: it.id,
    network: cloneNetworkForSandbox(it.network),
  }));
  const recycleEveryRuns = Math.max(
    1,
    opts?.recycleEveryRuns ?? DEFAULT_BATCH_RECYCLE_THRESHOLD
  );

  return enqueueSandboxTask(async () => {
    if (signal?.aborted) {
      throw createAbortError(lang);
    }

    if (typeof Worker !== 'undefined' && typeof window !== 'undefined') {
      try {
        const activeWorker = getOrCreateSandboxWorker();
        sandboxBusy = true;
        const jobId = `sbx_batch_${Date.now()}_${Math.floor(Math.random() * 100000)}`;

        return await new Promise<SandboxBatchItemResult[]>((resolve, reject) => {
          let settled = false;
          let stallTimer: ReturnType<typeof setTimeout> | null = null;

          const clearWatchdog = () => {
            if (stallTimer !== null) {
              clearTimeout(stallTimer);
              stallTimer = null;
            }
          };

          const cleanup = () => {
            clearWatchdog();
            signal?.removeEventListener('abort', handleAbort);
            activeWorker.onmessage = null;
            activeWorker.onmessageerror = null;
            activeWorker.onerror = null;
            sandboxBusy = false;
          };

          const resetWatchdog = () => {
            clearWatchdog();
            stallTimer = setTimeout(() => {
              if (settled) return;
              settled = true;
              cleanup();
              disposeSandboxWorker();
              reject(createTimeoutError(lang));
            }, STALL_TIMEOUT_MS);
          };

          const handleAbort = () => {
            if (settled) return;
            settled = true;
            try {
              activeWorker.postMessage({ type: 'cancel', jobId });
            } catch {
              // ignore
            }
            cleanup();
            disposeSandboxWorker();
            reject(createAbortError(lang));
          };

          if (signal) {
            signal.addEventListener('abort', handleAbort, { once: true });
          }

          activeWorker.onmessage = (event: MessageEvent<WorkerOutMessage>) => {
            const data = event.data;
            if (!data || data.jobId !== jobId) return;

            if (data.type === 'batch-progress') {
              resetWatchdog();
              opts?.onProgress?.(data.completed ?? 0, data.total ?? clonedItems.length, data.currentId ?? '');
            } else if (data.type === 'batch-done' && data.results) {
              if (settled) return;
              settled = true;
              sandboxRunCount += clonedItems.length;
              cleanup();
              if (sandboxRunCount >= DEFAULT_BATCH_RECYCLE_THRESHOLD) {
                disposeSandboxWorker();
              } else {
                scheduleSandboxIdleDispose();
              }
              resolve(data.results);
            } else if (data.type === 'error') {
              if (settled) return;
              settled = true;
              cleanup();
              disposeSandboxWorker();
              const err = new Error(data.message || 'EPANET sandbox batch failed');
              err.name = data.name || 'Error';
              reject(err);
            }
          };

          activeWorker.onmessageerror = () => {
            if (settled) return;
            settled = true;
            cleanup();
            disposeSandboxWorker();
            reject(new Error('Sandbox batch worker message serialization failed'));
          };

          activeWorker.onerror = () => {
            if (settled) return;
            settled = true;
            cleanup();
            disposeSandboxWorker();
            runSandboxBatchCore(clonedItems, {
              lang,
              recycleEveryRuns,
              shouldAbort: () => Boolean(signal?.aborted),
              onItemComplete: opts?.onProgress,
            })
              .then(resolve)
              .catch(reject);
          };

          resetWatchdog();
          activeWorker.postMessage({
            type: 'start-batch',
            jobId,
            items: clonedItems,
            lang,
            recycleEveryRuns,
          });
        });
      } catch (err) {
        disposeSandboxWorker();
        if (
          err instanceof Error &&
          (err.name === 'AbortError' || err.name === 'TimeoutError')
        ) {
          throw err;
        }
      }
    }

    return runSandboxBatchCore(clonedItems, {
      lang,
      recycleEveryRuns,
      shouldAbort: () => Boolean(signal?.aborted),
      onItemComplete: opts?.onProgress,
    });
  });
}
