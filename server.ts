import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import type { Content } from '@google/genai';
import {
  listConfiguredAgentCandidates,
  MissingAgentApiKeyError,
  runIndopanetAgentServerChat,
} from './src/services/indopanetAgentServer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_ID = 'gemini-4-hydrogen';

// Tool definitions, official Indopanet system prompt, and multi-model free API fallback
// are modularized in ./src/services/indopanetAgentServer.ts

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const candidates = listConfiguredAgentCandidates();
    res.json({
      ok: true,
      model: candidates[0]?.model ?? MODEL_ID,
      configured: candidates.length > 0,
      candidates,
    });
  });

  const chatRateWindowMs = 60_000;
  const chatRateLimitMax = 30;
  const chatRateBuckets = new Map<string, number[]>();

  app.post('/api/agent/chat', async (req: Request, res: Response) => {
    const now = Date.now();
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : '') ||
      req.socket.remoteAddress ||
      'unknown';
    const recent = (chatRateBuckets.get(clientIp) || []).filter(
      (ts) => now - ts < chatRateWindowMs
    );
    if (recent.length >= chatRateLimitMax) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((chatRateWindowMs - (now - recent[0])) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many requests. Please retry in ${retryAfterSec}s.`,
      });
      return;
    }
    recent.push(now);
    chatRateBuckets.set(clientIp, recent);
    if (chatRateBuckets.size > 500) {
      for (const [ip, hits] of chatRateBuckets.entries()) {
        if (hits.every((ts) => now - ts >= chatRateWindowMs)) {
          chatRateBuckets.delete(ip);
        }
      }
    }

    const body = (req.body || {}) as {
      contents?: unknown;
      lang?: unknown;
      workspaceContext?: unknown;
    };

    if (
      !Array.isArray(body.contents) ||
      body.contents.length === 0 ||
      !body.contents.every((item) => item !== null && typeof item === 'object' && !Array.isArray(item))
    ) {
      res.status(400).json({ error: 'contents must be a non-empty array of objects' });
      return;
    }

    const lang: 'id' | 'en' = body.lang === 'en' ? 'en' : 'id';
    const rawContext =
      typeof body.workspaceContext === 'string'
        ? body.workspaceContext
        : JSON.stringify(body.workspaceContext ?? {});
    const boundedContext = rawContext.slice(0, 28000);
    const boundedContents = (body.contents as Content[]).slice(-24);

    try {
      const result = await runIndopanetAgentServerChat({
        contents: boundedContents,
        lang,
        workspaceContext: boundedContext,
      });
      res.json(result);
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
  });

  const httpServer = http.createServer(app);

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const viteModule = await import('vite');
    const vite = await viteModule.createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use((req: Request, res: Response, next) => {
      if (
        req.path === '/' ||
        req.path === '/sw.js' ||
        req.path.endsWith('.html')
      ) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      } else if (req.path.startsWith('/src/')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
      next();
    });
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Indopanet server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Indopanet server:', err);
  process.exit(1);
});
