import {
  HydraulicNetwork,
  NetworkLink,
  NetworkNode,
  PipeLink,
  TimestepResult,
} from './types';
import { detectNaturalUtmZone, latLngToUtm } from './utmProjection';

export interface DxfExportOptions {
  /** Force specific UTM zone ID (e.g. '48S', '47N'). Auto-detected from centroid if omitted. */
  utmZone?: string;
  /** Shift coordinates so bounding-box center sits at (0,0) for schematic CAD work. Default: false (true UTM meters). */
  useLocalOrigin?: boolean;
  /** Include customer service points on layer INDOPANET_PELANGGAN. Default: true. */
  includeCustomerPoints?: boolean;
  /** Include zone polygons on layer INDOPANET_ZONA. Default: true. */
  includeZones?: boolean;
  /** Include text labels for pipes, pumps, valves, and nodes. Default: true. */
  includeLabels?: boolean;
  /** Optional simulation timestep to enrich labels with Pressure/Flow. */
  timestep?: TimestepResult | null;
}

export interface DxfExportStats {
  utmZoneId: string;
  pipeCount: number;
  pumpCount: number;
  valveCount: number;
  junctionCount: number;
  reservoirCount: number;
  tankCount: number;
  customerCount: number;
  zoneCount: number;
  entityCount: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  originOffsetX: number;
  originOffsetY: number;
  textHeight: number;
}

export interface DxfExportResult {
  dxfText: string;
  stats: DxfExportStats;
}

interface LayerDef {
  name: string;
  color: number; // AutoCAD ACI color index
  lineType: string;
}

const DXF_LAYERS: LayerDef[] = [
  { name: 'INDOPANET_PIPA', color: 4, lineType: 'CONTINUOUS' }, // Cyan
  { name: 'INDOPANET_PIPA_LABEL', color: 7, lineType: 'CONTINUOUS' }, // White/Black
  { name: 'INDOPANET_POMPA', color: 6, lineType: 'CONTINUOUS' }, // Magenta
  { name: 'INDOPANET_KATUP', color: 3, lineType: 'CONTINUOUS' }, // Green
  { name: 'INDOPANET_JUNCTION', color: 5, lineType: 'CONTINUOUS' }, // Blue
  { name: 'INDOPANET_RESERVOIR', color: 1, lineType: 'CONTINUOUS' }, // Red
  { name: 'INDOPANET_TANGKI', color: 30, lineType: 'CONTINUOUS' }, // Orange
  { name: 'INDOPANET_NODE_LABEL', color: 7, lineType: 'CONTINUOUS' }, // White/Black
  { name: 'INDOPANET_PELANGGAN', color: 8, lineType: 'CONTINUOUS' }, // Gray
  { name: 'INDOPANET_ZONA', color: 2, lineType: 'CONTINUOUS' }, // Yellow
];

/** Clean text for ASCII DXF R12 (strip newlines, tabs, non-ASCII control chars). */
function sanitizeDxfText(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '0.000';
  return n.toFixed(3);
}

function resolveNetworkUtmZone(network: HydraulicNetwork, forced?: string): string {
  if (forced && forced !== 'auto') return forced;
  if (network.coordinateBounds?.preferredUtmZone && network.coordinateBounds.preferredUtmZone !== 'auto') {
    return network.coordinateBounds.preferredUtmZone;
  }
  const activeNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  if (activeNodes.length === 0) return '48S';
  let sumLat = 0;
  let sumLng = 0;
  for (const n of activeNodes) {
    sumLat += n.lat;
    sumLng += n.lng;
  }
  return detectNaturalUtmZone(sumLat / activeNodes.length, sumLng / activeNodes.length).id;
}

/**
 * Exports an Indopanet HydraulicNetwork as universal ASCII AutoCAD DXF (R12 / AC1009).
 * Coordinates are written in true metric UTM Easting/Northing (meters) by default,
 * compatible with AutoCAD, Civil 3D, BricsCAD, LibreCAD, and QGIS.
 */
