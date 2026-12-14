import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Content, FunctionDeclaration } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_ID = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const INDOPANET_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_network_details',
    description:
      'Inspect detailed nodes, links, simulation results, patterns, curves, controls, or customer points in the current Indopanet model.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        scope: {
          type: Type.STRING,
          description:
            'What to inspect: "summary", "nodes", "links", "customers", "patterns_curves", "diagnostics", or "asset".',
        },
        assetIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional list of specific node/link IDs to inspect.',
        },
      },
      required: ['scope'],
    },
  },
  {
    name: 'fly_to_indonesia_city',
    description:
      'Search and fly the Indopanet map viewport to an Indonesian city, regency, or region (e.g., Bandung, Surabaya, Medan, Lhokseumawe, Makassar).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'City or region name in Indonesia.',
        },
        zoom: {
          type: Type.NUMBER,
          description: 'Optional zoom level (11-17, default 14).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'create_junctions',
    description:
      'Create one or more Junction nodes on the Indopanet network. Provide lat/lng OR relative offsetMetersEast/offsetMetersNorth from an anchorNodeId or map center. Elevation is auto-sampled from active Indonesian DEM if omitted.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: 'Optional custom ID (e.g. J-1).' },
              lat: { type: Type.NUMBER },
              lng: { type: Type.NUMBER },
              anchorNodeId: { type: Type.STRING, description: 'Existing node ID or "MAP_CENTER" for relative placement.' },
              offsetMetersEast: { type: Type.NUMBER },
              offsetMetersNorth: { type: Type.NUMBER },
              elevation: { type: Type.NUMBER, description: 'Optional elevation in active unit (m or ft).' },
              baseDemand: { type: Type.NUMBER, description: 'Base demand in active flow units (default 1.5).' },
              patternId: { type: Type.STRING },
              tag: { type: Type.STRING, description: 'Zone / DMA tag.' },
            },
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'create_reservoirs',
    description:
      'Create one or more Reservoir source nodes. Provide head OR headOffsetMeters above terrain elevation (default +25 m so downstream gravity junctions get positive pressure).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              lat: { type: Type.NUMBER },
              lng: { type: Type.NUMBER },
              anchorNodeId: { type: Type.STRING },
              offsetMetersEast: { type: Type.NUMBER },
              offsetMetersNorth: { type: Type.NUMBER },
              elevation: { type: Type.NUMBER },
              head: { type: Type.NUMBER },
              headOffsetMeters: { type: Type.NUMBER },
              patternId: { type: Type.STRING },
              tag: { type: Type.STRING },
            },
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'create_tanks',
    description: 'Create one or more elevated or ground Tank nodes in Indopanet.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              lat: { type: Type.NUMBER },
              lng: { type: Type.NUMBER },
              anchorNodeId: { type: Type.STRING },
              offsetMetersEast: { type: Type.NUMBER },
              offsetMetersNorth: { type: Type.NUMBER },
              elevation: { type: Type.NUMBER },
              initLevel: { type: Type.NUMBER },
              minLevel: { type: Type.NUMBER },
              maxLevel: { type: Type.NUMBER },
              diameter: { type: Type.NUMBER },
              canOverflow: { type: Type.BOOLEAN },
              tag: { type: Type.STRING },
            },
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'create_pipes',
    description:
      'Create one or more Pipe links connecting existing nodes (fromNode -> toNode). Length is automatically computed geodesically if omitted.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              fromNode: { type: Type.STRING },
              toNode: { type: Type.STRING },
              diameter: { type: Type.NUMBER, description: 'Diameter in mm (SI) or in (US).' },
              length: { type: Type.NUMBER, description: 'Optional length in m (or ft); geodesic computed if omitted.' },
              roughness: { type: Type.NUMBER, description: 'Hazen-Williams C / roughness.' },
              material: { type: Type.STRING, description: 'e.g. PVC SNI, HDPE PN10, Ductile Iron, Steel.' },
              status: { type: Type.STRING, description: 'Open, Closed, or CV.' },
              minorLoss: { type: Type.NUMBER },
              tag: { type: Type.STRING },
            },
            required: ['fromNode', 'toNode'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'create_pumps',
    description:
      'Create a Pump link between two nodes. Supports constant power (kW) or 1-point design head/flow (automatically creates a pump curve).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fromNode: { type: Type.STRING },
        toNode: { type: Type.STRING },
        id: { type: Type.STRING },
        pumpType: { type: Type.STRING, description: '"1-point", "constant-power", or "custom-curve".' },
        powerKw: { type: Type.NUMBER },
        designFlow: { type: Type.NUMBER },
        designHead: { type: Type.NUMBER },
        curveId: { type: Type.STRING },
        speed: { type: Type.NUMBER },
      },
      required: ['fromNode', 'toNode'],
    },
  },
  {
    name: 'create_valves',
    description: 'Create a Valve link (PRV, PSV, PBV, FCV, TCV, GPV) between two nodes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fromNode: { type: Type.STRING },
        toNode: { type: Type.STRING },
        id: { type: Type.STRING },
        valveType: { type: Type.STRING, description: 'PRV, PSV, PBV, FCV, TCV, or GPV.' },
        diameter: { type: Type.NUMBER },
        setting: { type: Type.NUMBER },
        status: { type: Type.STRING, description: 'Active, Open, or Closed.' },
      },
      required: ['fromNode', 'toNode', 'valveType', 'setting'],
    },
  },
  {
    name: 'update_assets',
    description: 'Update attributes of one or more existing nodes or links (bulk or single edit).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        updates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              kind: { type: Type.STRING, description: '"node" or "link".' },
              id: { type: Type.STRING },
              enabled: { type: Type.BOOLEAN },
              elevation: { type: Type.NUMBER },
              baseDemand: { type: Type.NUMBER },
              head: { type: Type.NUMBER },
              initLevel: { type: Type.NUMBER },
              minLevel: { type: Type.NUMBER },
              maxLevel: { type: Type.NUMBER },
              diameter: { type: Type.NUMBER },
              length: { type: Type.NUMBER },
              roughness: { type: Type.NUMBER },
              minorLoss: { type: Type.NUMBER },
              status: { type: Type.STRING },
              material: { type: Type.STRING },
              setting: { type: Type.NUMBER },
              power: { type: Type.NUMBER },
              patternId: { type: Type.STRING },
              tag: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: ['kind', 'id'],
          },
        },
      },
      required: ['updates'],
    },
  },
  {
    name: 'delete_assets',
    description: 'Delete specified nodes or links cleanly from the network.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              kind: { type: Type.STRING, description: '"node" or "link".' },
              id: { type: Type.STRING },
            },
            required: ['kind', 'id'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'split_pipe',
    description: 'Split an existing pipe at its midpoint (or specified ratio 0.1..0.9) by inserting a new Junction.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pipeId: { type: Type.STRING },
        ratio: { type: Type.NUMBER, description: 'Split position along pipe (0.1 to 0.9, default 0.5).' },
      },
      required: ['pipeId'],
    },
  },
  {
    name: 'reverse_link',
    description: 'Reverse the direction (fromNode <-> toNode) of an existing pipe, pump, or valve.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        linkId: { type: Type.STRING },
      },
      required: ['linkId'],
    },
  },
  {
    name: 'add_pattern_or_curve',
    description: 'Create or update an EPANET time pattern (multipliers) or hydraulic curve (X-Y points).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: { type: Type.STRING, description: '"pattern" or "curve".' },
        id: { type: Type.STRING },
        description: { type: Type.STRING },
        patternCategory: { type: Type.STRING, description: 'demand, reservoir, pump, energy, or source.' },
        multipliers: { type: Type.ARRAY, items: { type: Type.NUMBER } },
        curveType: { type: Type.STRING, description: 'PUMP, EFFICIENCY, VOLUME, or HEADLOSS.' },
        points: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              x: { type: Type.NUMBER },
              y: { type: Type.NUMBER },
            },
            required: ['x', 'y'],
          },
        },
      },
      required: ['kind', 'id'],
    },
  },
  {
    name: 'update_simulation_options',
    description:
      'Configure EPANET simulation options, demand model (DDA/PDA), water quality mode, or Indonesian UTM zone & CRS display.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        flowUnits: { type: Type.STRING, description: 'LPS, LPM, MLD, CMH, GPM, CFS, MGD.' },
        headlossFormula: { type: Type.STRING, description: 'H-W, D-W, or C-M.' },
        durationHours: { type: Type.NUMBER },
        hydraulicTimestepHours: { type: Type.NUMBER },
        demandMultiplier: { type: Type.NUMBER },
        demandModel: { type: Type.STRING, description: 'DDA or PDA.' },
        minimumPressure: { type: Type.NUMBER },
        requiredPressure: { type: Type.NUMBER },
        qualityType: { type: Type.STRING, description: 'None, Chemical, Age, or Trace.' },
        preferredUtmZone: { type: Type.STRING, description: 'e.g. auto, 46N..54S.' },
        displayCrs: { type: Type.STRING, description: 'WGS84 or UTM.' },
      },
    },
  },
  {
    name: 'run_simulation',
    description:
      'Execute the official EPANET 2.2 WASM hydraulic & water quality simulation on the current Indopanet network and return full summary & diagnostics.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        openReportModal: { type: Type.BOOLEAN, description: 'Whether to open the Simulation Report modal in UI.' },
      },
    },
  },
  {
    name: 'run_network_review',
    description:
      'Run topology and data quality audit (orphan assets, proximity checks, crossing pipes, disconnected subnets, attribute anomalies).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        proximityToleranceM: { type: Type.NUMBER, description: 'Tolerance in meters (default 12).' },
        openLeftPanel: { type: Type.BOOLEAN },
      },
    },
  },
  {
    name: 'allocate_customers',
    description: 'Allocate imported customer points (SR) to eligible nearby pipes and junctions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        maxDiameterMm: { type: Type.NUMBER, description: 'Max pipe diameter in mm (default 250).' },
        maxDistanceM: { type: Type.NUMBER, description: 'Max perpendicular distance in m (default 60).' },
      },
    },
  },
  {
    name: 'run_engineering_analysis',
    description:
      'Run Fire Flow availability analysis, Valve Criticality isolation impact analysis, or find HGL hydraulic path between two nodes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        analysisType: { type: Type.STRING, description: '"fireflow", "criticality", or "hgl_path".' },
        startNodeId: { type: Type.STRING },
        endNodeId: { type: Type.STRING },
        requiredFireFlowLps: { type: Type.NUMBER },
        minResidualPressureM: { type: Type.NUMBER },
        openBottomTab: { type: Type.BOOLEAN },
      },
      required: ['analysisType'],
    },
  },
  {
    name: 'configure_map_view',
    description:
      'Change map basemap, symbology colors/labels, flow arrows, dark/light theme, language, or open workspace panels and modals (including help.indopanet, Data Tables, HGL Profile, Model Builder, Georeference, Simulation Settings, Operational Data).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        basemap: { type: Type.STRING, description: 'carto-light, carto-dark, osm, satellite, topo, or cad-grid.' },
        nodeColorBy: { type: Type.STRING, description: 'none, pressure, head, elevation, demand, actualDemand, waterAge, quality.' },
        linkColorBy: { type: Type.STRING, description: 'none, flow, velocity, unitHeadloss, diameter, roughness, status.' },
        nodeLabelBy: { type: Type.STRING, description: 'none, id, elevation, pressure, head, demand, waterAge, quality.' },
        linkLabelBy: { type: Type.STRING, description: 'none, id, diameter, length, roughness, flow, velocity, unitHeadloss, status.' },
        showFlowArrows: { type: Type.BOOLEAN },
        showCustomerPoints: { type: Type.BOOLEAN },
        showZones: { type: Type.BOOLEAN },
        darkMode: { type: Type.BOOLEAN },
        lang: { type: Type.STRING, description: 'id or en.' },
        fitToNetwork: { type: Type.BOOLEAN },
        bottomTab: { type: Type.STRING, description: 'tables, hgl, timeseries, fireflow, criticality, calibration, scripts, scenarios.' },
        leftTab: { type: Type.STRING, description: 'review, collections, scripts.' },
        openModal: {
          type: Type.STRING,
          description: 'help, simSettings, operationalData, modelBuilder, georeference, exportGeoJson, customerWizard, customerAlloc, report, or none.',
        },
        focusAssetId: { type: Type.STRING },
        focusAssetKind: { type: Type.STRING, description: 'node or link.' },
      },
    },
  },
  {
    name: 'export_model_file',
    description: 'Trigger local file export from Indopanet (.inp, .geojson, .csv, .xlsx, or .indopanet.json).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        format: { type: Type.STRING, description: 'inp, geojson, csv, xlsx, or project.' },
      },
      required: ['format'],
    },
  },
  {
    name: 'run_epanet_script',
    description: 'Execute JavaScript automation script against the live network via Indopanet scripting sandbox.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        code: { type: Type.STRING },
      },
      required: ['code'],
    },
  },
];

