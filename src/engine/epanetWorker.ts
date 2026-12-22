import {
  DEFAULT_BATCH_RECYCLE_THRESHOLD,
  EpanetSimulationError,
  runEpanetWasmCore,
  runSandboxBatchCore,
  SandboxBatchItem,
} from './epanetRunnerCore';
import { HydraulicNetwork } from './types';
import { Language } from '../i18n/translations';

type WorkerIncomingMessage =
  | {
      type: 'start';
      jobId: string;
      network: HydraulicNetwork;
      lang: Language;
      recycleAfterRuns?: number;
    }
  | {
      type: 'start-batch';
      jobId: string;
      items: SandboxBatchItem[];
      lang: Language;
      recycleEveryRuns?: number;
    }
  | {
      type: 'cancel';
      jobId: string;
    };

const cancelledJobs = new Set<string>();

self.onmessage = async (event: MessageEvent<WorkerIncomingMessage>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'cancel') {
    cancelledJobs.add(msg.jobId);
    return;
  }

  if (msg.type === 'start') {
    try {
      const result = await runEpanetWasmCore(msg.network, {
        lang: msg.lang,
        yieldBetweenSteps: false,
        recycleAfterRuns: msg.recycleAfterRuns ?? DEFAULT_BATCH_RECYCLE_THRESHOLD,
        shouldAbort: () => cancelledJobs.has(msg.jobId),
        onProgress: (pct, label) => {
          self.postMessage({
            type: 'progress',
            jobId: msg.jobId,
            pct,
            label,
          });
        },
      });
      cancelledJobs.delete(msg.jobId);
      self.postMessage({
        type: 'done',
        jobId: msg.jobId,
        result,
      });
    } catch (err) {
      cancelledJobs.delete(msg.jobId);
      self.postMessage({
        type: 'error',
        jobId: msg.jobId,
        name: err instanceof Error ? err.name : 'Error',
        message: err instanceof Error ? err.message : String(err),
        reportText: err instanceof EpanetSimulationError ? err.reportText : undefined,
      });
    }
    return;
  }

  if (msg.type === 'start-batch') {
    try {
      const results = await runSandboxBatchCore(msg.items, {
        lang: msg.lang,
        recycleEveryRuns: msg.recycleEveryRuns ?? DEFAULT_BATCH_RECYCLE_THRESHOLD,
        shouldAbort: () => cancelledJobs.has(msg.jobId),
        onItemComplete: (completed, total, id) => {
          self.postMessage({
            type: 'batch-progress',
            jobId: msg.jobId,
            completed,
            total,
            currentId: id,
            pct: Math.round((completed / Math.max(1, total)) * 100),
            label: `${completed}/${total} (${id})`,
          });
        },
      });
      cancelledJobs.delete(msg.jobId);
      self.postMessage({
        type: 'batch-done',
        jobId: msg.jobId,
        results,
      });
    } catch (err) {
      cancelledJobs.delete(msg.jobId);
      self.postMessage({
        type: 'error',
        jobId: msg.jobId,
        name: err instanceof Error ? err.name : 'Error',
        message: err instanceof Error ? err.message : String(err),
        reportText: err instanceof EpanetSimulationError ? err.reportText : undefined,
      });
    }
  }
};
