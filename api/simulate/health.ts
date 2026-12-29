import { getServerSimulationStats } from '../../src/services/simulationServer.ts';
import {
  applyApiSecurityHeaders,
  type VercelRequestLike,
  type VercelResponseLike,
} from '../_utils.ts';

export default function handler(req: VercelRequestLike, res: VercelResponseLike): void {
  applyApiSecurityHeaders(res);
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.status(200).json({
    ok: true,
    ...getServerSimulationStats(),
  });
}