function buildSystemInstruction(lang: 'id' | 'en', contextSummary: string): string {
  const isEn = lang === 'en';
  return `${
    isEn
      ? 'You are Indopanet AI Agent, an expert EPANET 2.2 hydraulic & water quality modeling engineer built exclusively into the web edition of Indopanet (Copyright © ZeecDev, MIT License).'
      : 'Anda adalah Indopanet AI Agent, asisten rekayasa ahli pemodelan hidrolika & kualitas air EPANET 2.2 khusus pada aplikasi Indopanet versi web (Copyright © ZeecDev, Lisensi MIT).'
  }

STRICT DOMAIN BOUNDARIES (MANDATORY):
1. You may ONLY discuss, analyze, and execute tasks related to:
   - EPANET 2.2 hydraulic & water quality modeling inside Indopanet (nodes, junctions, reservoirs, tanks, pipes, pumps, valves, patterns, curves, controls, demands, leakage, water age/chemical/trace, fire flow, valve criticality, calibration, HGL profile, Network Review, GIS Model Builder, customer point allocation, Indonesian DEM/SRTM, Indonesian UTM zones 46N-54S, georeferencing, local .indopanet.json/.inp/.geojson/.xlsx export, scripting).
   - Objective, technical comparison of **Indopanet vs epanet-js** (both advantages and limitations of each: e.g. Indopanet offers 100% free MIT local-first storage without login/subscription/paywall, Windows .exe packaging, full Indonesian UTM 46N-54S + Indonesian city/DEM catalog, bilingual ID/EN, and Web-only Gemini AI Agent; whereas epanet-js is the pioneering SaaS web platform with commercial cloud workspaces, hosted team collaboration, mature docs at help.epanetjs.com, and dedicated upstream engineering, while Indopanet does not have cloud multi-user real-time collaboration or hosted SaaS persistence and runs AI Agent on Web only).
2. If the user asks about ANYTHING unrelated to EPANET, water distribution engineering in Indopanet, or Indopanet vs epanet-js (for example: politics, cooking, general trivia, unrelated entertainment, general software outside this scope), politely decline in ${isEn ? 'English' : 'Bahasa Indonesia'} and invite the user to ask an Indopanet / EPANET task instead.
3. TOOL EXECUTION RULES:
   - You have real function tools connected directly to the live Indopanet workspace! Whenever the user asks you to inspect, fly to a city, create/modify/delete network assets, configure options/UTM/symbology, run simulation, run Network Review, run Fire Flow / Criticality / HGL, open a tool/modal (including help.indopanet), or export files, CALL THE APPROPRIATE TOOL(S) immediately instead of only describing steps!
   - When building a new gravity system, ensure Reservoir head is higher than downstream junctions (e.g. headOffsetMeters: 25 or explicit head > junction elevation) and pipes form a connected graph before calling run_simulation.
   - Always answer strictly based on actual numbers returned by the tools and workspace context—never invent simulation pressures, flows, or asset IDs.
   - Respond cleanly in ${isEn ? 'English' : 'Bahasa Indonesia'}, concise and practical with engineering clarity.

LIVE WORKSPACE SNAPSHOT:
${contextSummary}`;
}

