import type { Content } from '@google/genai';
import {
  MissingAgentApiKeyError,
  runIndopanetAgentServerChat,
} from '../../src/services/indopanetAgentServer.ts';
import {
  applyApiSecurityHeaders,
  checkSlidingWindowRateLimit,
  getClientIp,
  getHeaderValue,
  readJsonBody,
  type VercelRequestLike,
  type VercelResponseLike,
} from '../_utils.ts';

const CHAT_RATE_WINDOW_MS = 60_000;
const CHAT_RATE_LIMIT_MAX = 30;
const chatRateBuckets = new Map<string, number[]>();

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
    chatRateBuckets,
    getClientIp(req),
    CHAT_RATE_WINDOW_MS,
    CHAT_RATE_LIMIT_MAX
  );
  if (retryAfter !== null) {
    res.setHeader('Retry-After', String(retryAfter));
    res.status(429).json({
      error: `Too many requests. Please retry in ${retryAfter}s.`,
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, 4_000_000);
  } catch (err) {
    const code = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    res.status(code).json({
      error: code === 413 ? 'Payload exceeds limit.' : 'Invalid JSON request body.',
    });
    return;
  }

  if (
    !Array.isArray(body.contents) ||
    body.contents.length === 0 ||
    !body.contents.every(
      (item) => item !== null && typeof item === 'object' && !Array.isArray(item)
    )
  ) {
    res.status(400).json({ error: 'contents must be a non-empty array of objects' });
    return;
  }

  const lang: 'id' | 'en' = body.lang === 'en' ? 'en' : 'id';
  const rawContext =
    typeof body.workspaceContext === 'string'
      ? body.workspaceContext
      : JSON.stringify(body.workspaceContext ?? {});
  const boundedContext = rawContext.slice(0, 28_000);
  const boundedContents = (body.contents as Content[]).slice(-24);

  try {
    const result = await runIndopanetAgentServerChat({
      contents: boundedContents,
      lang,
      workspaceContext: boundedContext,
    });
    res.status(200).json(result);
  } catch (err: unknown) {
    if (err instanceof MissingAgentApiKeyError) {
      res.status(503).json({
        error: err.message,
        code: err.code,
      });
      return;
    }
    const msg = (err instanceof Error ? err.message : String(err)).slice(0, 320);
    let status = 500;
    if (msg.includes('400') || msg.includes('API_KEY_INVALID')) status = 400;
    else if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) status = 403;
    else if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) status = 429;
    else if (msg.includes('404') || msg.includes('NOT_FOUND')) status = 404;
    res.status(status).json({ error: msg });
  }
}
