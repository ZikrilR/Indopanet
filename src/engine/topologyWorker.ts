import { runNetworkReview } from './reviewAndTools';
import { computeConnectivitySubnetworks } from './nodeSnapTopology';
import { HydraulicNetwork } from './types';
import { Language } from '../i18n/translations';

type TopologyWorkerRequest =
  | {
      type: 'review';
      jobId: string;
      network: HydraulicNetwork;
      proximityToleranceMeters: number;
      lang: Language;
    }
  | {
      type: 'connectivity';
      jobId: string;
      network: HydraulicNetwork;
    };

self.onmessage = (event: MessageEvent<TopologyWorkerRequest>) => {
  const msg = event.data;
  if (!msg) return;

  try {
    if (msg.type === 'review') {
      const report = runNetworkReview(msg.network, msg.proximityToleranceMeters, msg.lang);
      self.postMessage({
        type: 'review-done',
        jobId: msg.jobId,
        report,
      });
      return;
    }

    if (msg.type === 'connectivity') {
      const subnetworks = computeConnectivitySubnetworks(msg.network);
      self.postMessage({
        type: 'connectivity-done',
        jobId: msg.jobId,
        subnetworks,
      });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      jobId: msg.jobId,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
