import {
  BasemapStyle,
  ColorRampId,
  HydraulicNetwork,
  LinkColorBy,
  LinkLabelBy,
  NodeColorBy,
  NodeLabelBy,
  NodeSizeMode,
  SymbologyPaletteMode,
  SymbologyRangeMode,
  TimestepResult,
} from '../engine/types';
import {
  buildLegendSection,
  buildPrintHeatmapLayer,
  computeGridTicks,
  computeNetworkGeoBounds,
  computePrintHydraulicSummary,
  computeSheetLayoutMm,
  createProjectedMapWindow,
  formatScaleRatio,
  GeoBounds,
  getLinkMetricValue,
  getMetricDisplayLabel,
  getMetricUnitLabel,
  getNodeMetricValue,
  getSheetPixelSize,
  MapPrintConfig,
  PrintHeatmapLayer,
  PrintLegendSection,
  ProjectedMapWindow,
  RectMm,
  resolveEffectiveUtmZoneId,
  resolveLinkPrintColor,
  resolveNodePrintColor,
  resolvePrintAccessorySizeMm,
  resolvePrintCustomerRadiusMm,
  resolvePrintLinkWidthMm,
  resolvePrintNodeRadiusMm,
} from '../engine/mapPrintLayout';
import { ScenarioDeltaReport } from '../engine/pressureHeatmap';
import { getUtmZoneInfo } from '../engine/utmProjection';
import { getUnitConversion } from '../engine/units';
import { formatLegendBreak } from '../utils/colorScales';
import { INDOPANET_LOGO_SRC } from '../components/IndopanetLogo';
import { downloadBlobFile } from './localFileService';
import {
  computeMapHudExclusionBoxes,
  ObstacleBox,
  placeLinkLabel,
  placeNodeLabel,
  Point2D,
  RectBox,
  Segment2D,
} from '../engine/mapPrintLabels';

export interface MapPrintSymbology {
  basemap: BasemapStyle;
  nodeColorBy: NodeColorBy;
  nodeRangeMode: SymbologyRangeMode;
  nodeRamp: ColorRampId;
  nodeClasses?: number;
  nodePaletteMode?: SymbologyPaletteMode;
  nodeReversed?: boolean;
  nodeManualBreaks?: number[];
  nodeManualColors?: string[];
  nodeSizeMode?: NodeSizeMode;
  linkColorBy: LinkColorBy;
  linkRangeMode: SymbologyRangeMode;
  linkRamp: ColorRampId;
  linkClasses?: number;
  linkPaletteMode?: SymbologyPaletteMode;
  linkReversed?: boolean;
  linkManualBreaks?: number[];
  linkManualColors?: string[];
  nodeLabelBy: NodeLabelBy;
  linkLabelBy: LinkLabelBy;
  defaultNodeColor: string;
  defaultLinkColor: string;
}

export interface RenderMapSheetParams {
  network: HydraulicNetwork;
  timestep: TimestepResult | null;
  config: MapPrintConfig;
  symbology: MapPrintSymbology;
  lang: 'id' | 'en';
  heatmapDeltaReport?: ScenarioDeltaReport | null;
  viewportBounds?: GeoBounds | null;
  targetCanvas?: HTMLCanvasElement;
  previewMaxEdgePx?: number;
}

const PRINT_BASEMAP_URLS: Record<
  Exclude<BasemapStyle, 'cad-grid'>,
  { url: string; maxNativeZoom: number; isDark: boolean }
> = {
  'carto-light': {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 16,
    isDark: false,
  },
  osm: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxNativeZoom: 19,
    isDark: false,
  },
  'carto-dark': {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 16,
    isDark: true,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 17,
    isDark: true,
  },
  'satellite-hybrid': {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 17,
    isDark: true,
  },
  topo: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    maxNativeZoom: 17,
    isDark: false,
  },
};

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function loadCorsImage(url: string, timeoutMs = 4500): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(url);
  if (cached) return cached;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const finish = (res: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = url;
  });

  imageCache.set(url, p);
  // Do not keep failed promises cached forever so retry works once online
  p.then((res) => {
    if (!res) imageCache.delete(url);
  });
  return p;
}

function lngToTileX(lng: number, z: number): number {
  return ((lng + 180) / 360) * Math.pow(2, z);
}

function latToTileY(lat: number, z: number): number {
  const clamped = Math.max(-85.0511, Math.min(85.0511, lat));
  const rad = (clamped * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    Math.pow(2, z)
  );
}

function tileXToLng(x: number, z: number): number {
  return (x / Math.pow(2, z)) * 360 - 180;
}

function tileYToLat(y: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, z);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

async function drawBasemapTiles(
  ctx: CanvasRenderingContext2D,
  proj: ProjectedMapWindow,
  mapRect: RectMm,
  pxPerMm: number,
  basemap: BasemapStyle
): Promise<{ rendered: boolean; isDark: boolean }> {
  if (basemap === 'cad-grid') return { rendered: false, isDark: false };
  const cfg = PRINT_BASEMAP_URLS[basemap];
  if (!cfg) return { rendered: false, isDark: false };

  const targetWidthPx = mapRect.w * pxPerMm;
  const lngSpan = Math.max(1e-6, proj.bounds.maxLng - proj.bounds.minLng);
  // Pick zoom so each 256px tile matches roughly display density without flooding requests
  let zoom = Math.round(Math.log2((360 / lngSpan) * (targetWidthPx / 256)));
  zoom = Math.max(4, Math.min(cfg.maxNativeZoom, zoom));

  const minTx = Math.floor(lngToTileX(proj.bounds.minLng, zoom));
  const maxTx = Math.floor(lngToTileX(proj.bounds.maxLng, zoom));
  const minTy = Math.floor(latToTileY(proj.bounds.maxLat, zoom));
  const maxTy = Math.floor(latToTileY(proj.bounds.minLat, zoom));

  const totalTiles = (maxTx - minTx + 1) * (maxTy - minTy + 1);
  if (totalTiles > 42 && zoom > 4) {
    zoom -= 1;
  }

  const x0 = Math.floor(lngToTileX(proj.bounds.minLng, zoom));
  const x1 = Math.floor(lngToTileX(proj.bounds.maxLng, zoom));
  const y0 = Math.floor(latToTileY(proj.bounds.maxLat, zoom));
  const y1 = Math.floor(latToTileY(proj.bounds.minLat, zoom));

  const nTiles = Math.pow(2, zoom);
  const tasks: Array<{ tx: number; ty: number; url: string }> = [];
  for (let ty = Math.max(0, y0); ty <= Math.min(nTiles - 1, y1); ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const wrappedTx = ((tx % nTiles) + nTiles) % nTiles;
      const url = cfg.url
        .replace('{z}', String(zoom))
        .replace('{x}', String(wrappedTx))
        .replace('{y}', String(ty));
      tasks.push({ tx, ty, url });
    }
  }

  const results = await Promise.all(
    tasks.map(async (t) => ({
      ...t,
      img: await loadCorsImage(t.url, 4000),
    }))
  );

  let count = 0;
  for (const item of results) {
    if (!item.img) continue;
    const lngL = tileXToLng(item.tx, zoom);
    const lngR = tileXToLng(item.tx + 1, zoom);
    const latT = tileYToLat(item.ty, zoom);
    const latB = tileYToLat(item.ty + 1, zoom);
    const tl = proj.project(latT, lngL);
    const br = proj.project(latB, lngR);
    ctx.drawImage(
      item.img,
      tl.xMm * pxPerMm,
      tl.yMm * pxPerMm,
      (br.xMm - tl.xMm) * pxPerMm + 0.5,
      (br.yMm - tl.yMm) * pxPerMm + 0.5
    );
    count++;
  }

  return { rendered: count > 0, isDark: count > 0 && cfg.isDark };
}

function drawBlueprintGrid(
  ctx: CanvasRenderingContext2D,
  mapRect: RectMm,
  pxPerMm: number
) {
  const x0 = mapRect.x * pxPerMm;
  const y0 = mapRect.y * pxPerMm;
  const w = mapRect.w * pxPerMm;
  const h = mapRect.h * pxPerMm;

  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x0, y0, w, h);

  // Fine 5mm lines
  ctx.strokeStyle = 'rgba(14, 116, 144, 0.09)';
  ctx.lineWidth = Math.max(0.5, 0.12 * pxPerMm);
  ctx.beginPath();
  for (let gx = mapRect.x + 5; gx < mapRect.x + mapRect.w; gx += 5) {
    ctx.moveTo(gx * pxPerMm, y0);
    ctx.lineTo(gx * pxPerMm, y0 + h);
  }
  for (let gy = mapRect.y + 5; gy < mapRect.y + mapRect.h; gy += 5) {
    ctx.moveTo(x0, gy * pxPerMm);
    ctx.lineTo(x0 + w, gy * pxPerMm);
  }
  ctx.stroke();

  // Major 25mm lines
  ctx.strokeStyle = 'rgba(14, 116, 144, 0.2)';
  ctx.lineWidth = Math.max(0.8, 0.2 * pxPerMm);
  ctx.beginPath();
  for (let gx = mapRect.x + 25; gx < mapRect.x + mapRect.w; gx += 25) {
    ctx.moveTo(gx * pxPerMm, y0);
    ctx.lineTo(gx * pxPerMm, y0 + h);
  }
  for (let gy = mapRect.y + 25; gy < mapRect.y + mapRect.h; gy += 25) {
    ctx.moveTo(x0, gy * pxPerMm);
    ctx.lineTo(x0 + w, gy * pxPerMm);
  }
  ctx.stroke();
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${cur} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      cur = candidate;
    } else {
      lines.push(cur);
      cur = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [cur, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed === rest ? rest : `${trimmed.trim()}…`);
        return lines;
      }
    }
  }
  lines.push(cur);
  return lines;
}

