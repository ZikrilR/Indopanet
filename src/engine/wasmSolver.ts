import { runEpanetWasmCore } from './epanetRunnerCore';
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
}

function createAbortError(lang: Language): Error {
  const err = new Error(getTranslations(lang).simulation.aborted);
  err.name = 'AbortError';
  return err;
}

/**
 * Runs official OWA EPANET 2.2+ WebAssembly (`epanet-js`) simulation.
 * - In browser: spawns a background Web Worker so the GIS canvas stays 60fps responsive and
 *   clicking Stop Simulation terminates the worker immediately via `worker.terminate()`.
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
    try {
      const worker = new Worker(new URL('./epanetWorker.ts', import.meta.url), {
        type: 'module',
      });
      const jobId = `job_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

      return await new Promise<SimulationResult>((resolve, reject) => {
        let settled = false;

        const cleanup = () => {
          signal?.removeEventListener('abort', handleAbort);
          worker.onmessage = null;
          worker.onerror = null;
        };

        const handleAbort = () => {
          if (settled) return;
          settled = true;
          cleanup();
          try {
            worker.terminate();
          } catch {
            // ignore termination errors
          }
          reject(createAbortError(lang));
        };

        if (signal) {
          signal.addEventListener('abort', handleAbort, { once: true });
        }

        worker.onmessage = (event: MessageEvent<WorkerOutMessage>) => {
          const data = event.data;
          if (!data || data.jobId !== jobId) return;

          if (data.type === 'progress') {
            onProgress?.(data.pct ?? 0, data.label ?? '');
          } else if (data.type === 'done' && data.result) {
            if (settled) return;
            settled = true;
            cleanup();
            try {
              worker.terminate();
            } catch {
              // ignore
            }
            resolve(data.result);
          } else if (data.type === 'error') {
            if (settled) return;
            settled = true;
            cleanup();
            try {
              worker.terminate();
            } catch {
              // ignore
            }
            const err = new Error(data.message || 'EPANET simulation failed');
            err.name = data.name || 'Error';
            reject(err);
          }
        };

        worker.onerror = (ev) => {
          if (settled) return;
          settled = true;
          cleanup();
          try {
            worker.terminate();
          } catch {
            // ignore
          }
          // Fall back cleanly to direct WASM if worker instantiation fails at runtime
          runEpanetWasmCore(network, {
            lang,
            shouldAbort: () => Boolean(signal?.aborted),
            onProgress,
            yieldBetweenSteps: true,
          })
            .then(resolve)
            .catch(() => reject(new Error(ev.message || 'Worker execution failed')));
        };

        worker.postMessage({
          type: 'start',
          jobId,
          network,
          lang,
        });
      });
    } catch {
      // Fall through to direct WASM execution if `new Worker(...)` is blocked in current context
    }
  }

  return runEpanetWasmCore(network, {
    lang,
    shouldAbort: () => Boolean(signal?.aborted),
    onProgress,
    yieldBetweenSteps: typeof window !== 'undefined',
  });
}
