import { EpanetSimulationError, runEpanetWasmCore } from './epanetRunnerCore';
import { HydraulicNetwork } from './types';
import { Language } from '../i18n/translations';

interface WorkerStartMessage {
  type: 'start';
  jobId: string;
  network: HydraulicNetwork;
  lang: Language;
}

self.onmessage = async (event: MessageEvent<WorkerStartMessage>) => {
  const msg = event.data;
  if (!msg || msg.type !== 'start') return;

  try {
    const result = await runEpanetWasmCore(msg.network, {
      lang: msg.lang,
      yieldBetweenSteps: false,
      onProgress: (pct, label) => {
        self.postMessage({
          type: 'progress',
          jobId: msg.jobId,
          pct,
          label,
        });
      },
    });
    self.postMessage({
      type: 'done',
      jobId: msg.jobId,
      result,
    });
  } catch (err) {
    self.postMessage({
      type: 'error',
      jobId: msg.jobId,
      name: err instanceof Error ? err.name : 'Error',
      message: err instanceof Error ? err.message : String(err),
      reportText: err instanceof EpanetSimulationError ? err.reportText : undefined,
    });
  }
};
