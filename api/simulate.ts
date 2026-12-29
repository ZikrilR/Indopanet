import { EpanetSimulationError } from '../src/engine/epanetRunnerCore.ts';
import {
  runServerSideSimulation,
  ServerSimulationBusyError,
  ServerSimulationTimeoutError,
  ServerSimulationValidationError,
} from '../src/services/simulationServer.ts';
import {
  applyApiSecurityHeaders,
  checkSlidingWindowRateLimit,
  getClientIp,
  getHeaderValue,
  readJsonBody,
  type VercelRequestLike,
  type VercelResponseLike,
} from './_utils.ts';

const SIM_RATE_WINDOW_MS = 60_000;
const SIM_RATE_LIMIT_MAX = 10;
const simRateBuckets = new Map<string, number[]>();

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
): Promise<void> {
  applyApiSecurityHeaders(res);

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (getHeaderValue(req.headers, 'x-requested-with') !== 'Indopanet') {
    res.status(403).json({ error: 'Missing required client header.' });
    return;
  }

  const retryAfter = checkSlidingWindowRateLimit(
    simRateBuckets,
    getClientIp(req),
    SIM_RATE_WINDOW_MS,
    SIM_RATE_LIMIT_MAX
  );
  if (retryAfter !== null) {
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({
      error: `Too many simulation requests. Please retry in ${retryAfter}s.`,
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, 4_500_000);
  } catch (err) {
    const code = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    res.status(code).json({
      error: code === 413 ? 'Simulation payload exceeds limit.' : 'Invalid JSON request body.',
    });
    return;
  }

  const lang: 'id' | 'en' = body.lang === 'en' ? 'en' : 'id';

  try {
    const result = await runServerSideSimulation(body.network, lang);
    res.status(200).json(result);
  } catch (err: unknown) {
    if (err instanceof ServerSimulationValidationError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (err instanceof ServerSimulationBusyError) {
      res.status(err.status).json({ error: err.message, code: 'SERVER_BUSY' });
      return;
    }
    if (err instanceof ServerSimulationTimeoutError) {
      res.status(err.status).json({ error: err.message, code: 'SERVER_TIMEOUT' });
      return;
    }
    if (err instanceof EpanetSimulationError) {
      res.status(422).json({
        error: err.message.slice(0, 480),
        code: 'EPANET_SIM_ERROR',
        reportText: err.reportText ? err.reportText.slice(0, 40_000) : undefined,
      });
      return;
    }
    const msg = (err instanceof Error ? err.message : String(err)).slice(0, 320);
    res.status(500).json({ error: msg });
  }
}
