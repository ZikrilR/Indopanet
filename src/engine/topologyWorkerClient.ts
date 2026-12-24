import { runNetworkReview } from './reviewAndTools';
import { computeConnectivitySubnetworks, ConnectivitySubnetwork } from './nodeSnapTopology';
import { HydraulicNetwork, NetworkReviewReport } from './types';
import { Language } from '../i18n/translations';

type WorkerResponse =
  | { type: 'review-done'; jobId: string; report: NetworkReviewReport }
  | { type: 'connectivity-done'; jobId: string; subnetworks: ConnectivitySubnetwork[] }
  | { type: 'error'; jobId: string; message: string };

const WORKER_TIMEOUT_MS = 20_000;
const WORKER_IDLE_DISPOSE_MS = 60_000;

let topologyWorker: Worker | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let pendingCount = 0;

interface PendingEntry {
  resolve: (value: WorkerResponse) => void;
  reject: (reason?: unknown) => void;
  timer: ReturnType<typeof setTimeout>;
}

const pendingJobs = new Map<string, PendingEntry>();

function clearIdleTimer() {
  if (idleTimer !== null) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
}

export function disposeTopologyWorker(): void {
  clearIdleTimer();
  if (topologyWorker) {
    try {
      topologyWorker.terminate();
    } catch {
      // ignore termination errors
    }
    topologyWorker = null;
  }
  for (const [, entry] of pendingJobs) {
    clearTimeout(entry.timer);
    entry.reject(new Error('Topology worker terminated'));
  }
  pendingJobs.clear();
  pendingCount = 0;
}

function scheduleIdleDispose() {
  clearIdleTimer();
  if (typeof setTimeout === 'undefined') return;
  idleTimer = setTimeout(() => {
    if (pendingCount === 0) {
      disposeTopologyWorker();
    }
  }, WORKER_IDLE_DISPOSE_MS);
}

function getOrCreateTopologyWorker(): Worker {
  clearIdleTimer();
  if (!topologyWorker) {
    const w = new Worker(new URL('./topologyWorker.ts', import.meta.url), {
      type: 'module',
    });
    w.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      if (!data || !data.jobId) return;
      const entry = pendingJobs.get(data.jobId);
      if (!entry) return;
      pendingJobs.delete(data.jobId);
      pendingCount = Math.max(0, pendingCount - 1);
      clearTimeout(entry.timer);
      if (data.type === 'error') {
        entry.reject(new Error(data.message || 'Topology worker failed'));
      } else {
        entry.resolve(data);
      }
      if (pendingCount === 0) scheduleIdleDispose();
    };
    w.onerror = () => {
      disposeTopologyWorker();
    };
    w.onmessageerror = () => {
      disposeTopologyWorker();
    };
    topologyWorker = w;
  }
  return topologyWorker;
}

function buildLightweightTopologyPayload(network: HydraulicNetwork): HydraulicNetwork {
  return {
    id: network.id,
    name: network.name,
    description: network.description,
    nodes: network.nodes,
    links: network.links,
    patterns: {},
    curves: {},
    controls: [],
    options: network.options,
    customerPoints: network.customerPoints,
  };
}

/**
 * Runs network review (orphan assets, RBush proximity checks, RBush crossing-pipe checks,
 * connectivity trace, attribute validation) in a dedicated background Web Worker.
 * Falls back cleanly to direct execution in Node.js or restricted environments.
 */
export async function runNetworkReviewAsync(
  network: HydraulicNetwork,
  proximityToleranceMeters = 12,
  lang: Language = 'id'
): Promise<NetworkReviewReport> {
  if (typeof Worker === 'undefined' || typeof window === 'undefined') {
    return runNetworkReview(network, proximityToleranceMeters, lang);
  }

  try {
    const worker = getOrCreateTopologyWorker();
    const jobId = `rev_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const payload = buildLightweightTopologyPayload(network);

    const response = await new Promise<WorkerResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingJobs.delete(jobId);
        pendingCount = Math.max(0, pendingCount - 1);
        reject(new Error('Topology review worker timed out'));
      }, WORKER_TIMEOUT_MS);

      pendingJobs.set(jobId, { resolve, reject, timer });
      pendingCount += 1;
      try {
        worker.postMessage({
          type: 'review',
          jobId,
          network: payload,
          proximityToleranceMeters,
          lang,
        });
      } catch (postErr) {
        clearTimeout(timer);
        pendingJobs.delete(jobId);
        pendingCount = Math.max(0, pendingCount - 1);
        reject(postErr);
      }
    });

    if (response.type === 'review-done') {
      return response.report;
    }
  } catch {
    // Graceful fallback keeps review usable if worker serialization fails or is blocked
  }

  return runNetworkReview(network, proximityToleranceMeters, lang);
}

/**
 * Computes connected hydraulic subnetworks inside the dedicated Topology Web Worker.
 */
export async function computeConnectivitySubnetworksAsync(
  network: HydraulicNetwork
): Promise<ConnectivitySubnetwork[]> {
  if (typeof Worker === 'undefined' || typeof window === 'undefined') {
    return computeConnectivitySubnetworks(network);
  }

  try {
    const worker = getOrCreateTopologyWorker();
    const jobId = `conn_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const payload = buildLightweightTopologyPayload(network);

    const response = await new Promise<WorkerResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingJobs.delete(jobId);
        pendingCount = Math.max(0, pendingCount - 1);
        reject(new Error('Connectivity worker timed out'));
      }, WORKER_TIMEOUT_MS);

      pendingJobs.set(jobId, { resolve, reject, timer });
      pendingCount += 1;
      try {
        worker.postMessage({
          type: 'connectivity',
          jobId,
          network: payload,
        });
      } catch (postErr) {
        clearTimeout(timer);
        pendingJobs.delete(jobId);
        pendingCount = Math.max(0, pendingCount - 1);
        reject(postErr);
      }
    });

    if (response.type === 'connectivity-done') {
      return response.subnetworks;
    }
  } catch {
    // Fallback to main thread
  }

  return computeConnectivitySubnetworks(network);
}
