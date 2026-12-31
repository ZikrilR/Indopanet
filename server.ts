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
import {
  getServerSimulationStats,
  runServerSideSimulation,
  ServerSimulationBusyError,
  ServerSimulationTimeoutError,
  ServerSimulationValidationError,
} from './src/services/simulationServer.ts';
import { EpanetSimulationError } from './src/engine/epanetRunnerCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rawPort = Number(process.env.PORT || 3000);
const PORT = Number.isFinite(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 3000;
const MODEL_ID = 'gemini-4-hydrogen';

// Tool definitions, official Indopanet system prompt, and multi-model free API fallback
// are modularized in ./src/services/indopanetAgentServer.ts

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  // Dedicated larger body limit only for large hydraulic networks on /api/simulate
  app.use('/api/simulate', express.json({ limit: '16mb' }));
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const candidates = listConfiguredAgentCandidates();
    res.json({
      ok: true,
      model: candidates[0]?.model ?? MODEL_ID,
      configured: candidates.length > 0,
      candidates,
      simulation: getServerSimulationStats(),
    });
  });

  app.get('/api/simulate/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      ...getServerSimulationStats(),
    });
  });

  const simRateWindowMs = 60_000;
  const simRateLimitMax = 10;
  const simRateBuckets = new Map<string, number[]>();

  app.post('/api/simulate', async (req: Request, res: Response) => {
    // Reject obvious cross-site form posts without custom client header
    const requestedWith = req.headers['x-requested-with'];
    if (requestedWith !== 'Indopanet') {
      res.status(403).json({ error: 'Missing required client header.' });
      return;
    }

    const now = Date.now();
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : '') ||
      req.socket.remoteAddress ||
      'unknown';
    const recent = (simRateBuckets.get(clientIp) || []).filter(
      (ts) => now - ts < simRateWindowMs
    );
    if (recent.length >= simRateLimitMax) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((simRateWindowMs - (now - recent[0])) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: `Too many simulation requests. Please retry in ${retryAfterSec}s.`,
      });
      return;
    }
    recent.push(now);
    simRateBuckets.set(clientIp, recent);
    if (simRateBuckets.size > 500) {
      for (const [ip, hits] of simRateBuckets.entries()) {
        if (hits.every((ts) => now - ts >= simRateWindowMs)) {
          simRateBuckets.delete(ip);
        }
      }
    }

    const body = (req.body || {}) as {
      network?: unknown;
      lang?: unknown;
    };
    const lang: 'id' | 'en' = body.lang === 'en' ? 'en' : 'id';

    try {
      const result = await runServerSideSimulation(body.network, lang);
      res.json(result);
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
  });

  const chatRateWindowMs = 60_000;
  const chatRateLimitMax = 30;
  const chatRateBuckets = new Map<string, number[]>();

  app.post('/api/agent/chat', async (req: Request, res: Response) => {
    if (req.headers['x-requested-with'] !== 'Indopanet') {
      res.status(403).json({ error: 'Missing required client header.' });
      return;
    }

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

  // Dynamic SEO endpoints (robots.txt & sitemap.xml)
  const resolvePublicBaseUrl = (req: Request): string => {
    const envUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
    if (envUrl && /^https?:\/\//i.test(envUrl)) return envUrl;
    const rawProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
    const proto = rawProto === 'https' || rawProto === 'http' ? rawProto : req.protocol || 'https';
    const rawHost =
      (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() ||
      req.get('host')?.trim() ||
      '';
    const host = /^[a-zA-Z0-9.\-:[\]]+$/.test(rawHost) ? rawHost : '';
    return host ? `${proto}://${host}` : '';
  };

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const lines = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
    ];
    if (baseUrl) {
      lines.push('', `Sitemap: ${baseUrl}/sitemap.xml`);
    }
    res.type('text/plain').setHeader('Cache-Control', 'public, max-age=3600').send(lines.join('\n') + '\n');
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const loc = baseUrl ? `${baseUrl}/` : '/';
    const lastmod = new Date().toISOString().slice(0, 10);
    const escapedLoc = loc
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${escapedLoc}</loc>
    <xhtml:link rel="alternate" hreflang="id-ID" href="${escapedLoc}" />
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
    res.type('application/xml').setHeader('Cache-Control', 'public, max-age=3600').send(xml);
  });

  const httpServer = http.createServer(app);

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use((req: Request, res: Response, next) => {
      if (req.path === '/' || req.path === '/sw.js' || req.path.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
      if (req.path === '/' || req.path.endsWith('.html')) {
        res.setHeader('Content-Language', 'id-ID');
      }
      next();
    });
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Content-Language', 'id-ID');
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