export function exportToDxf(
  network: HydraulicNetwork,
  options: DxfExportOptions = {}
): DxfExportResult {
  const includeCustomers = options.includeCustomerPoints !== false;
  const includeZones = options.includeZones !== false;
  const includeLabels = options.includeLabels !== false;
  const useLocalOrigin = options.useLocalOrigin === true;
  const ts = options.timestep || null;

  const utmZoneId = resolveNetworkUtmZone(network, options.utmZone);
  const toXY = (lat: number, lng: number): { x: number; y: number } => {
    const u = latLngToUtm(lat, lng, utmZoneId);
    return { x: u.easting, y: u.northing };
  };

  const activeNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const activeLinks = Object.values(network.links).filter((l) => l.enabled !== false);
  const activeCustomers = includeCustomers
    ? Object.values(network.customerPoints || {})
    : [];
  const activeZones = includeZones ? network.zones || [] : [];

  // Project all nodes first and compute bounding box
  const nodeXY = new Map<string, { x: number; y: number }>();
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  const trackBound = (p: { x: number; y: number }) => {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  };

  for (const n of activeNodes) {
    const p = toXY(n.lat, n.lng);
    nodeXY.set(n.id, p);
    trackBound(p);
  }
  const linkVertsXY = new Map<string, Array<{ x: number; y: number }>>();
  for (const l of activeLinks) {
    const pts: Array<{ x: number; y: number }> = [];
    const fromP = nodeXY.get(l.fromNode);
    const toP = nodeXY.get(l.toNode);
    if (fromP) pts.push(fromP);
    if (Array.isArray(l.vertices)) {
      for (const v of l.vertices) {
        const vp = toXY(v.lat, v.lng);
        pts.push(vp);
        trackBound(vp);
      }
    }
    if (toP) pts.push(toP);
    linkVertsXY.set(l.id, pts);
  }
  const customerXY = activeCustomers.map((cp) => {
    const p = toXY(cp.lat, cp.lng);
    trackBound(p);
    return { cp, p };
  });
  const zonePolysXY = activeZones
    .filter((z) => Array.isArray(z.coordinates) && z.coordinates.length >= 3)
    .map((z) => {
      const pts = z.coordinates.map((c) => {
        const p = toXY(c.lat, c.lng);
        trackBound(p);
        return p;
      });
      return { z, pts };
    });

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 100;
    maxY = 100;
  }

  const originOffsetX = useLocalOrigin ? (minX + maxX) / 2 : 0;
  const originOffsetY = useLocalOrigin ? (minY + maxY) / 2 : 0;
  const adj = (p: { x: number; y: number }) => ({
    x: p.x - originOffsetX,
    y: p.y - originOffsetY,
  });

  const extMinX = minX - originOffsetX;
  const extMinY = minY - originOffsetY;
  const extMaxX = maxX - originOffsetX;
  const extMaxY = maxY - originOffsetY;
  const span = Math.max(extMaxX - extMinX, extMaxY - extMinY, 10);
  const textHeight = Math.max(0.8, Math.min(25, span * 0.011));
  const nodeRadius = textHeight * 0.55;

  const out: string[] = [];
  const pushPair = (code: number, value: string | number) => {
    out.push(String(code));
    out.push(String(value));
  };

  // --- HEADER SECTION ---
  pushPair(0, 'SECTION');
  pushPair(2, 'HEADER');
  pushPair(9, '$ACADVER');
  pushPair(1, 'AC1009');
  pushPair(9, '$INSUNITS');
  pushPair(70, 6); // 6 = Meters
  pushPair(9, '$EXTMIN');
  pushPair(10, fmtNum(extMinX));
  pushPair(20, fmtNum(extMinY));
  pushPair(30, '0.000');
  pushPair(9, '$EXTMAX');
  pushPair(10, fmtNum(extMaxX));
  pushPair(20, fmtNum(extMaxY));
  pushPair(30, '0.000');
  pushPair(0, 'ENDSEC');

  // --- TABLES SECTION (LTYPE + LAYER) ---
  pushPair(0, 'SECTION');
  pushPair(2, 'TABLES');

  // LTYPE table
  pushPair(0, 'TABLE');
  pushPair(2, 'LTYPE');
  pushPair(70, 1);
  pushPair(0, 'LTYPE');
  pushPair(2, 'CONTINUOUS');
  pushPair(70, 0);
  pushPair(3, 'Solid line');
  pushPair(72, 65);
  pushPair(73, 0);
  pushPair(40, '0.0');
  pushPair(0, 'ENDTAB');

  // LAYER table
  pushPair(0, 'TABLE');
  pushPair(2, 'LAYER');
  pushPair(70, DXF_LAYERS.length);
  for (const layer of DXF_LAYERS) {
    pushPair(0, 'LAYER');
    pushPair(2, layer.name);
    pushPair(70, 0);
    pushPair(62, layer.color);
    pushPair(6, layer.lineType);
  }
  pushPair(0, 'ENDTAB');
  pushPair(0, 'ENDSEC');

  // --- ENTITIES SECTION ---
  pushPair(0, 'SECTION');
  pushPair(2, 'ENTITIES');

  let entityCount = 0;
  const emitPolyline = (
    layer: string,
    points: Array<{ x: number; y: number }>,
    closed = false,
    elevationZ = 0
  ) => {
    if (points.length < 2) return;
    pushPair(0, 'POLYLINE');
    pushPair(8, layer);
    pushPair(66, 1);
    pushPair(10, '0.0');
    pushPair(20, '0.0');
    pushPair(30, fmtNum(elevationZ));
    pushPair(70, closed ? 1 : 0);
    for (const rawP of points) {
      const p = adj(rawP);
      pushPair(0, 'VERTEX');
      pushPair(8, layer);
      pushPair(10, fmtNum(p.x));
      pushPair(20, fmtNum(p.y));
      pushPair(30, fmtNum(elevationZ));
    }
    pushPair(0, 'SEQEND');
    pushPair(8, layer);
    entityCount++;
  };

  const emitCircle = (
    layer: string,
    rawCenter: { x: number; y: number },
    radius: number,
    elevationZ = 0
  ) => {
    const p = adj(rawCenter);
    pushPair(0, 'CIRCLE');
    pushPair(8, layer);
    pushPair(10, fmtNum(p.x));
    pushPair(20, fmtNum(p.y));
    pushPair(30, fmtNum(elevationZ));
    pushPair(40, fmtNum(radius));
    entityCount++;
  };

  const emitPoint = (layer: string, rawPt: { x: number; y: number }) => {
    const p = adj(rawPt);
    pushPair(0, 'POINT');
    pushPair(8, layer);
    pushPair(10, fmtNum(p.x));
    pushPair(20, fmtNum(p.y));
    pushPair(30, '0.000');
    entityCount++;
  };

  const emitText = (
    layer: string,
    rawPt: { x: number; y: number },
    text: string,
    height = textHeight,
    rotationDeg = 0
  ) => {
    const clean = sanitizeDxfText(text);
    if (!clean) return;
    const p = adj(rawPt);
    pushPair(0, 'TEXT');
    pushPair(8, layer);
    pushPair(10, fmtNum(p.x));
    pushPair(20, fmtNum(p.y));
    pushPair(30, '0.000');
    pushPair(40, fmtNum(height));
    pushPair(1, clean);
    if (Math.abs(rotationDeg) > 0.05) {
      pushPair(50, rotationDeg.toFixed(1));
    }
    entityCount++;
  };

  // Compute readable midpoint and rotation angle along longest segment
  const linkLabelTransform = (
    pts: Array<{ x: number; y: number }>
  ): { x: number; y: number; angleDeg: number } | null => {
    if (pts.length < 2) return null;
    let bestLen = -1;
    let bestMid = pts[0];
    let bestAngle = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      const dy = pts[i + 1].y - pts[i].y;
      const len = Math.hypot(dx, dy);
      if (len > bestLen) {
        bestLen = len;
        bestMid = {
          x: (pts[i].x + pts[i + 1].x) / 2,
          y: (pts[i].y + pts[i + 1].y) / 2,
        };
        let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (ang > 90) ang -= 180;
        if (ang < -90) ang += 180;
        bestAngle = ang;
      }
    }
    return { x: bestMid.x, y: bestMid.y, angleDeg: bestAngle };
  };

  // 1. Zones
  let zoneCount = 0;
  for (const { z, pts } of zonePolysXY) {
    emitPolyline('INDOPANET_ZONA', pts, true, 0);
    if (includeLabels && z.name) {
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      emitText('INDOPANET_ZONA', { x: cx, y: cy }, z.name, textHeight * 1.15);
    }
    zoneCount++;
  }

  // 2. Links (Pipes, Pumps, Valves)
  let pipeCount = 0;
  let pumpCount = 0;
  let valveCount = 0;

  for (const link of activeLinks) {
    const pts = linkVertsXY.get(link.id) || [];
    if (pts.length < 2) continue;
    const lr = ts?.links[link.id];
    const lbl = linkLabelTransform(pts);

    if (link.type === 'pipe') {
      const p = link as PipeLink;
      emitPolyline('INDOPANET_PIPA', pts, false, 0);
      if (includeLabels && lbl) {
        const flowSuffix = lr ? ` Q=${Math.abs(lr.flow).toFixed(1)}` : '';
        emitText(
          'INDOPANET_PIPA_LABEL',
          { x: lbl.x, y: lbl.y + textHeight * 0.3 },
          `${p.id} DN${Math.round(p.diameter)}${flowSuffix}`,
          textHeight * 0.85,
          lbl.angleDeg
        );
      }
      pipeCount++;
    } else if (link.type === 'pump') {
      emitPolyline('INDOPANET_POMPA', pts, false, 0);
      if (lbl) {
        emitCircle('INDOPANET_POMPA', { x: lbl.x, y: lbl.y }, nodeRadius * 1.15);
        if (includeLabels) {
          const kwSuffix = lr?.pumpPowerKw ? ` ${lr.pumpPowerKw.toFixed(1)}kW` : '';
          emitText(
            'INDOPANET_POMPA',
            { x: lbl.x + nodeRadius * 1.35, y: lbl.y },
            `${link.id} PUMP${kwSuffix}`,
            textHeight * 0.9
          );
        }
      }
      pumpCount++;
    } else {
      emitPolyline('INDOPANET_KATUP', pts, false, 0);
      if (lbl) {
        emitCircle('INDOPANET_KATUP', { x: lbl.x, y: lbl.y }, nodeRadius * 0.9);
        if (includeLabels) {
          emitText(
            'INDOPANET_KATUP',
            { x: lbl.x + nodeRadius * 1.15, y: lbl.y },
            `${link.id} ${link.valveType}`,
            textHeight * 0.85
          );
        }
      }
      valveCount++;
    }
  }

  // 3. Nodes (Junctions, Reservoirs, Tanks)
  let junctionCount = 0;
  let reservoirCount = 0;
  let tankCount = 0;

  for (const node of activeNodes) {
    const p = nodeXY.get(node.id);
    if (!p) continue;
    const nr = ts?.nodes[node.id];
    const zElev = Number.isFinite(node.elevation) ? node.elevation : 0;

    if (node.type === 'junction') {
      emitCircle('INDOPANET_JUNCTION', p, nodeRadius, zElev);
      if (includeLabels) {
        const pSuffix = nr ? ` P=${nr.pressure.toFixed(1)}m` : ` El=${zElev.toFixed(1)}m`;
        emitText(
          'INDOPANET_NODE_LABEL',
          { x: p.x + nodeRadius * 1.25, y: p.y + nodeRadius * 0.2 },
          `${node.id}${pSuffix}`,
          textHeight * 0.85
        );
      }
      junctionCount++;
    } else if (node.type === 'reservoir') {
      emitCircle('INDOPANET_RESERVOIR', p, nodeRadius * 1.5, zElev);
      if (includeLabels) {
        emitText(
          'INDOPANET_NODE_LABEL',
          { x: p.x + nodeRadius * 1.8, y: p.y + nodeRadius * 0.2 },
          `${node.id} (RES H=${node.head.toFixed(1)}m)`,
          textHeight * 0.95
        );
      }
      reservoirCount++;
    } else {
      emitCircle('INDOPANET_TANGKI', p, nodeRadius * 1.45, zElev);
      if (includeLabels) {
        const lv = nr?.tankLevel !== undefined ? nr.tankLevel : node.initLevel;
        emitText(
          'INDOPANET_NODE_LABEL',
          { x: p.x + nodeRadius * 1.7, y: p.y + nodeRadius * 0.2 },
          `${node.id} (TNK L=${lv.toFixed(1)}m)`,
          textHeight * 0.95
        );
      }
      tankCount++;
    }
  }

  // 4. Customer Points
  let customerCount = 0;
  for (const { cp, p } of customerXY) {
    emitPoint('INDOPANET_PELANGGAN', p);
    if (includeLabels && cp.id) {
      emitText(
        'INDOPANET_PELANGGAN',
        { x: p.x + textHeight * 0.3, y: p.y + textHeight * 0.2 },
        cp.id,
        textHeight * 0.55
      );
    }
    customerCount++;
  }

  // Metadata note at bottom-left corner
  emitText(
    'INDOPANET_NODE_LABEL',
    { x: minX, y: minY - textHeight * 2.5 },
    `INDOPANET CAD EXPORT | ${sanitizeDxfText(network.name)} | UTM ${utmZoneId}${useLocalOrigin ? ' (LOCAL ORIGIN)' : ' (WGS84/UTM METERS)'}`,
    textHeight * 0.8
  );

  pushPair(0, 'ENDSEC');
  pushPair(0, 'EOF');

  const dxfText = out.join('\r\n') + '\r\n';
  return {
    dxfText,
    stats: {
      utmZoneId,
      pipeCount,
      pumpCount,
      valveCount,
      junctionCount,
      reservoirCount,
      tankCount,
      customerCount,
      zoneCount,
      entityCount,
      minX: extMinX,
      minY: extMinY,
      maxX: extMaxX,
      maxY: extMaxY,
      originOffsetX,
      originOffsetY,
      textHeight,
    },
  };
}