function drawNorthArrow(
  ctx: CanvasRenderingContext2D,
  cxMm: number,
  cyMm: number,
  sizeMm: number,
  pxPerMm: number,
  darkBackdrop: boolean
) {
  const cx = cxMm * pxPerMm;
  const cy = cyMm * pxPerMm;
  const r = (sizeMm / 2) * pxPerMm;

  ctx.save();
  // Clean circular plate
  ctx.fillStyle = darkBackdrop ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.92)';
  ctx.strokeStyle = darkBackdrop ? 'rgba(226, 232, 240, 0.75)' : '#334155';
  ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner compass star
  const tip = cy - r * 0.72;
  const base = cy + r * 0.56;
  const wing = r * 0.34;
  const waist = cy + r * 0.08;

  // Left half (solid dark/light)
  ctx.fillStyle = darkBackdrop ? '#e2e8f0' : '#0f172a';
  ctx.beginPath();
  ctx.moveTo(cx, tip);
  ctx.lineTo(cx - wing, base);
  ctx.lineTo(cx, waist);
  ctx.closePath();
  ctx.fill();

  // Right half (outlined)
  ctx.fillStyle = darkBackdrop ? '#0f172a' : '#ffffff';
  ctx.strokeStyle = darkBackdrop ? '#e2e8f0' : '#0f172a';
  ctx.lineWidth = Math.max(0.8, 0.2 * pxPerMm);
  ctx.beginPath();
  ctx.moveTo(cx, tip);
  ctx.lineTo(cx + wing, base);
  ctx.lineTo(cx, waist);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // "U" (Utara) label cleanly above arrow inside subtle white halo notch
  const uY = cy - r - 0.55 * pxPerMm;
  ctx.font = `700 ${Math.round(r * 0.52)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = Math.max(2.0, 0.7 * pxPerMm);
  ctx.strokeStyle = darkBackdrop ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)';
  ctx.strokeText('U', cx, uY);
  ctx.fillStyle = darkBackdrop ? '#f8fafc' : '#0b6e8c';
  ctx.fillText('U', cx, uY);
  ctx.restore();
}

function drawScaleBar(
  ctx: CanvasRenderingContext2D,
  xMm: number,
  yMm: number,
  proj: ProjectedMapWindow,
  pxPerMm: number,
  darkBackdrop: boolean,
  lang: 'id' | 'en'
) {
  const barW = proj.scaleBarMm * pxPerMm;
  const barH = 2.6 * pxPerMm;
  const padX = 3.2 * pxPerMm;
  const padY = 2.2 * pxPerMm;
  const boxW = barW + padX * 2;
  const boxH = 12.6 * pxPerMm;
  const bx = xMm * pxPerMm;
  const by = yMm * pxPerMm;

  ctx.save();
  ctx.fillStyle = darkBackdrop ? 'rgba(15, 23, 42, 0.8)' : 'rgba(255, 255, 255, 0.94)';
  ctx.strokeStyle = darkBackdrop ? 'rgba(226, 232, 240, 0.5)' : 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = Math.max(0.8, 0.22 * pxPerMm);
  drawRoundedRect(ctx, bx, by, boxW, boxH, 1.2 * pxPerMm);
  ctx.fill();
  ctx.stroke();

  // Scale ratio text
  const labelColor = darkBackdrop ? '#f8fafc' : '#0f172a';
  const mutedColor = darkBackdrop ? '#cbd5e1' : '#475569';
  ctx.fillStyle = labelColor;
  ctx.font = `700 ${Math.round(2.55 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const scalePrefix = lang === 'id' ? 'Skala' : 'Scale';
  ctx.fillText(`${scalePrefix} ${formatScaleRatio(proj.scaleDenominator)}`, bx + padX, by + padY);

  // 4-segment alternating scale bar
  const segCount = 4;
  const segW = barW / segCount;
  const barY = by + 6.1 * pxPerMm;
  for (let i = 0; i < segCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? (darkBackdrop ? '#e2e8f0' : '#0f172a') : darkBackdrop ? '#0f172a' : '#ffffff';
    ctx.fillRect(bx + padX + i * segW, barY, segW, barH);
  }
  ctx.strokeStyle = darkBackdrop ? '#e2e8f0' : '#0f172a';
  ctx.lineWidth = Math.max(0.8, 0.22 * pxPerMm);
  ctx.strokeRect(bx + padX, barY, barW, barH);

  // Ticks: 0, half, full
  ctx.fillStyle = mutedColor;
  ctx.font = `600 ${Math.round(2.05 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText('0', bx + padX, barY + barH + 0.9 * pxPerMm);

  const halfDist = proj.scaleBarMeters / 2;
  const halfLabel = halfDist >= 1000 ? `${(halfDist / 1000).toFixed(halfDist % 1000 === 0 ? 0 : 1)} km` : `${Math.round(halfDist)} m`;
  ctx.textAlign = 'center';
  ctx.fillText(halfLabel, bx + padX + barW / 2, barY + barH + 0.9 * pxPerMm);

  ctx.textAlign = 'right';
  ctx.fillText(proj.scaleBarLabel, bx + padX + barW, barY + barH + 0.9 * pxPerMm);
  ctx.restore();
}

function drawLegendBlock(
  ctx: CanvasRenderingContext2D,
  xMm: number,
  yMm: number,
  wMm: number,
  pxPerMm: number,
  sections: PrintLegendSection[],
  includeSymbols: boolean,
  lang: 'id' | 'en',
  maxBottomMm: number
): number {
  let cy = yMm;
  const xPx = xMm * pxPerMm;
  const wPx = wMm * pxPerMm;

  ctx.save();
  ctx.fillStyle = '#0b6e8c';
  ctx.font = `700 ${Math.round(2.35 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(lang === 'id' ? 'LEGENDA' : 'LEGEND', xPx, cy * pxPerMm);
  cy += 4.2;

  if (includeSymbols && cy + 12 < maxBottomMm) {
    const symItems: Array<{ kind: 'reservoir' | 'tank' | 'junction' | 'pump' | 'valve' | 'sr'; label: string }> = [
      { kind: 'reservoir', label: 'Reservoir' },
      { kind: 'tank', label: lang === 'id' ? 'Tangki' : 'Tank' },
      { kind: 'junction', label: 'Junction' },
      { kind: 'pump', label: lang === 'id' ? 'Pompa' : 'Pump' },
      { kind: 'valve', label: lang === 'id' ? 'Katup' : 'Valve' },
      { kind: 'sr', label: lang === 'id' ? 'Pelanggan (SR)' : 'Customer (SR)' },
    ];
    const cols = 2;
    const colW = wPx / cols;
    const rowH = 3.8;
    symItems.forEach((item, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const iy = cy + row * rowH;
      if (iy + rowH > maxBottomMm) return;
      const sx = xPx + col * colW + 1.8 * pxPerMm;
      const sy = (iy + 1.45) * pxPerMm;
      const sr = 1.2 * pxPerMm;

      if (item.kind === 'reservoir') {
        ctx.fillStyle = '#0369a1';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = Math.max(0.7, 0.18 * pxPerMm);
        ctx.fillRect(sx - sr, sy - sr * 0.85, sr * 2, sr * 1.7);
        ctx.strokeRect(sx - sr, sy - sr * 0.85, sr * 2, sr * 1.7);
      } else if (item.kind === 'tank') {
        ctx.fillStyle = '#0891b2';
        ctx.strokeStyle = '#155e75';
        ctx.lineWidth = Math.max(0.7, 0.18 * pxPerMm);
        ctx.beginPath();
        ctx.moveTo(sx - sr, sy + sr);
        ctx.lineTo(sx - sr, sy - sr * 0.4);
        ctx.lineTo(sx, sy - sr);
        ctx.lineTo(sx + sr, sy - sr * 0.4);
        ctx.lineTo(sx + sr, sy + sr);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 'junction') {
        ctx.fillStyle = '#0e7490';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.7, 0.18 * pxPerMm);
        ctx.beginPath();
        ctx.arc(sx, sy, sr * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 'pump') {
        ctx.fillStyle = '#7c3aed';
        ctx.strokeStyle = '#4c1d95';
        ctx.lineWidth = Math.max(0.7, 0.18 * pxPerMm);
        ctx.beginPath();
        ctx.arc(sx, sy, sr * 0.88, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 'valve') {
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = Math.max(0.7, 0.18 * pxPerMm);
        ctx.beginPath();
        ctx.moveTo(sx - sr, sy - sr * 0.7);
        ctx.lineTo(sx + sr, sy + sr * 0.7);
        ctx.lineTo(sx + sr, sy - sr * 0.7);
        ctx.lineTo(sx - sr, sy + sr * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.6, 0.15 * pxPerMm);
        ctx.beginPath();
        ctx.rect(sx - sr * 0.55, sy - sr * 0.55, sr * 1.1, sr * 1.1);
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#334155';
      ctx.font = `500 ${Math.round(2.0 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, sx + sr + 1.4 * pxPerMm, sy);
    });
    cy += Math.ceil(symItems.length / cols) * rowH + 2.2;
  }

  for (const sec of sections) {
    if (cy + 8 > maxBottomMm) break;
    ctx.fillStyle = '#0f172a';
    ctx.font = `600 ${Math.round(2.15 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(sec.unit ? `${sec.title} (${sec.unit})` : sec.title, xPx, cy * pxPerMm);
    cy += 3.4;

    if (sec.mode === 'continuous') {
      const gradH = 3.0;
      const grad = ctx.createLinearGradient(xPx, 0, xPx + wPx, 0);
      sec.colors.forEach((c, idx) => {
        grad.addColorStop(sec.colors.length === 1 ? 0 : idx / (sec.colors.length - 1), c);
      });
      ctx.fillStyle = grad;
      ctx.fillRect(xPx, cy * pxPerMm, wPx, gradH * pxPerMm);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = Math.max(0.6, 0.15 * pxPerMm);
      ctx.strokeRect(xPx, cy * pxPerMm, wPx, gradH * pxPerMm);
      cy += gradH + 1.0;

      ctx.fillStyle = '#475569';
      ctx.font = `500 ${Math.round(1.9 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'left';
      const label = sec.entries[0]?.label ?? '';
      ctx.fillText(label, xPx, cy * pxPerMm);
      cy += 3.8;
    } else {
      const maxRows = Math.min(sec.entries.length, Math.floor((maxBottomMm - cy) / 3.1));
      for (let i = 0; i < maxRows; i++) {
        const entry = sec.entries[i];
        ctx.fillStyle = entry.color;
        ctx.fillRect(xPx, (cy + 0.35) * pxPerMm, 4.2 * pxPerMm, 2.2 * pxPerMm);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.lineWidth = Math.max(0.5, 0.12 * pxPerMm);
        ctx.strokeRect(xPx, (cy + 0.35) * pxPerMm, 4.2 * pxPerMm, 2.2 * pxPerMm);

        ctx.fillStyle = '#334155';
        ctx.font = `500 ${Math.round(1.9 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(entry.label, xPx + 5.6 * pxPerMm, (cy + 1.45) * pxPerMm);
        cy += 3.1;
      }
      cy += 1.6;
    }
  }

  ctx.restore();
  return cy;
}

function drawTitleBlockSidebar(
  ctx: CanvasRenderingContext2D,
  rect: RectMm,
  pxPerMm: number,
  config: MapPrintConfig,
  proj: ProjectedMapWindow,
  utmZoneLabel: string,
  legendSections: PrintLegendSection[],
  summary: ReturnType<typeof computePrintHydraulicSummary>,
  logoImg: HTMLImageElement | null,
  lang: 'id' | 'en'
) {
  const x = rect.x * pxPerMm;
  const y = rect.y * pxPerMm;
  const w = rect.w * pxPerMm;
  const h = rect.h * pxPerMm;
  const pad = 3.8;
  const innerX = rect.x + pad;
  const innerW = rect.w - pad * 2;
  const innerXPx = innerX * pxPerMm;
  const innerWPx = innerW * pxPerMm;
  const bottomLimit = rect.y + rect.h - pad;

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.2, 0.35 * pxPerMm);
  ctx.strokeRect(x, y, w, h);

  const divider = (yMm: number) => {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(0.7, 0.2 * pxPerMm);
    ctx.beginPath();
    ctx.moveTo(x, yMm * pxPerMm);
    ctx.lineTo(x + w, yMm * pxPerMm);
    ctx.stroke();
  };

  let cy = rect.y + pad;

  // Brand + Organization Header
  const brandHeaderH = 14.5;
  ctx.fillStyle = '#0b6e8c';
  ctx.fillRect(x, y, w, brandHeaderH * pxPerMm);

  let textStartX = innerXPx;
  if (config.showLogo && logoImg) {
    const logoH = 9.2 * pxPerMm;
    const logoW = logoH * (logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight));
    const maxLogoW = 12 * pxPerMm;
    const drawW = Math.min(logoW, maxLogoW);
    const drawH = drawW / Math.max(0.1, logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight));
    // Soft white plate for crisp logo readability on teal band
    drawRoundedRect(
      ctx,
      innerXPx,
      (rect.y + (brandHeaderH - drawH / pxPerMm) / 2 - 0.8) * pxPerMm,
      drawW + 1.6 * pxPerMm,
      drawH + 1.6 * pxPerMm,
      1.0 * pxPerMm
    );
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fill();
    ctx.drawImage(
      logoImg,
      innerXPx + 0.8 * pxPerMm,
      (rect.y + (brandHeaderH - drawH / pxPerMm) / 2) * pxPerMm,
      drawW,
      drawH
    );
    textStartX = innerXPx + drawW + 3.4 * pxPerMm;
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(3.1 * pxPerMm)}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Indopanet', textStartX, (rect.y + 3.2) * pxPerMm);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.font = `500 ${Math.round(1.95 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const orgLines = wrapTextLines(ctx, config.organization || 'SPAM Engineering', innerWPx - (textStartX - innerXPx), 2);
  orgLines.forEach((ln, idx) => {
    ctx.fillText(ln, textStartX, (rect.y + 7.2 + idx * 2.5) * pxPerMm);
  });

  cy = rect.y + brandHeaderH + pad;

  // Project Title & Subtitle
  ctx.fillStyle = '#64748b';
  ctx.font = `600 ${Math.round(1.85 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(lang === 'id' ? 'JUDUL GAMBAR' : 'DRAWING TITLE', innerXPx, cy * pxPerMm);
  cy += 2.8;

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${Math.round(3.0 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const titleLines = wrapTextLines(ctx, config.title || 'Peta Jaringan SPAM', innerWPx, 3);
  titleLines.forEach((ln) => {
    ctx.fillText(ln, innerXPx, cy * pxPerMm);
    cy += 3.8;
  });

  if (config.subtitle.trim()) {
    ctx.fillStyle = '#475569';
    ctx.font = `500 ${Math.round(2.1 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const subLines = wrapTextLines(ctx, config.subtitle, innerWPx, 2);
    subLines.forEach((ln) => {
      ctx.fillText(ln, innerXPx, cy * pxPerMm);
      cy += 2.8;
    });
  }
  if (config.location.trim()) {
    ctx.fillStyle = '#0e7490';
    ctx.font = `600 ${Math.round(2.0 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const locLines = wrapTextLines(ctx, config.location, innerWPx, 2);
    locLines.forEach((ln) => {
      ctx.fillText(ln, innerXPx, cy * pxPerMm);
      cy += 2.7;
    });
  }

  cy += 1.6;
  divider(cy);
  cy += 2.6;

  // Reserve space at bottom for signature / doc metadata box
  const sigBlockH = 38;
  const legendMaxBottom = bottomLimit - sigBlockH;

  // Compact Hydraulic Summary
  if (config.showSummary && cy + 18 < legendMaxBottom) {
    ctx.fillStyle = '#0b6e8c';
    ctx.font = `700 ${Math.round(2.25 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(
      lang === 'id' ? 'RINGKASAN JARINGAN' : 'NETWORK SUMMARY',
      innerXPx,
      cy * pxPerMm
    );
    cy += 3.8;

    const rows: Array<[string, string]> = [];
    if (config.showAssetCounts) {
      rows.push([
        lang === 'id' ? 'Node / Pipa' : 'Nodes / Pipes',
        `${summary.nodeCount} / ${summary.pipeCount}`,
      ]);
      rows.push([
        lang === 'id' ? 'Total Panjang Pipa' : 'Total Pipe Length',
        summary.totalPipeLengthM >= 1000
          ? `${(summary.totalPipeLengthM / 1000).toFixed(2)} km`
          : `${Math.round(summary.totalPipeLengthM)} m`,
      ]);
      if (summary.customerCount > 0) {
        rows.push([lang === 'id' ? 'Titik Pelanggan (SR)' : 'Customers (SR)', String(summary.customerCount)]);
      }
    }
    if (summary.timeLabel) {
      rows.push([lang === 'id' ? 'Jam Simulasi' : 'Sim Time', summary.timeLabel]);
      rows.push([
        lang === 'id' ? 'Tekanan Min / Maks' : 'Min / Max Press.',
        `${summary.minPressureText} / ${summary.maxPressureText}`,
      ]);
      rows.push([lang === 'id' ? 'Kecepatan Maks' : 'Max Velocity', summary.maxVelocityText]);
      rows.push([lang === 'id' ? 'Total Kebutuhan' : 'Total Demand', summary.totalDemandText]);
    }

    rows.forEach(([k, v]) => {
      if (cy + 3.0 > legendMaxBottom) return;
      ctx.fillStyle = '#64748b';
      ctx.font = `500 ${Math.round(1.88 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(k, innerXPx, cy * pxPerMm);
      ctx.fillStyle = '#0f172a';
      ctx.font = `600 ${Math.round(1.88 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'right';
      ctx.fillText(v, innerXPx + innerWPx, cy * pxPerMm);
      cy += 3.05;
    });
    ctx.textAlign = 'left';
    cy += 1.6;
    divider(cy);
    cy += 2.6;
  }

  // Legend
  if (config.showLegend && cy + 16 < legendMaxBottom) {
    drawLegendBlock(
      ctx,
      innerX,
      cy,
      innerW,
      pxPerMm,
      legendSections,
      true,
      lang,
      legendMaxBottom
    );
  }

  // Bottom Document Control & Sign-off Table
  const metaY = bottomLimit - sigBlockH + 2.5;
  divider(metaY);
  let my = metaY + 2.2;

  const drawMetaCell = (
    cx: number,
    cyMm: number,
    cw: number,
    label: string,
    val: string,
    mono = false
  ) => {
    ctx.fillStyle = '#64748b';
    ctx.font = `600 ${Math.round(1.6 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, cx * pxPerMm, cyMm * pxPerMm);
    ctx.fillStyle = '#0f172a';
    ctx.font = mono
      ? `600 ${Math.round(2.0 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`
      : `600 ${Math.round(1.95 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(val || '—', cx * pxPerMm, (cyMm + 2.25) * pxPerMm, cw * pxPerMm);
  };

  drawMetaCell(innerX, my, innerW * 0.56, lang === 'id' ? 'NO. DOKUMEN' : 'DOC. NO.', config.docNumber, true);
  drawMetaCell(innerX + innerW * 0.58, my, innerW * 0.42, lang === 'id' ? 'REVISI' : 'REV.', config.revision, true);
  my += 6.2;

  drawMetaCell(innerX, my, innerW * 0.56, lang === 'id' ? 'SKALA' : 'SCALE', formatScaleRatio(proj.scaleDenominator), true);
  drawMetaCell(innerX + innerW * 0.58, my, innerW * 0.42, lang === 'id' ? 'TANGGAL' : 'DATE', config.dateText);
  my += 6.2;

  drawMetaCell(innerX, my, innerW, lang === 'id' ? 'SISTEM KOORDINAT' : 'CRS / DATUM', utmZoneLabel, true);
  my += 6.2;

  divider(my - 0.8);
  const col3 = innerW / 3;
  drawMetaCell(innerX, my, col3 - 1, lang === 'id' ? 'DIGAMBAR' : 'DRAWN', config.drawnBy);
  drawMetaCell(innerX + col3, my, col3 - 1, lang === 'id' ? 'DIPERIKSA' : 'CHECKED', config.checkedBy);
  drawMetaCell(innerX + col3 * 2, my, col3 - 1, lang === 'id' ? 'DISETUJUI' : 'APPROVED', config.approvedBy);
  my += 6.8;

  if (config.notes.trim()) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 ${Math.round(1.65 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const noteLines = wrapTextLines(ctx, config.notes, innerWPx, 2);
    noteLines.forEach((ln) => {
      if (my + 2.2 <= bottomLimit + 1) {
        ctx.fillText(ln, innerXPx, my * pxPerMm);
        my += 2.2;
      }
    });
  }

  ctx.restore();
}

function drawTitleBlockBottom(
  ctx: CanvasRenderingContext2D,
  rect: RectMm,
  pxPerMm: number,
  config: MapPrintConfig,
  proj: ProjectedMapWindow,
  utmZoneLabel: string,
  legendSections: PrintLegendSection[],
  summary: ReturnType<typeof computePrintHydraulicSummary>,
  logoImg: HTMLImageElement | null,
  lang: 'id' | 'en'
) {
  const x = rect.x * pxPerMm;
  const y = rect.y * pxPerMm;
  const w = rect.w * pxPerMm;
  const h = rect.h * pxPerMm;

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.2, 0.35 * pxPerMm);
  ctx.strokeRect(x, y, w, h);

  // Split horizontally into 3 clean engineering columns: Title/Brand | Legend/Summary | Doc Meta/Sign-off
  const c1W = rect.w * 0.34;
  const c2W = rect.w * 0.34;
  const c3W = rect.w - c1W - c2W;

  const vDivider = (dxMm: number) => {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(0.7, 0.2 * pxPerMm);
    ctx.beginPath();
    ctx.moveTo(dxMm * pxPerMm, y);
    ctx.lineTo(dxMm * pxPerMm, y + h);
    ctx.stroke();
  };

  vDivider(rect.x + c1W);
  vDivider(rect.x + c1W + c2W);

  // Column 1: Brand + Title
  ctx.fillStyle = '#0b6e8c';
  ctx.fillRect(x, y, c1W * pxPerMm, 11.5 * pxPerMm);

  let textX = (rect.x + 3.5) * pxPerMm;
  if (config.showLogo && logoImg) {
    const drawH = 7.6 * pxPerMm;
    const drawW = Math.min(10 * pxPerMm, drawH * (logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight)));
    drawRoundedRect(ctx, textX, (rect.y + 1.5) * pxPerMm, drawW + 1.4 * pxPerMm, drawH + 1.2 * pxPerMm, 0.8 * pxPerMm);
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.fill();
    ctx.drawImage(logoImg, textX + 0.7 * pxPerMm, (rect.y + 2.1) * pxPerMm, drawW, drawH);
    textX += drawW + 2.8 * pxPerMm;
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(2.9 * pxPerMm)}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Indopanet', textX, (rect.y + 2.4) * pxPerMm);
  ctx.fillStyle = 'rgba(224,242,254,0.92)';
  ctx.font = `500 ${Math.round(1.85 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(config.organization || 'SPAM Engineering', textX, (rect.y + 6.4) * pxPerMm, (rect.x + c1W - 3) * pxPerMm - textX);

  let cy = rect.y + 14.2;
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${Math.round(2.85 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const titleLines = wrapTextLines(ctx, config.title || 'Peta Jaringan SPAM', (c1W - 7) * pxPerMm, 2);
  titleLines.forEach((ln) => {
    ctx.fillText(ln, (rect.x + 3.5) * pxPerMm, cy * pxPerMm);
    cy += 3.6;
  });
  if (config.subtitle.trim()) {
    ctx.fillStyle = '#475569';
    ctx.font = `500 ${Math.round(1.95 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(config.subtitle, (rect.x + 3.5) * pxPerMm, cy * pxPerMm, (c1W - 7) * pxPerMm);
    cy += 2.8;
  }
  if (config.location.trim()) {
    ctx.fillStyle = '#0e7490';
    ctx.font = `600 ${Math.round(1.85 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(config.location, (rect.x + 3.5) * pxPerMm, cy * pxPerMm, (c1W - 7) * pxPerMm);
  }

  // Column 2: Compact Legend & Summary
  const c2X = rect.x + c1W + 3.5;
  const c2InnerW = c2W - 7;
  if (config.showLegend && legendSections.length > 0) {
    const compactSections = legendSections.map((s) =>
      s.mode === 'continuous'
        ? s
        : {
            ...s,
            mode: 'continuous' as SymbologyRangeMode,
            entries: [
              {
                color: s.colors[0],
                label:
                  s.entries.length > 0
                    ? `${s.entries[0].label.split('–')[0].trim()} – ${s.entries[s.entries.length - 1].label.split('–').pop()?.trim() ?? ''} ${s.unit}`
                    : '',
              },
            ],
          }
    );
    drawLegendBlock(ctx, c2X, rect.y + 3.2, c2InnerW, pxPerMm, compactSections, false, lang, rect.y + rect.h - 10);
  }
  if (config.showSummary) {
    const sy = rect.y + rect.h - 9.2;
    ctx.fillStyle = '#475569';
    ctx.font = `500 ${Math.round(1.85 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;
    const parts: string[] = [];
    if (config.showAssetCounts) parts.push(`${summary.nodeCount}N · ${summary.pipeCount}P`);
    if (summary.timeLabel) parts.push(`P:${summary.minPressureText}–${summary.maxPressureText}`);
    if (summary.timeLabel) parts.push(`Vmax:${summary.maxVelocityText}`);
    ctx.fillText(parts.join('  |  '), c2X * pxPerMm, sy * pxPerMm, c2InnerW * pxPerMm);
  }

  // Column 3: Document Control + Sign-off
  const c3X = rect.x + c1W + c2W + 3.5;
  const c3InnerW = c3W - 7;
  const drawMeta = (mx: number, my: number, mw: number, label: string, val: string, mono = false) => {
    ctx.fillStyle = '#64748b';
    ctx.font = `600 ${Math.round(1.55 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, mx * pxPerMm, my * pxPerMm);
    ctx.fillStyle = '#0f172a';
    ctx.font = mono
      ? `600 ${Math.round(1.95 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`
      : `600 ${Math.round(1.9 * pxPerMm)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(val || '—', mx * pxPerMm, (my + 2.2) * pxPerMm, mw * pxPerMm);
  };

  let my = rect.y + 3.4;
  drawMeta(c3X, my, c3InnerW * 0.56, lang === 'id' ? 'NO. DOKUMEN' : 'DOC. NO.', config.docNumber, true);
  drawMeta(c3X + c3InnerW * 0.58, my, c3InnerW * 0.42, lang === 'id' ? 'REVISI' : 'REV.', config.revision, true);
  my += 6.8;
  drawMeta(c3X, my, c3InnerW * 0.56, lang === 'id' ? 'SKALA' : 'SCALE', formatScaleRatio(proj.scaleDenominator), true);
  drawMeta(c3X + c3InnerW * 0.58, my, c3InnerW * 0.42, lang === 'id' ? 'TANGGAL' : 'DATE', config.dateText);
  my += 6.8;
  drawMeta(c3X, my, c3InnerW, lang === 'id' ? 'SISTEM KOORDINAT' : 'CRS / DATUM', utmZoneLabel, true);
  my += 6.8;
  const third = c3InnerW / 3;
  drawMeta(c3X, my, third - 1, lang === 'id' ? 'DIGAMBAR' : 'DRAWN', config.drawnBy);
  drawMeta(c3X + third, my, third - 1, lang === 'id' ? 'DIPERIKSA' : 'CHECKED', config.checkedBy);
  drawMeta(c3X + third * 2, my, third - 1, lang === 'id' ? 'DISETUJUI' : 'APPROVED', config.approvedBy);

  ctx.restore();
}

function drawPrintHeatmapOverlay(
  ctx: CanvasRenderingContext2D,
  layer: PrintHeatmapLayer,
  proj: ProjectedMapWindow,
  pxPerMm: number,
  opacity: number,
  darkBackdrop: boolean
) {
  const { grid, rgba, contourSegments } = layer;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = grid.cols;
  srcCanvas.height = grid.rows;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) return;

  srcCtx.putImageData(
    new ImageData(new Uint8ClampedArray(rgba), grid.cols, grid.rows),
    0,
    0
  );

  const tl = proj.project(grid.bounds.north, grid.bounds.west);
  const br = proj.project(grid.bounds.south, grid.bounds.east);
  const destX = tl.xMm * pxPerMm;
  const destY = tl.yMm * pxPerMm;
  const destW = (br.xMm - tl.xMm) * pxPerMm;
  const destH = (br.yMm - tl.yMm) * pxPerMm;
  if (!(destW > 0 && destH > 0)) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0.1, Math.min(0.95, opacity));
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(srcCanvas, destX, destY, destW, destH);
  ctx.restore();

  if (contourSegments.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(0.75, 0.22 * pxPerMm);
    ctx.strokeStyle = darkBackdrop
      ? 'rgba(241, 245, 249, 0.62)'
      : 'rgba(15, 23, 42, 0.48)';
    ctx.beginPath();
    for (let i = 0; i < contourSegments.length; i++) {
      const s = contourSegments[i];
      ctx.moveTo(destX + s.x1 * destW, destY + s.y1 * destH);
      ctx.lineTo(destX + s.x2 * destW, destY + s.y2 * destH);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export async function renderMapPrintSheet(
  params: RenderMapSheetParams
): Promise<{
  canvas: HTMLCanvasElement;
  paperWidthMm: number;
  paperHeightMm: number;
  scaleDenominator: number;
  utmZoneLabel: string;
}> {
  const { network, config, symbology, lang, viewportBounds, targetCanvas, previewMaxEdgePx } = params;
  const timestep = config.useCurrentTimestep ? params.timestep : null;

  const layout = computeSheetLayoutMm(
    config.paperSize,
    config.orientation,
    config.titleBlockStyle
  );
  const { widthPx, heightPx, pxPerMm } = getSheetPixelSize(
    layout.paper,
    config.dpi,
    previewMaxEdgePx ?? 4200
  );

  const canvas = targetCanvas ?? document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tidak dapat membuat konteks canvas 2D.');
  }

  // 1. Paper sheet background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Outer neatline border
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.5, 0.55 * pxPerMm);
  ctx.strokeRect(
    layout.frameRect.x * pxPerMm,
    layout.frameRect.y * pxPerMm,
    layout.frameRect.w * pxPerMm,
    layout.frameRect.h * pxPerMm
  );

  // 2. Map bounds & projection
  const rawBounds =
    config.fitMode === 'viewport' && viewportBounds
      ? viewportBounds
      : computeNetworkGeoBounds(network, {
          includeCustomers: config.showCustomerPoints,
          includeZones: config.showZones,
        });
  const proj = createProjectedMapWindow(
    rawBounds,
    layout.mapRect,
    config.fitMode === 'viewport' ? 0.02 : 0.1
  );

  const utmZoneId = resolveEffectiveUtmZoneId(network, proj.centerLat, proj.centerLng);
  const utmInfo = getUtmZoneInfo(utmZoneId);
  const utmZoneLabel =
    config.showGrid === 'wgs84'
      ? 'WGS 84 (EPSG:4326)'
      : utmInfo
        ? `UTM ${utmInfo.id} · EPSG:${utmInfo.epsg}`
        : `UTM ${utmZoneId}`;

  // 3. Build symbology scales matching active canvas (exclude reservoirs/tanks from pressure legend)
  const nodeMetricVals = Object.entries(network.nodes)
    .filter(([, node]) => !(symbology.nodeColorBy === 'pressure' && node.type === 'reservoir'))
    .map(([id]) => getNodeMetricValue(network, id, symbology.nodeColorBy, timestep))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const linkMetricVals = Object.keys(network.links)
    .map((id) => getLinkMetricValue(network, id, symbology.linkColorBy, timestep))
    .filter((v): v is number => v !== null && Number.isFinite(v));

  const legendSections: PrintLegendSection[] = [];
  let nodeScale = null;
  if (symbology.nodeColorBy !== 'none' && nodeMetricVals.length > 0) {
    const built = buildLegendSection(
      `${getMetricDisplayLabel('node', symbology.nodeColorBy, lang)}`,
      getMetricUnitLabel(network, 'node', symbology.nodeColorBy),
      nodeMetricVals,
      symbology.nodeRangeMode,
      symbology.nodeRamp,
      lang,
      {
        classes: symbology.nodeClasses,
        reversed: symbology.nodeReversed,
        paletteMode: symbology.nodePaletteMode,
        manualBreaks: symbology.nodeManualBreaks,
        manualColors: symbology.nodeManualColors,
      }
    );
    nodeScale = built.scale;
    legendSections.push(built.section);
  }

  let linkScale = null;
  if (symbology.linkColorBy !== 'none' && symbology.linkColorBy !== 'status' && linkMetricVals.length > 0) {
    const built = buildLegendSection(
      `${getMetricDisplayLabel('link', symbology.linkColorBy, lang)}`,
      getMetricUnitLabel(network, 'link', symbology.linkColorBy),
      linkMetricVals,
      symbology.linkRangeMode,
      symbology.linkRamp,
      lang,
      {
        classes: symbology.linkClasses,
        reversed: symbology.linkReversed,
        paletteMode: symbology.linkPaletteMode,
        manualBreaks: symbology.linkManualBreaks,
        manualColors: symbology.linkManualColors,
      }
    );
    linkScale = built.scale;
    legendSections.push(built.section);
  }

  // 4. Clip & render map viewport
  const mx = layout.mapRect.x * pxPerMm;
  const my = layout.mapRect.y * pxPerMm;
  const mw = layout.mapRect.w * pxPerMm;
  const mh = layout.mapRect.h * pxPerMm;

  ctx.save();
  ctx.beginPath();
  ctx.rect(mx, my, mw, mh);
  ctx.clip();

  let darkBackdrop = false;
  if (config.backgroundMode === 'blueprint') {
    drawBlueprintGrid(ctx, layout.mapRect, pxPerMm);
  } else if (config.backgroundMode === 'basemap') {
    ctx.fillStyle = '#eef3f8';
    ctx.fillRect(mx, my, mw, mh);
    const tileRes = await drawBasemapTiles(ctx, proj, layout.mapRect, pxPerMm, symbology.basemap);
    darkBackdrop = tileRes.isDark;
    if (!tileRes.rendered && symbology.basemap === 'cad-grid') {
      drawBlueprintGrid(ctx, layout.mapRect, pxPerMm);
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx, my, mw, mh);
  }

  // 4B. IDW Heatmap & Marching Squares Contour Overlay (between basemap and pipes/nodes)
  const heatmapLayer = buildPrintHeatmapLayer(network, timestep, config, lang, {
    deltaReport: params.heatmapDeltaReport ?? null,
    darkMode: darkBackdrop,
  });
  if (heatmapLayer) {
    drawPrintHeatmapOverlay(
      ctx,
      heatmapLayer,
      proj,
      pxPerMm,
      config.heatmapOpacity ?? 0.55,
      darkBackdrop
    );
    legendSections.push(heatmapLayer.legendSection);
  }

  // 5. Coordinate grid lines inside map frame
  const gridTicks = computeGridTicks(proj, layout.mapRect, config.showGrid, utmZoneId);
  if (gridTicks.length > 0) {
    ctx.save();
    ctx.strokeStyle = darkBackdrop ? 'rgba(226, 232, 240, 0.25)' : 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = Math.max(0.5, 0.14 * pxPerMm);
    ctx.setLineDash([1.6 * pxPerMm, 1.4 * pxPerMm]);
    ctx.beginPath();
    for (const t of gridTicks) {
      if (t.axis === 'x') {
        ctx.moveTo(t.posMm * pxPerMm, my);
        ctx.lineTo(t.posMm * pxPerMm, my + mh);
      } else {
        ctx.moveTo(mx, t.posMm * pxPerMm);
        ctx.lineTo(mx + mw, t.posMm * pxPerMm);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  const linkSizeMode = config.linkSizeMode ?? 'diameter';
  const linkSizeScale = config.linkSizeScale ?? 1;
  const nodeSizeScale = config.nodeSizeScale ?? 1;
  const customerSizeScale = config.customerSizeScale ?? 1;
  const assetSizeScale = config.assetSizeScale ?? 1;
  const flowArrowScale = config.flowArrowScale ?? 1;
  const labelSizeScale = Math.max(0.5, Math.min(2.2, config.labelSizeScale ?? 1));

  // 6. Zones
  if (config.showZones && network.zones && network.zones.length > 0) {
    network.zones.forEach((z) => {
      if (!z.coordinates || z.coordinates.length < 3) return;
      ctx.save();
      ctx.beginPath();
      z.coordinates.forEach((pt, i) => {
        const p = proj.project(pt.lat, pt.lng);
        if (i === 0) ctx.moveTo(p.xMm * pxPerMm, p.yMm * pxPerMm);
        else ctx.lineTo(p.xMm * pxPerMm, p.yMm * pxPerMm);
      });
      ctx.closePath();
      ctx.fillStyle = `${z.color || '#0e7490'}22`;
      ctx.fill();
      ctx.strokeStyle = z.color || '#0e7490';
      ctx.lineWidth = Math.max(0.6, 0.28 * Math.max(0.65, assetSizeScale) * pxPerMm);
      ctx.setLineDash([2 * pxPerMm, 1.2 * pxPerMm]);
      ctx.stroke();
      ctx.restore();
    });
  }

  // 7. Customer Points & Dashed Service Connectors
  const customerSoftBoxes: RectBox[] = [];
  if (config.showCustomerPoints && network.customerPoints) {
    const customers = Object.values(network.customerPoints);
    const custR = resolvePrintCustomerRadiusMm(customerSizeScale) * pxPerMm;
    const connWidth = Math.max(0.35, 0.14 * Math.max(0.6, customerSizeScale) * pxPerMm);
    ctx.save();
    customers.forEach((c) => {
      const cp = proj.project(c.lat, c.lng);
      if (c.allocatedNodeId && network.nodes[c.allocatedNodeId]) {
        const tn = network.nodes[c.allocatedNodeId];
        const tp = proj.project(tn.lat, tn.lng);
        ctx.strokeStyle = darkBackdrop ? 'rgba(134, 239, 172, 0.45)' : 'rgba(22, 163, 74, 0.4)';
        ctx.lineWidth = connWidth;
        ctx.setLineDash([0.8 * pxPerMm, 0.8 * pxPerMm]);
        ctx.beginPath();
        ctx.moveTo(cp.xMm * pxPerMm, cp.yMm * pxPerMm);
        ctx.lineTo(tp.xMm * pxPerMm, tp.yMm * pxPerMm);
        ctx.stroke();
      }
    });
    ctx.setLineDash([]);
    customers.forEach((c) => {
      const cp = proj.project(c.lat, c.lng);
      const cx = cp.xMm * pxPerMm;
      const cy = cp.yMm * pxPerMm;
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.45, 0.14 * Math.max(0.6, customerSizeScale) * pxPerMm);
      ctx.fillRect(cx - custR, cy - custR, custR * 2, custR * 2);
      ctx.strokeRect(cx - custR, cy - custR, custR * 2, custR * 2);
      customerSoftBoxes.push({
        x1: cx - custR,
        y1: cy - custR,
        x2: cx + custR,
        y2: cy + custR,
      });
    });
    ctx.restore();
  }

  // 8. Links (Pipes, Pumps, Valves)
  const units = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const labelHalo = darkBackdrop ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.92)';
  const labelInk = darkBackdrop ? '#f8fafc' : '#0f172a';
  const pipeSegmentsPx: Segment2D[] = [];
  const hardObstacles: ObstacleBox[] = [];
  const pendingLinkLabels: Array<{
    ptsPx: Point2D[];
    widthPx: number;
    totalLenPx: number;
    isPipe: boolean;
    text: string;
  }> = [];

  let linkSizeRange: { min: number; max: number } | null = null;
  if ((linkSizeMode === 'flow' || linkSizeMode === 'velocity') && timestep) {
    const sizeVals = Object.keys(network.links)
      .map((id) => {
        const lr = timestep.links[id];
        if (!lr) return null;
        return Math.abs(linkSizeMode === 'flow' ? lr.flow : lr.velocity);
      })
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (sizeVals.length > 0) {
      linkSizeRange = {
        min: Math.min(...sizeVals),
        max: Math.max(...sizeVals),
      };
    }
  }

  Object.values(network.links).forEach((link) => {
    const nFrom = network.nodes[link.fromNode];
    const nTo = network.nodes[link.toNode];
    if (!nFrom || !nTo) return;
    const pts = [
      { lat: nFrom.lat, lng: nFrom.lng },
      ...(link.vertices ?? []),
      { lat: nTo.lat, lng: nTo.lng },
    ].map((pt) => proj.project(pt.lat, pt.lng));

    const metricVal = getLinkMetricValue(network, link.id, symbology.linkColorBy, timestep);
    const linkRes = timestep?.links[link.id];
    const strokeColor = resolveLinkPrintColor(
      metricVal,
      linkRes?.status ?? link.status,
      symbology.linkColorBy,
      linkScale,
      symbology.linkRangeMode,
      symbology.defaultLinkColor
    );

    const widthMm = resolvePrintLinkWidthMm(
      link,
      units.diamToM,
      linkSizeMode,
      linkSizeScale,
      linkSizeRange,
      linkRes?.flow,
      linkRes?.velocity
    );

    ctx.save();
    // Subtle contrast halo under pipe
    ctx.strokeStyle = darkBackdrop ? 'rgba(15,23,42,0.72)' : 'rgba(255,255,255,0.78)';
    ctx.lineWidth = (widthMm + Math.max(0.24, widthMm * 0.36)) * pxPerMm;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.xMm * pxPerMm, p.yMm * pxPerMm);
      else ctx.lineTo(p.xMm * pxPerMm, p.yMm * pxPerMm);
    });
    ctx.stroke();

    // Actual link line
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = widthMm * pxPerMm;
    if (link.status === 'Closed' || linkRes?.status === 'Closed') {
      ctx.setLineDash([1.6 * pxPerMm, 1.1 * pxPerMm]);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Midpoint coordinate for arrow / pump / valve / label
    const segLens: number[] = [];
    let totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1].xMm - pts[i].xMm, pts[i + 1].yMm - pts[i].yMm);
      segLens.push(len);
      totalLen += len;
    }
    let midX = (pts[0].xMm + pts[pts.length - 1].xMm) / 2;
    let midY = (pts[0].yMm + pts[pts.length - 1].yMm) / 2;
    let angle = Math.atan2(pts[pts.length - 1].yMm - pts[0].yMm, pts[pts.length - 1].xMm - pts[0].xMm);
    if (totalLen > 0) {
      let acc = 0;
      const half = totalLen / 2;
      for (let i = 0; i < segLens.length; i++) {
        if (acc + segLens[i] >= half) {
          const t = segLens[i] > 0 ? (half - acc) / segLens[i] : 0.5;
          midX = pts[i].xMm + (pts[i + 1].xMm - pts[i].xMm) * t;
          midY = pts[i].yMm + (pts[i + 1].yMm - pts[i].yMm) * t;
          angle = Math.atan2(pts[i + 1].yMm - pts[i].yMm, pts[i + 1].xMm - pts[i].xMm);
          break;
        }
        acc += segLens[i];
      }
    }

    const ptsPx: Point2D[] = pts.map((p) => ({ x: p.xMm * pxPerMm, y: p.yMm * pxPerMm }));
    for (let i = 0; i < ptsPx.length - 1; i++) {
      pipeSegmentsPx.push({
        x1: ptsPx[i].x,
        y1: ptsPx[i].y,
        x2: ptsPx[i + 1].x,
        y2: ptsPx[i + 1].y,
      });
    }

    // Pump / Valve symbol
    if (link.type === 'pump') {
      const pr = resolvePrintAccessorySizeMm('pump', assetSizeScale) * pxPerMm;
      const cx = midX * pxPerMm;
      const cy = midY * pxPerMm;
      ctx.fillStyle = '#7c3aed';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.8, 0.25 * pxPerMm);
      ctx.beginPath();
      ctx.arc(cx, cy, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(pr * 0.55, 0);
      ctx.lineTo(-pr * 0.38, -pr * 0.45);
      ctx.lineTo(-pr * 0.38, pr * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      hardObstacles.push({ x1: cx - pr, y1: cy - pr, x2: cx + pr, y2: cy + pr });
    } else if (link.type === 'valve') {
      const vr = resolvePrintAccessorySizeMm('valve', assetSizeScale) * pxPerMm;
      const cx = midX * pxPerMm;
      const cy = midY * pxPerMm;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.7, 0.2 * pxPerMm);
      ctx.beginPath();
      ctx.moveTo(-vr, -vr * 0.72);
      ctx.lineTo(vr, vr * 0.72);
      ctx.lineTo(vr, -vr * 0.72);
      ctx.lineTo(-vr, vr * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      hardObstacles.push({ x1: cx - vr, y1: cy - vr, x2: cx + vr, y2: cy + vr });
    } else if (config.showFlowArrows && linkRes && Math.abs(linkRes.flow) > 1e-4 && totalLen > 7) {
      const dirAngle = linkRes.flow >= 0 ? angle : angle + Math.PI;
      const ar = resolvePrintAccessorySizeMm('arrow', flowArrowScale) * pxPerMm;
      const cx = midX * pxPerMm;
      const cy = midY * pxPerMm;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(dirAngle);
      ctx.fillStyle = strokeColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.5, 0.14 * pxPerMm);
      ctx.beginPath();
      ctx.moveTo(ar, 0);
      ctx.lineTo(-ar * 0.75, -ar * 0.6);
      ctx.lineTo(-ar * 0.4, 0);
      ctx.lineTo(-ar * 0.75, ar * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      hardObstacles.push({ x1: cx - ar, y1: cy - ar, x2: cx + ar, y2: cy + ar });
    }

    // Queue link label for collision-free placement after node markers & node labels
    if (config.showLinkLabels && symbology.linkLabelBy !== 'none' && totalLen > 5) {
      let txt = '';
      if (symbology.linkLabelBy === 'id') txt = link.id;
      else if (symbology.linkLabelBy === 'diameter' && (link.type === 'pipe' || link.type === 'valve'))
        txt = `Ø${Math.round(link.diameter)}`;
      else if (symbology.linkLabelBy === 'length' && link.type === 'pipe')
        txt = `${Math.round(link.length)}m`;
      else if (symbology.linkLabelBy === 'flow' && linkRes)
        txt = `${formatLegendBreak(Math.abs(linkRes.flow), lang)} ${units.flowLabel}`;
      else if (symbology.linkLabelBy === 'velocity' && linkRes)
        txt = `${formatLegendBreak(Math.abs(linkRes.velocity), lang)} ${units.velocityLabel}`;
      else if (symbology.linkLabelBy === 'unitHeadloss' && linkRes)
        txt = `${formatLegendBreak(Math.abs(linkRes.unitHeadloss), lang)}`;
      else txt = link.id;

      if (txt) {
        pendingLinkLabels.push({
          ptsPx,
          widthPx: widthMm * pxPerMm,
          totalLenPx: totalLen * pxPerMm,
          isPipe: link.type === 'pipe',
          text: txt,
        });
      }
    }

    ctx.restore();
  });

  // Register corner HUD footprints (North Arrow, Scale Bar, UTM badge) so labels never collide with them
  let utmLabelWidthPx = 0;
  if (config.showGrid !== 'none') {
    ctx.save();
    ctx.font = `600 ${Math.round(1.85 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;
    utmLabelWidthPx = ctx.measureText(utmZoneLabel).width;
    ctx.restore();
  }
  hardObstacles.push(
    ...computeMapHudExclusionBoxes(
      layout.mapRect,
      {
        showNorthArrow: config.showNorthArrow,
        showScaleBar: config.showScaleBar,
        showUtmBadge: config.showGrid !== 'none',
        scaleBarMm: proj.scaleBarMm,
        utmLabelWidthPx,
      },
      pxPerMm
    )
  );

  // 9. Nodes (Junction, Reservoir, Tank) with collision-free label placement
  const sortedNodes = Object.values(network.nodes).sort((a, b) => {
    const rank = (t: string) => (t === 'reservoir' ? 0 : t === 'tank' ? 1 : 2);
    return rank(a.type) - rank(b.type);
  });

  const nodeRadiusMmMap = new Map<string, number>();

  // First pass: draw node markers and register their footprints
  sortedNodes.forEach((node) => {
    const p = proj.project(node.lat, node.lng);
    const metricVal = getNodeMetricValue(network, node.id, symbology.nodeColorBy, timestep);
    const fill = resolveNodePrintColor(
      metricVal,
      symbology.nodeColorBy,
      nodeScale,
      symbology.nodeRangeMode,
      symbology.defaultNodeColor
    );
    const rMm = resolvePrintNodeRadiusMm(
      node.type,
      metricVal,
      symbology.nodeColorBy,
      nodeScale,
      symbology.nodeSizeMode,
      nodeSizeScale,
      assetSizeScale
    );
    nodeRadiusMmMap.set(node.id, rMm);

    ctx.save();
    const nx = p.xMm * pxPerMm;
    const ny = p.yMm * pxPerMm;
    const r = rMm * pxPerMm;

    if (node.type === 'reservoir') {
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.0, 0.32 * pxPerMm);
      ctx.fillRect(nx - r, ny - r * 0.85, r * 2, r * 1.7);
      ctx.strokeRect(nx - r, ny - r * 0.85, r * 2, r * 1.7);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(0.6, 0.2 * pxPerMm);
      ctx.beginPath();
      ctx.moveTo(nx - r * 0.65, ny);
      ctx.lineTo(nx + r * 0.65, ny);
      ctx.stroke();
      hardObstacles.push({
        ownerId: node.id,
        x1: nx - r,
        y1: ny - r * 0.85,
        x2: nx + r,
        y2: ny + r * 0.85,
      });
    } else if (node.type === 'tank') {
      ctx.fillStyle = '#0891b2';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.0, 0.32 * pxPerMm);
      ctx.beginPath();
      ctx.moveTo(nx - r, ny + r);
      ctx.lineTo(nx - r, ny - r * 0.4);
      ctx.lineTo(nx, ny - r);
      ctx.lineTo(nx + r, ny - r * 0.4);
      ctx.lineTo(nx + r, ny + r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      hardObstacles.push({
        ownerId: node.id,
        x1: nx - r,
        y1: ny - r,
        x2: nx + r,
        y2: ny + r,
      });
    } else {
      ctx.fillStyle = fill;
      ctx.strokeStyle = darkBackdrop ? '#0f172a' : '#ffffff';
      ctx.lineWidth = Math.max(0.8, 0.28 * pxPerMm);
      ctx.beginPath();
      ctx.arc(nx, ny, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      hardObstacles.push({
        ownerId: node.id,
        x1: nx - r,
        y1: ny - r,
        x2: nx + r,
        y2: ny + r,
      });
    }
    ctx.restore();
  });

  const mapPixelBounds: RectBox = {
    x1: mx,
    y1: my,
    x2: mx + mw,
    y2: my + mh,
  };

  // Second pass: collision-aware node labels (multi-ring with leader lines on outer rings)
  if (config.showNodeLabels) {
    ctx.save();
    const fontPx = Math.max(6, Math.round(1.95 * labelSizeScale * pxPerMm));
    ctx.font = `600 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    const boxH = fontPx * 1.15;
    const padX = 1.05 * pxPerMm;

    sortedNodes.forEach((node) => {
      const p = proj.project(node.lat, node.lng);
      const nx = p.xMm * pxPerMm;
      const ny = p.yMm * pxPerMm;
      const nRes = timestep?.nodes[node.id];

      let lbl = node.id;
      if (symbology.nodeLabelBy === 'pressure' && nRes) {
        if (node.type === 'reservoir') {
          lbl = node.id;
        } else {
          const cleanP = Math.abs(nRes.pressure) < 1e-3 ? 0 : nRes.pressure;
          lbl = `${node.id} (${formatLegendBreak(cleanP, lang)} ${units.pressureLabel})`;
        }
      } else if (symbology.nodeLabelBy === 'elevation') {
        lbl = `${node.id} (${Math.round(node.elevation)}${units.lengthLabel})`;
      } else if (symbology.nodeLabelBy === 'head' && nRes) {
        lbl = `${node.id} (${formatLegendBreak(nRes.head, lang)})`;
      } else if (symbology.nodeLabelBy === 'demand' && node.type === 'junction') {
        lbl = `${node.id} (${formatLegendBreak(node.baseDemand, lang)})`;
      } else if (symbology.nodeLabelBy === 'waterAge' && nRes) {
        lbl = `${node.id} (${formatLegendBreak(nRes.waterAge, lang)}j)`;
      } else if (symbology.nodeLabelBy === 'quality' && nRes) {
        lbl = `${node.id} (${formatLegendBreak(nRes.quality, lang)})`;
      }

      const tw = ctx.measureText(lbl).width;
      const rMm = nodeRadiusMmMap.get(node.id) ?? (node.type === 'junction' ? 1.45 : 2.35);
      const placed = placeNodeLabel({
        nodeId: node.id,
        nx,
        ny,
        radiusPx: rMm * pxPerMm,
        textWidth: tw,
        textHeight: boxH,
        padX,
        pxPerMm,
        bounds: mapPixelBounds,
        hardObstacles,
        softObstacles: customerSoftBoxes,
        pipeSegments: pipeSegmentsPx,
      });

      if (!placed.placed) return;
      hardObstacles.push(placed.box);

      if (placed.usesLeader && placed.leaderFrom && placed.leaderTo) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(placed.leaderFrom.x, placed.leaderFrom.y);
        ctx.lineTo(placed.leaderTo.x, placed.leaderTo.y);
        ctx.strokeStyle = labelHalo;
        ctx.lineWidth = Math.max(1.4, 0.45 * pxPerMm);
        ctx.stroke();
        ctx.strokeStyle = darkBackdrop ? 'rgba(226, 232, 240, 0.72)' : 'rgba(51, 65, 85, 0.65)';
        ctx.lineWidth = Math.max(0.65, 0.18 * pxPerMm);
        ctx.stroke();
        ctx.restore();
      }

      ctx.textAlign = placed.align;
      ctx.lineWidth = Math.max(1.8, 0.6 * pxPerMm);
      ctx.strokeStyle = labelHalo;
      ctx.strokeText(lbl, placed.tx, placed.ty);
      ctx.fillStyle = labelInk;
      ctx.fillText(lbl, placed.tx, placed.ty);
    });
    ctx.restore();
  }

  // 9B. Collision-aware link labels (placed longest-first in remaining clear spaces)
  if (pendingLinkLabels.length > 0) {
    ctx.save();
    const linkFontPx = Math.max(6, Math.round(1.85 * labelSizeScale * pxPerMm));
    ctx.font = `600 ${linkFontPx}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const boxH = linkFontPx * 1.12;
    const padX = 0.95 * pxPerMm;

    const orderedLinks = [...pendingLinkLabels].sort((a, b) => {
      if (a.isPipe !== b.isPipe) return a.isPipe ? -1 : 1;
      return b.totalLenPx - a.totalLenPx;
    });

    orderedLinks.forEach((item) => {
      const tw = ctx.measureText(item.text).width;
      const placed = placeLinkLabel({
        pts: item.ptsPx,
        widthPx: item.widthPx,
        textWidth: tw,
        textHeight: boxH,
        padX,
        pxPerMm,
        bounds: mapPixelBounds,
        hardObstacles,
        softObstacles: customerSoftBoxes,
        pipeSegments: pipeSegmentsPx,
      });
      if (!placed.placed) return;
      hardObstacles.push(placed.box);

      ctx.lineWidth = Math.max(1.8, 0.55 * pxPerMm);
      ctx.strokeStyle = labelHalo;
      ctx.strokeText(item.text, placed.tx, placed.ty);
      ctx.fillStyle = labelInk;
      ctx.fillText(item.text, placed.tx, placed.ty);
    });
    ctx.restore();
  }

  // 10. North Arrow & Scale Bar inside map frame (with generous room above arrow for "U")
  if (config.showNorthArrow) {
    drawNorthArrow(
      ctx,
      layout.mapRect.x + layout.mapRect.w - 11.5,
      layout.mapRect.y + 15.8,
      12.0,
      pxPerMm,
      darkBackdrop
    );
  }
  if (config.showScaleBar) {
    drawScaleBar(
      ctx,
      layout.mapRect.x + 5,
      layout.mapRect.y + layout.mapRect.h - 17.6,
      proj,
      pxPerMm,
      darkBackdrop,
      lang
    );
  }

  // Small subtle UTM badge in top-left corner of map frame
  if (config.showGrid !== 'none') {
    const tagTxt = utmZoneLabel;
    ctx.save();
    ctx.font = `600 ${Math.round(1.85 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;
    const tw = ctx.measureText(tagTxt).width;
    const tx = (layout.mapRect.x + 4) * pxPerMm;
    const ty = (layout.mapRect.y + 4) * pxPerMm;
    drawRoundedRect(ctx, tx, ty, tw + 4 * pxPerMm, 5.0 * pxPerMm, 0.9 * pxPerMm);
    ctx.fillStyle = darkBackdrop ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.92)';
    ctx.fill();
    ctx.strokeStyle = darkBackdrop ? 'rgba(226,232,240,0.4)' : 'rgba(15,23,42,0.22)';
    ctx.lineWidth = Math.max(0.6, 0.16 * pxPerMm);
    ctx.stroke();
    ctx.fillStyle = darkBackdrop ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagTxt, tx + 2 * pxPerMm, ty + 2.5 * pxPerMm);
    ctx.restore();
  }

  // End map viewport clip
  ctx.restore();

  // Map frame border
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.2, 0.35 * pxPerMm);
  ctx.strokeRect(mx, my, mw, mh);

  // 11. Exterior edge tick marks & coordinate labels around map frame
  if (gridTicks.length > 0) {
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(0.7, 0.2 * pxPerMm);
    ctx.font = `500 ${Math.round(1.65 * pxPerMm)}px "JetBrains Mono", ui-monospace, monospace`;

    for (const t of gridTicks) {
      if (t.axis === 'x') {
        const px = t.posMm * pxPerMm;
        ctx.beginPath();
        ctx.moveTo(px, my);
        ctx.lineTo(px, my - 1.3 * pxPerMm);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(t.label, px, my - 1.9 * pxPerMm);
      } else {
        const py = t.posMm * pxPerMm;
        ctx.beginPath();
        ctx.moveTo(mx, py);
        ctx.lineTo(mx - 1.3 * pxPerMm, py);
        ctx.stroke();
        ctx.save();
        ctx.translate(mx - 2.0 * pxPerMm, py);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(t.label, 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // 12. Official Title Block (Kop Gambar)
  const summary = computePrintHydraulicSummary(network, timestep);
  const logoImg = config.showLogo ? await loadCorsImage(INDOPANET_LOGO_SRC, 3500) : null;

  if (config.titleBlockStyle === 'sidebar') {
    drawTitleBlockSidebar(
      ctx,
      layout.titleBlockRect,
      pxPerMm,
      config,
      proj,
      utmZoneLabel,
      legendSections,
      summary,
      logoImg,
      lang
    );
  } else {
    drawTitleBlockBottom(
      ctx,
      layout.titleBlockRect,
      pxPerMm,
      config,
      proj,
      utmZoneLabel,
      legendSections,
      summary,
      logoImg,
      lang
    );
  }

  return {
    canvas,
    paperWidthMm: layout.paper.widthMm,
    paperHeightMm: layout.paper.heightMm,
    scaleDenominator: proj.scaleDenominator,
    utmZoneLabel,
  };
}

function makeExportFilename(title: string, paperSize: string, ext: 'png' | 'pdf'): string {
  const slug =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'peta_indopanet';
  return `${slug}_${paperSize}.${ext}`;
}

export async function exportMapPrintPng(
  params: Omit<RenderMapSheetParams, 'targetCanvas' | 'previewMaxEdgePx'>
): Promise<{ filename: string; widthPx: number; heightPx: number }> {
  const res = await renderMapPrintSheet({ ...params, previewMaxEdgePx: 4200 });
  const filename = makeExportFilename(params.config.title, params.config.paperSize, 'png');
  await new Promise<void>((resolve, reject) => {
    res.canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal membuat file PNG dari kanvas.'));
          return;
        }
        downloadBlobFile(filename, blob);
        resolve();
      },
      'image/png',
      1.0
    );
  });
  return { filename, widthPx: res.canvas.width, heightPx: res.canvas.height };
}

export async function exportMapPrintPdf(
  params: Omit<RenderMapSheetParams, 'targetCanvas' | 'previewMaxEdgePx'>
): Promise<{ filename: string; paperSize: string }> {
  const res = await renderMapPrintSheet({ ...params, previewMaxEdgePx: 4200 });
  const filename = makeExportFilename(params.config.title, params.config.paperSize, 'pdf');
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({
    orientation: params.config.orientation,
    unit: 'mm',
    format: [res.paperWidthMm, res.paperHeightMm],
    compress: true,
  });
  const dataUrl = res.canvas.toDataURL('image/png', 1.0);
  pdf.addImage(dataUrl, 'PNG', 0, 0, res.paperWidthMm, res.paperHeightMm, undefined, 'FAST');
  const blob = pdf.output('blob');
  downloadBlobFile(filename, blob);
  return { filename, paperSize: `${params.config.paperSize} ${params.config.orientation}` };
}
