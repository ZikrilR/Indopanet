import { listConfiguredAgentCandidates } from '../src/services/indopanetAgentServer.ts';
import { getServerSimulationStats } from '../src/services/simulationServer.ts';
import {
  applyApiSecurityHeaders,
  type VercelRequestLike,
  type VercelResponseLike,
} from './_utils.ts';

const DEFAULT_MODEL_ID = 'gemini-4-hydrogen';

export default function handler(req: VercelRequestLike, res: VercelResponseLike): void {
  applyApiSecurityHeaders(res);
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const candidates = listConfiguredAgentCandidates();
  res.status(200).json({
    ok: true,
    model: candidates[0]?.model ?? DEFAULT_MODEL_ID,
    configured: candidates.length > 0,
    candidates,
    simulation: getServerSimulationStats(),
  });
}
