import type { IncomingMessage } from 'node:http';

export interface VercelRequestLike extends Partial<IncomingMessage> {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: IncomingMessage['socket'];
}

export interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end?: (chunk?: string) => void;
}

export function applyApiSecurityHeaders(res: VercelResponseLike): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
}

export function getHeaderValue(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) return String(direct[0] ?? '').trim();
  return typeof direct === 'string' ? direct.trim() : '';
}

export function getClientIp(req: VercelRequestLike): string {
  const forwarded = getHeaderValue(req.headers, 'x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim() || 'unknown';
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function checkSlidingWindowRateLimit(
  buckets: Map<string, number[]>,
  clientIp: string,
  windowMs: number,
  maxRequests: number
): number | null {
  const now = Date.now();
  const recent = (buckets.get(clientIp) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    return Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
  }
  recent.push(now);
  buckets.set(clientIp, recent);
  if (buckets.size > 500) {
    for (const [ip, hits] of buckets.entries()) {
      if (hits.every((ts) => now - ts >= windowMs)) {
        buckets.delete(ip);
      }
    }
  }
  return null;
}

export async function readJsonBody(
  req: VercelRequestLike,
  maxBytes: number
): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        throw new Error('PAYLOAD_TOO_LARGE');
      }
      const parsed = JSON.parse(req.body || '{}') as unknown;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    }
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      return req.body as Record<string, unknown>;
    }
    return {};
  }

  if (typeof req.on !== 'function') return {};

  const chunks: Buffer[] = [];
  let total = 0;
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    req.on?.('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        settled = true;
        chunks.length = 0;
        req.destroy?.();
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(buf);
    });
    req.on?.('end', () => {
      if (settled) return;
      settled = true;
      resolve();
    });
    req.on?.('error', (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  const parsed = JSON.parse(raw) as unknown;
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}