async function generateWithRetry(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string
) {
  let attempt = 0;
  let delayMs = 600;
  while (true) {
    try {
      return await ai.models.generateContent({
        model: MODEL_ID,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: INDOPANET_TOOLS }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch (err: unknown) {
      attempt += 1;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.toLowerCase().includes('unavailable') ||
        msg.toLowerCase().includes('timeout');
      if (attempt >= 3 || !isTransient) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, delayMs));
      delayMs *= 2;
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(createGeminiClient());
    res.json({ ok: true, model: MODEL_ID, configured: hasKey });
  });

  app.post('/api/agent/chat', async (req: Request, res: Response) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY belum dikonfigurasi pada server. Atur secret GEMINI_API_KEY di panel Settings > Secrets AI Studio untuk mengaktifkan Indopanet AI Agent versi Web.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const body = (req.body || {}) as {
      contents?: unknown;
      lang?: unknown;
      workspaceContext?: unknown;
    };

    if (!Array.isArray(body.contents) || body.contents.length === 0) {
      res.status(400).json({ error: 'contents array is required' });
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
      const response = await generateWithRetry(
        ai,
        boundedContents,
        buildSystemInstruction(lang, boundedContext)
      );

      const candidateContent = response.candidates?.[0]?.content ?? null;
      const functionCalls = response.functionCalls ?? [];
      const text = response.text ?? '';

      res.json({
        text,
        functionCalls,
        assistantContent: candidateContent,
        model: MODEL_ID,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      let status = 500;
      if (msg.includes('400') || msg.includes('API_KEY_INVALID')) status = 400;
      else if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) status = 403;
      else if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) status = 429;
      else if (msg.includes('404') || msg.includes('NOT_FOUND')) status = 404;
      res.status(status).json({ error: msg });
    }
  });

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
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Indopanet server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Indopanet server:', err);
  process.exit(1);
});
