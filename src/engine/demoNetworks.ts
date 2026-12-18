import { createDefaultOptions } from './inpParser';
import { DEFAULT_PIPE_LIBRARY } from './pipeLibraryPresets';
import { ControlRule, Curve, CustomerPoint, HydraulicNetwork, LatLngPoint, NetworkLink, NetworkNode, Pattern, SimulationOptions } from './types';
import { latLngToUtm } from './utmProjection';

export type DemoCategory = 'gravity' | 'pump' | 'valve' | 'quality' | 'hybrid';
export type DemoDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface DemoSimulationScenario {
  id: string;
  number: number;
  category: DemoCategory;
  difficulty: DemoDifficulty;
  utmZone: string;
  epsg: number;
  titleId: string;
  titleEn: string;
  location: string;
  systemTypeId: string;
  systemTypeEn: string;
  durationLabelId: string;
  durationLabelEn: string;
  summaryId: string;
  summaryEn: string;
  learningPointsId: string[];
  learningPointsEn: string[];
  recommendedHighlightId: string;
  recommendedHighlightEn: string;
  buildNetwork: () => HydraulicNetwork;
}

const DAILY_RESIDENTIAL_PATTERN: Pattern = { id: 'PAT-HARIAN', description: 'Pola pemakaian air domestik 24 jam (puncak pagi 07:00 & sore 17:00)', category: 'demand', multipliers: [0.45,0.35,0.3,0.35,0.55,0.95,1.35,1.45,1.25,1.05,0.95,0.9,0.95,0.9,0.85,0.95,1.2,1.4,1.3,1.15,0.95,0.8,0.65,0.55] };
const COMMERCIAL_PATTERN: Pattern = { id: 'PAT-NIAGA', description: 'Pola pemakaian niaga/industri 24 jam (aktif 08:00-17:00)', category: 'demand', multipliers: [0.2,0.2,0.2,0.2,0.25,0.4,0.7,1.1,1.45,1.5,1.45,1.35,1.2,1.35,1.45,1.4,1.2,0.85,0.55,0.4,0.3,0.25,0.2,0.2] };
const PUMP_PEAK_SCHEDULE: Pattern = { id: 'PAT-POMPA-PUNCAK', description: 'Jadwal pompa bantu aktif saat jam puncak pagi & sore', category: 'pump', multipliers: [0,0,0,0,0,1,1,1,1,1,0,0,0,0,0,0,1,1,1,1,0,0,0,0] };
const CONSTANT_PATTERN: Pattern = { id: 'PAT-KONSTAN', description: 'Beban industri 24 jam konstan', category: 'demand', multipliers: Array.from({ length: 24 }, () => 1.0) };

function computeUtmPolylineLengthMeters(pts: LatLngPoint[], utmZone: string): number {
  if (pts.length < 2) return 25;
  let total = 0;
  let prev = latLngToUtm(pts[0].lat, pts[0].lng, utmZone);
  for (let i = 1; i < pts.length; i++) {
    const cur = latLngToUtm(pts[i].lat, pts[i].lng, utmZone);
    total += Math.hypot(cur.easting - prev.easting, cur.northing - prev.northing);
    prev = cur;
  }
  return Math.max(20, Math.round(total));
}

function makePipe(nodes: Record<string, NetworkNode>, utmZone: string, id: string, fromNode: string, toNode: string, diameter: number, roughness = 140, vertices: LatLngPoint[] = [], options?: { length?: number; status?: 'Open' | 'Closed' | 'CV'; material?: string; description?: string; tag?: string }): NetworkLink {
  const n1 = nodes[fromNode];
  const n2 = nodes[toNode];
  const autoLen = n1 && n2 ? computeUtmPolylineLengthMeters([{ lat: n1.lat, lng: n1.lng }, ...vertices, { lat: n2.lat, lng: n2.lng }], utmZone) : 200;
  return { id, type: 'pipe', fromNode, toNode, vertices, length: options?.length ?? autoLen, diameter, roughness, minorLoss: 0, status: options?.status ?? 'Open', material: options?.material ?? (diameter >= 200 ? 'HDPE PN10' : 'PVC SNI'), description: options?.description, tag: options?.tag, enabled: true };
}

function createNetworkBase(params: { id: string; name: string; description: string; utmZone: string; nodes: NetworkNode[]; links: NetworkLink[]; patterns?: Pattern[]; curves?: Curve[]; controls?: ControlRule[]; rules?: ControlRule[]; customerPoints?: CustomerPoint[]; optionOverrides?: Partial<SimulationOptions> }): HydraulicNetwork {
  const nodeMap: Record<string, NetworkNode> = {}; for (const n of params.nodes) nodeMap[n.id] = n;
  const linkMap: Record<string, NetworkLink> = {}; for (const l of params.links) linkMap[l.id] = l;
  const patternMap: Record<string, Pattern> = {}; for (const p of params.patterns ?? []) patternMap[p.id] = p;
  const curveMap: Record<string, Curve> = {}; for (const c of params.curves ?? []) curveMap[c.id] = c;
  const customerMap: Record<string, CustomerPoint> = {}; for (const cp of params.customerPoints ?? []) customerMap[cp.id] = cp;
  const opts: SimulationOptions = { ...createDefaultOptions(), flowUnits: 'LPS', headlossFormula: 'H-W', durationHours: 0, hydraulicTimestepHours: 1, patternTimestepHours: 1, reportTimestepHours: 1, qualityType: 'NONE', ...params.optionOverrides };
  return { id: params.id, name: params.name, description: params.description, options: opts, patterns: patternMap, curves: curveMap, controls: params.controls ?? [], rules: params.rules ?? [], nodes: nodeMap, links: linkMap, customerPoints: customerMap, pipeLibrary: DEFAULT_PIPE_LIBRARY.map((p) => ({ ...p })), pumpLibrary: [], customAttributes: [], selectionSets: [], bookmarks: [], zones: [], coordinateBounds: { isSchematic: false, projectionStatus: 'wgs84', preferredUtmZone: params.utmZone, displayCrs: 'UTM' } };
}

function toNodeMap(list: NetworkNode[]): Record<string, NetworkNode> { const m: Record<string, NetworkNode> = {}; for (const n of list) m[n.id] = n; return m; }

export const DEMO_SIMULATION_SCENARIOS: DemoSimulationScenario[] = [
  {
    id: "demo-01-gravity-branch", number: 1, category: "gravity", difficulty: "beginner", utmZone: "48S", epsg: 32748,
    titleId: "Gravitasi Murni Cabang (Zona Perbukitan)", titleEn: "Pure Gravity Branching System (Hillside Zone)", location: "Zona Perbukitan · UTM 48S",
    systemTypeId: "Gravitasi Murni · Cabang", systemTypeEn: "Pure Gravity · Branching", durationLabelId: "Steady-State (Sesaat)", durationLabelEn: "Steady-State (Snapshot)",
    summaryId: "Jaringan air minum dasar yang mengalirkan air dari mata air dataran tinggi (R-01) menuju 6 titik persimpangan jalan hanya dengan energi gravitasi mengikuti kontur koridor jalan.", summaryEn: "Foundational gravity water network conveying flow from a highland spring reservoir (R-01) to 6 street junctions following road corridors with zero pumps.",
    learningPointsId: ["Amati hubungan Elevasi (m) dan Tekanan (m) di tiap simpang: elevasi lebih rendah menghasilkan tekanan statis lebih besar.", "Perhatikan kehilangan energi (Headloss) di sepanjang pipa berbelok P-01 hingga P-06 mengikuti geometri jalan.", "Klik kanan pipa P-01 lalu buka Profil Ketinggian untuk meninjau kemiringan lintasan pipa terhadap kontur tanah."], learningPointsEn: ["Compare Elevation (m) vs Pressure (m) at each intersection: lower terrain yields higher static pressure.", "Observe friction headloss along road-aligned pipes P-01 through P-06.", "Right-click pipe P-01 and open Elevation Profile to inspect terrain slope along the corridor."],
    recommendedHighlightId: "Latihan pertama memahami Head, Elevasi, Tekanan, dan Headloss pada jalur jalan.", recommendedHighlightEn: "Ideal first exercise to learn Head, Elevation, Pressure, and Headloss on road paths.",
    buildNetwork: () => {
      const utmZone = "48S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -6.81035, "lng": 107.617826, "elevation": 1263.0, "head": 1287.0, "description": "Reservoir Mata Air Hulu", "tag": "Sumber"},
        {"id": "J-01", "type": "junction", "lat": -6.811632, "lng": 107.619738, "elevation": 1258.0, "baseDemand": 2.4, "description": "Simpang Layanan J-01", "tag": "Distribusi"},
        {"id": "J-02", "type": "junction", "lat": -6.811391, "lng": 107.617464, "elevation": 1257.0, "baseDemand": 1.8, "description": "Simpang Layanan J-02", "tag": "Distribusi"},
        {"id": "J-03", "type": "junction", "lat": -6.811361, "lng": 107.620576, "elevation": 1259.0, "baseDemand": 1.8, "description": "Simpang Layanan J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": -6.812698, "lng": 107.618977, "elevation": 1249.0, "baseDemand": 2.4, "description": "Simpang Layanan J-04", "tag": "Distribusi"},
        {"id": "J-05", "type": "junction", "lat": -6.813597, "lng": 107.621028, "elevation": 1243.0, "baseDemand": 2.1, "description": "Simpang Layanan J-05", "tag": "Distribusi"},
        {"id": "J-06", "type": "junction", "lat": -6.812236, "lng": 107.617863, "elevation": 1253.0, "baseDemand": 1.8, "description": "Simpang Layanan J-06", "tag": "Distribusi"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        makePipe(nm, utmZone, "P-01", "R-01", "J-01", 150, 140, [{"lat": -6.810868, "lng": 107.617696}, {"lat": -6.811016, "lng": 107.618093}, {"lat": -6.81075, "lng": 107.619117}, {"lat": -6.810716, "lng": 107.619439}, {"lat": -6.811099, "lng": 107.620088}]),
        makePipe(nm, utmZone, "P-02", "R-01", "J-02", 125, 140, [{"lat": -6.811062, "lng": 107.617629}]),
        makePipe(nm, utmZone, "P-03", "J-01", "J-03", 125, 140, [{"lat": -6.811099, "lng": 107.620088}]),
        makePipe(nm, utmZone, "P-04", "J-01", "J-04", 100, 140, [{"lat": -6.812806, "lng": 107.619237}]),
        makePipe(nm, utmZone, "P-05", "J-01", "J-05", 100, 140, [{"lat": -6.812806, "lng": 107.619237}]),
        makePipe(nm, utmZone, "P-06", "J-04", "J-06", 100, 140, []),
      ];
      return createNetworkBase({
        id: "demo_01_gravity_branch", name: "Demo 01 - Gravitasi Murni Cabang", description: "Sistem gravitasi cabang mengikuti koridor jalan perbukitan (UTM 48S).", utmZone, nodes, links,
      });
    },
  },
  {
    id: "demo-02-gravity-loop", number: 2, category: "gravity", difficulty: "beginner", utmZone: "50S", epsg: 32750,
    titleId: "Jaringan Gravitasi Loop Tertutup (Ring Main)", titleEn: "Looped Gravity Distribution Network (Ring Main)", location: "Kawasan Lereng · UTM 50S",
    systemTypeId: "Gravitasi · Sistem Loop", systemTypeEn: "Gravity · Looped Ring", durationLabelId: "Steady-State (Sesaat)", durationLabelEn: "Steady-State (Snapshot)",
    summaryId: "Jaringan pipa melingkar (ring main) mengikuti blok jalan sehingga air mengalir dari dua arah, menjaga tekanan tetap stabil saat satu ruas pipa diisolasi.", summaryEn: "Looped distribution grid aligned with street blocks enabling dual-path flow so pressures stay balanced even during single-pipe isolation.",
    learningPointsId: ["Amati arah panah aliran pada cincin pipa: debit otomatis terbagi mengikuti jalur hambatan terkecil.", "Ubah status salah satu pipa lingkar menjadi \"Closed\" lalu klik Simulasikan untuk menguji keandalan sistem loop.", "Bandingkan kecepatan aliran (m/s) pada pipa feeder utama terhadap pipa lingkar distribusi."], learningPointsEn: ["Observe flow direction arrows around the street loop as flow splits along paths of least resistance.", "Set any loop pipe status to \"Closed\" and re-simulate to test ring redundancy.", "Compare flow velocity (m/s) in the main feeder vs secondary loop pipes."],
    recommendedHighlightId: "Uji keandalan sistem loop dengan menutup sementara salah satu ruas jalan.", recommendedHighlightEn: "Test loop redundancy by temporarily isolating any single street pipe.",
    buildNetwork: () => {
      const utmZone = "50S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -8.502024, "lng": 115.252751, "elevation": 223.0, "head": 254.0, "description": "Reservoir Gravitasi Utama", "tag": "Sumber"},
        {"id": "J-01", "type": "junction", "lat": -8.505607, "lng": 115.252206, "elevation": 219.0, "baseDemand": 3.2, "description": "Simpul Distribusi J-01", "tag": "Loop Utama"},
        {"id": "J-02", "type": "junction", "lat": -8.505967, "lng": 115.251113, "elevation": 213.0, "baseDemand": 3.6, "description": "Simpul Distribusi J-02", "tag": "Loop Utama"},
        {"id": "J-03", "type": "junction", "lat": -8.506329, "lng": 115.253869, "elevation": 208.0, "baseDemand": 2.8, "description": "Simpul Distribusi J-03", "tag": "Loop Utama"},
        {"id": "J-04", "type": "junction", "lat": -8.504493, "lng": 115.253744, "elevation": 202.0, "baseDemand": 3.2, "description": "Simpul Distribusi J-04", "tag": "Loop Utama"},
        {"id": "J-05", "type": "junction", "lat": -8.505381, "lng": 115.253959, "elevation": 205.0, "baseDemand": 3.6, "description": "Simpul Distribusi J-05", "tag": "Loop Utama"},
        {"id": "J-06", "type": "junction", "lat": -8.50425, "lng": 115.252289, "elevation": 222.0, "baseDemand": 2.8, "description": "Simpul Distribusi J-06", "tag": "Loop Utama"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        makePipe(nm, utmZone, "P-01", "J-01", "J-02", 150, 140, [{"lat": -8.505813, "lng": 115.252299}, {"lat": -8.506211, "lng": 115.252302}, {"lat": -8.506165, "lng": 115.251721}, {"lat": -8.505971, "lng": 115.251343}]),
        makePipe(nm, utmZone, "P-02", "J-02", "J-03", 150, 140, [{"lat": -8.505971, "lng": 115.251343}, {"lat": -8.506165, "lng": 115.251721}, {"lat": -8.506226, "lng": 115.25268}, {"lat": -8.506318, "lng": 115.253113}]),
        makePipe(nm, utmZone, "P-03", "J-03", "J-01", 150, 140, [{"lat": -8.506318, "lng": 115.253113}, {"lat": -8.506226, "lng": 115.25268}, {"lat": -8.506211, "lng": 115.252302}, {"lat": -8.505813, "lng": 115.252299}]),
        makePipe(nm, utmZone, "P-04", "R-01", "J-04", 200, 140, [{"lat": -8.503264, "lng": 115.252802}, {"lat": -8.503389, "lng": 115.252842}]),
        makePipe(nm, utmZone, "P-05", "J-04", "J-05", 150, 140, [{"lat": -8.504948, "lng": 115.253929}]),
        makePipe(nm, utmZone, "P-06", "J-05", "J-03", 125, 140, [{"lat": -8.506267, "lng": 115.253915}]),
        makePipe(nm, utmZone, "P-07", "J-01", "J-06", 125, 140, [{"lat": -8.505412, "lng": 115.252317}, {"lat": -8.505186, "lng": 115.252262}]),
      ];
      return createNetworkBase({
        id: "demo_02_gravity_loop", name: "Demo 02 - Gravitasi Loop Tertutup", description: "Jaringan distribusi loop gravitasi mengikuti koridor jalan (UTM 50S).", utmZone, nodes, links,
      });
    },
  },
  {
    id: "demo-03-gravity-eps-24h", number: 3, category: "gravity", difficulty: "beginner", utmZone: "49S", epsg: 32749,
    titleId: "Gravitasi 24 Jam (EPS) & Pola Pemakaian Harian", titleEn: "24-Hour EPS Gravity & Daily Demand Pattern", location: "Dataran Tinggi · UTM 49S",
    systemTypeId: "Gravitasi · EPS 24 Jam", systemTypeEn: "Gravity · 24h EPS", durationLabelId: "24 Jam (per 1 jam)", durationLabelEn: "24 Hours (1h step)",
    summaryId: "Memodelkan dinamika debit dan tekanan selama 24 jam penuh mengikuti pola pemakaian air domestik dan niaga (puncak pagi 07:00 & sore 17:00, minimum dini hari 02:00).", summaryEn: "Models 24-hour dynamic pressure and flow swings driven by residential and commercial demand curves (morning/evening peaks vs night lows).",
    learningPointsId: ["Gunakan tombol Play (▶) di toolbar untuk memutar animasi tekanan dari jam 00:00 hingga 24:00.", "Bandingkan tekanan simpang layanan pada jam 02:00 (beban rendah) terhadap jam 07:00 (beban puncak).", "Buka Data Operasional → Pola Waktu untuk meninjau grafik pengali PAT-HARIAN dan PAT-NIAGA."], learningPointsEn: ["Use the Play (▶) control in the toolbar to animate pressures from 00:00 to 24:00.", "Compare junction pressures at 02:00 (off-peak) vs 07:00 (morning peak).", "Open Operational Data → Patterns to inspect PAT-HARIAN and PAT-NIAGA multiplier curves."],
    recommendedHighlightId: "Putar timeline EPS 24 jam untuk melihat fluktuasi tekanan puncak pagi vs malam.", recommendedHighlightEn: "Play the 24h EPS timeline to observe peak vs night pressure variations.",
    buildNetwork: () => {
      const utmZone = "49S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -7.875712, "lng": 112.522351, "elevation": 923.0, "head": 939.0, "description": "Reservoir Gravitasi Utama", "tag": "Sumber"},
        {"id": "J-01", "type": "junction", "lat": -7.874958, "lng": 112.526311, "elevation": 897.0, "baseDemand": 3.2, "description": "Simpul Distribusi J-01", "tag": "Loop Utama", "patternId": "PAT-HARIAN"},
        {"id": "J-02", "type": "junction", "lat": -7.873337, "lng": 112.525637, "elevation": 897.0, "baseDemand": 3.6, "description": "Simpul Distribusi J-02", "tag": "Loop Utama", "patternId": "PAT-HARIAN"},
        {"id": "J-03", "type": "junction", "lat": -7.873422, "lng": 112.524439, "elevation": 905.0, "baseDemand": 2.8, "description": "Simpul Distribusi J-03", "tag": "Loop Utama", "patternId": "PAT-NIAGA"},
        {"id": "J-04", "type": "junction", "lat": -7.874935, "lng": 112.524487, "elevation": 907.0, "baseDemand": 3.2, "description": "Simpul Distribusi J-04", "tag": "Loop Utama", "patternId": "PAT-HARIAN"},
        {"id": "J-05", "type": "junction", "lat": -7.875786, "lng": 112.524407, "elevation": 907.0, "baseDemand": 3.6, "description": "Simpul Distribusi J-05", "tag": "Loop Utama", "patternId": "PAT-HARIAN"},
        {"id": "J-06", "type": "junction", "lat": -7.874958, "lng": 112.527638, "elevation": 888.0, "baseDemand": 2.8, "description": "Simpul Distribusi J-06", "tag": "Loop Utama", "patternId": "PAT-HARIAN"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        makePipe(nm, utmZone, "P-01", "J-01", "J-02", 150, 140, [{"lat": -7.87329, "lng": 112.526309}]),
        makePipe(nm, utmZone, "P-02", "J-02", "J-03", 150, 140, []),
        makePipe(nm, utmZone, "P-03", "J-03", "J-04", 150, 140, [{"lat": -7.874346, "lng": 112.524519}]),
        makePipe(nm, utmZone, "P-04", "J-04", "J-01", 150, 140, []),
        makePipe(nm, utmZone, "P-05", "R-01", "J-05", 200, 140, [{"lat": -7.876094, "lng": 112.524384}]),
        makePipe(nm, utmZone, "P-06", "J-05", "J-04", 125, 140, []),
        makePipe(nm, utmZone, "P-07", "J-01", "J-06", 125, 140, []),
      ];
      return createNetworkBase({
        id: "demo_03_gravity_eps_24h", name: "Demo 03 - Gravitasi EPS 24 Jam", description: "Simulasi gravitasi EPS 24 jam pola domestik & niaga (UTM 49S).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN, COMMERCIAL_PATTERN],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-04-gravity-floating-tank", number: 4, category: "gravity", difficulty: "beginner", utmZone: "53S", epsg: 32753,
    titleId: "Gravitasi dengan Tangki Penyeimbang (Floating Tank)", titleEn: "Gravity Network with Balancing Tank (Floating Tank)", location: "Koridor Perbukitan · UTM 53S",
    systemTypeId: "Gravitasi · Tangki Penyeimbang", systemTypeEn: "Gravity · Balancing Tank", durationLabelId: "24 Jam (EPS)", durationLabelEn: "24 Hours (EPS)",
    summaryId: "Reservoir hulu mengisi Tangki Penyeimbang (T-01) saat malam hari ketika kebutuhan rendah, lalu T-01 berbalik menyuplai jaringan distribusi saat beban puncak siang dan sore.", summaryEn: "Upstream reservoir fills Balancing Tank (T-01) at night when demand drops, and T-01 discharges back into the road loop during peak hours.",
    learningPointsId: ["Klik Tangki T-01 dan amati grafik perubahan Tinggi Muka Air (Level) sepanjang 24 jam.", "Perhatikan aliran pipa P-TANK yang otomatis masuk saat dini hari dan berbalik keluar saat jam puncak.", "Pelajari peran diameter tangki (12 m) & elevasi dasar dalam meredam fluktuasi tekanan."], learningPointsEn: ["Select Tank T-01 to plot its water level rising at night and draining during peaks.", "Watch flow direction in P-TANK reverse between filling (night) and supplying (peak).", "Learn how tank storage volume and elevation stabilize downstream pressure."],
    recommendedHighlightId: "Amati pipa penghubung tangki P-TANK yang otomatis berganti arah isi/suplai.", recommendedHighlightEn: "Watch connector pipe P-TANK automatically reverse between filling and supply.",
    buildNetwork: () => {
      const utmZone = "53S";
      const nodes: NetworkNode[] = [
        {"id": "J-02", "type": "junction", "lat": -0.862879, "lng": 134.062887, "elevation": 12.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-02", "tag": "Distribusi"},
        {"id": "J-03", "type": "junction", "lat": -0.863171, "lng": 134.063716, "elevation": 12.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": -0.866523, "lng": 134.062656, "elevation": 12.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-04", "tag": "Distribusi"},
        {"id": "J-05", "type": "junction", "lat": -0.866156, "lng": 134.061641, "elevation": 16.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-05", "tag": "Distribusi"},
        {"id": "J-06", "type": "junction", "lat": -0.865752, "lng": 134.060663, "elevation": 18.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-06", "tag": "Distribusi"},
        {"id": "J-07", "type": "junction", "lat": -0.863887, "lng": 134.060354, "elevation": 18.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-07", "tag": "Distribusi"},
        {"id": "J-08", "type": "junction", "lat": -0.863177, "lng": 134.060755, "elevation": 18.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-08", "tag": "Distribusi"},
        {"id": "J-01", "type": "junction", "lat": -0.862384, "lng": 134.061182, "elevation": 18.0, "baseDemand": 1.8, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-01", "tag": "Distribusi"},
        {"id": "R-01", "type": "reservoir", "lat": -0.859234, "lng": 134.062143, "elevation": 52.0, "head": 54.0, "description": "Reservoir Gravitasi Hulu", "tag": "Sumber"},
        {"id": "J-09", "type": "junction", "lat": -0.860388, "lng": 134.06179, "elevation": 18.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-09", "tag": "Distribusi"},
        {"id": "J-10", "type": "junction", "lat": -0.86147, "lng": 134.062015, "elevation": 18.0, "baseDemand": 2.2, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-10", "tag": "Distribusi"},
        {"id": "T-01", "type": "tank", "lat": -0.863641, "lng": 134.064855, "elevation": 42.0, "initLevel": 3.2, "minLevel": 0.5, "maxLevel": 5.5, "diameter": 12, "description": "Tangki Penyeimbang 550 m³", "tag": "Penyimpanan", "minVolume": 0, "canOverflow": false},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        makePipe(nm, utmZone, "P-01", "J-02", "J-03", 125, 140, []),
        makePipe(nm, utmZone, "P-02", "J-03", "J-04", 125, 140, [{"lat": -0.864863, "lng": 134.063243}]),
        makePipe(nm, utmZone, "P-03", "J-04", "J-05", 125, 140, []),
        makePipe(nm, utmZone, "P-04", "J-05", "J-06", 125, 140, [{"lat": -0.866223, "lng": 134.061815}, {"lat": -0.866278, "lng": 134.061791}, {"lat": -0.865821, "lng": 134.060631}]),
        makePipe(nm, utmZone, "P-05", "J-06", "J-07", 125, 140, [{"lat": -0.865116, "lng": 134.059467}, {"lat": -0.864938, "lng": 134.059496}, {"lat": -0.864455, "lng": 134.060001}]),
        makePipe(nm, utmZone, "P-06", "J-07", "J-08", 125, 140, []),
        makePipe(nm, utmZone, "P-07", "J-08", "J-01", 125, 140, []),
        makePipe(nm, utmZone, "P-08", "J-01", "J-02", 125, 140, [{"lat": -0.862622, "lng": 134.062142}]),
        makePipe(nm, utmZone, "P-09", "R-01", "J-09", 150, 135, [], {"description": "Pipa transmisi utama"}),
        makePipe(nm, utmZone, "P-10", "J-09", "J-10", 125, 140, [{"lat": -0.860778, "lng": 134.061776}]),
        makePipe(nm, utmZone, "P-11", "J-10", "J-01", 125, 140, [{"lat": -0.861551, "lng": 134.061771}, {"lat": -0.86169, "lng": 134.06159}]),
        makePipe(nm, utmZone, "P-TANK", "J-03", "T-01", 200, 145, [], {"description": "Pipa masuk/keluar tangki penyeimbang"}),
      ];
      return createNetworkBase({
        id: "demo_04_gravity_floating_tank", name: "Demo 04 - Gravitasi + Tangki Penyeimbang", description: "Simulasi tangki penyeimbang (floating tank) 24 jam (UTM 53S).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-05-pump-direct-1pt", number: 5, category: "pump", difficulty: "beginner", utmZone: "54S", epsg: 32754,
    titleId: "Pompa Booster Langsung (Kurva 1-Titik)", titleEn: "Direct Booster Pumping Network (1-Point Curve)", location: "Dataran Rendah Pesisir · UTM 54S",
    systemTypeId: "Pompa · Kurva 1-Titik", systemTypeEn: "Pump · 1-Point Curve", durationLabelId: "24 Jam (EPS)", durationLabelEn: "24 Hours (EPS)",
    summaryId: "Pada kawasan dataran pesisir yang datar, gaya gravitasi tidak memadai. Pompa booster inline (PMP-01) dengan kurva 1-titik (20 LPS @ 34 m) mendorong air langsung ke loop jalan.", summaryEn: "On flat coastal terrain where gravity is insufficient, inline booster pump (PMP-01) with a 1-point curve (20 LPS @ 34 m) feeds directly into the street distribution loop.",
    learningPointsId: ["Klik Pompa PMP-01 untuk memeriksa titik desain (20 LPS, Head 34 m) dan Head operasi aktual.", "Amati kenaikan Head pompa saat beban malam rendah sehingga tekanan jaringan meningkat.", "Buka Data Operasional → Kurva Pompa untuk melihat kurva parabola otomatis dari 1 titik."], learningPointsEn: ["Click Pump PMP-01 to inspect its design duty (20 LPS @ 34 m) and operating head.", "Observe pump head rising during night lows, increasing network static pressure.", "Open Operational Data → Curves to inspect the synthesized parabolic pump curve."],
    recommendedHighlightId: "Contoh paling ringkas memahami kurva pompa 1-titik pada kawasan datar.", recommendedHighlightEn: "Simplest example for understanding 1-point booster pumping on flat land.",
    buildNetwork: () => {
      const utmZone = "54S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -2.595083, "lng": 140.668579, "elevation": 18.0, "head": 20.0, "description": "Reservoir Clearwell IPA", "tag": "IPA"},
        {"id": "J-01", "type": "junction", "lat": -2.594837, "lng": 140.668367, "elevation": 19.0, "baseDemand": 0, "description": "Header Keluaran Stasiun Pompa", "tag": "Stasiun Pompa"},
        {"id": "J-03", "type": "junction", "lat": -2.59196, "lng": 140.665982, "elevation": 23.0, "baseDemand": 3.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": -2.592523, "lng": 140.666936, "elevation": 23.0, "baseDemand": 3.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-04", "tag": "Distribusi"},
        {"id": "J-05", "type": "junction", "lat": -2.591641, "lng": 140.667297, "elevation": 23.0, "baseDemand": 3.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-05", "tag": "Distribusi"},
        {"id": "J-06", "type": "junction", "lat": -2.590849, "lng": 140.66743, "elevation": 23.0, "baseDemand": 3.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-06", "tag": "Distribusi"},
        {"id": "J-02", "type": "junction", "lat": -2.594381, "lng": 140.667972, "elevation": 21.0, "baseDemand": 3.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-02", "tag": "Distribusi"},
        {"id": "J-07", "type": "junction", "lat": -2.593543, "lng": 140.667456, "elevation": 23.0, "baseDemand": 3.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-07", "tag": "Distribusi"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        {"id": "PMP-01", "type": "pump", "fromNode": "R-01", "toNode": "J-01", "vertices": [], "pumpType": "1-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Booster Kurva 1-Titik", "tag": "Pompa", "enabled": true, "curveId": "CRV-PMP01", "designFlow": 20, "designHead": 34},
        makePipe(nm, utmZone, "P-01", "J-01", "J-02", 150, 145, [], {"description": "Pipa Induk Keluaran Pompa"}),
        makePipe(nm, utmZone, "P-02", "J-03", "J-04", 150, 140, [{"lat": -2.592013, "lng": 140.665977}, {"lat": -2.592157, "lng": 140.666075}, {"lat": -2.592418, "lng": 140.66609}, {"lat": -2.592479, "lng": 140.666137}, {"lat": -2.592804, "lng": 140.666967}]),
        makePipe(nm, utmZone, "P-03", "J-04", "J-05", 150, 140, []),
        makePipe(nm, utmZone, "P-04", "J-05", "J-06", 150, 140, [{"lat": -2.591342, "lng": 140.667399}]),
        makePipe(nm, utmZone, "P-05", "J-06", "J-03", 125, 140, [{"lat": -2.591425, "lng": 140.667379}, {"lat": -2.591259, "lng": 140.666719}, {"lat": -2.591222, "lng": 140.666331}, {"lat": -2.591586, "lng": 140.666177}, {"lat": -2.591641, "lng": 140.666048}]),
        makePipe(nm, utmZone, "P-06", "J-02", "J-07", 125, 140, []),
        makePipe(nm, utmZone, "P-07", "J-07", "J-03", 125, 140, [{"lat": -2.592804, "lng": 140.666967}, {"lat": -2.592466, "lng": 140.666115}, {"lat": -2.592157, "lng": 140.666075}, {"lat": -2.592013, "lng": 140.665977}]),
        makePipe(nm, utmZone, "P-08", "J-03", "J-05", 125, 140, [{"lat": -2.591641, "lng": 140.666048}, {"lat": -2.591586, "lng": 140.666177}, {"lat": -2.591265, "lng": 140.666288}, {"lat": -2.591212, "lng": 140.666364}, {"lat": -2.59132, "lng": 140.667024}, {"lat": -2.591425, "lng": 140.667379}]),
      ];
      return createNetworkBase({
        id: "demo_05_pump_direct_1pt", name: "Demo 05 - Pompa Booster Kurva 1-Titik", description: "Pemompaan langsung kurva 1-titik pada jaringan jalan datar (UTM 54S).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN],
        curves: [{ id: 'CRV-PMP01', curveType: 'PUMP', description: 'Kurva 1-Titik Booster (20 LPS @ 34 m)', points: [{ x: 20, y: 34 }] }],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-06-pump-tank-controls", number: 6, category: "pump", difficulty: "beginner", utmZone: "48S", epsg: 32748,
    titleId: "Pompa 3-Titik ke Tangki Menara + Kontrol Level", titleEn: "3-Point Pump to Elevated Tank + Level Controls", location: "Dataran Landai · UTM 48S",
    systemTypeId: "Pompa · Tangki + Kontrol Level", systemTypeEn: "Pump · Tank + Level Controls", durationLabelId: "24 Jam (EPS)", durationLabelEn: "24 Hours (EPS)",
    summaryId: "Skema standar SPAM perkotaan: pompa kurva 3-titik mengisi Tangki Menara (T-01), mati otomatis saat level mencapai 4.8 m, dan menyala kembali di bawah 1.5 m.", summaryEn: "Standard utility operation: a 3-point pump fills elevated tank T-01, shutting off automatically at 4.8 m and restarting below 1.5 m.",
    learningPointsId: ["Buka Data Operasional → Kontrol Sederhana untuk melihat aturan otomatis ON/OFF pompa.", "Putar simulasi 24 jam dan pantau status PMP-01 berganti antara Open (ON) dan Closed (OFF).", "Perhatikan pelanggan tetap menerima tekanan stabil dari menara meskipun pompa sedang berhenti."], learningPointsEn: ["Open Operational Data → Simple Controls to review tank-level pump triggers.", "Run 24h playback and watch PMP-01 cycle cleanly between Open and Closed.", "Verify that distribution nodes maintain steady pressure while the pump is OFF."],
    recommendedHighlightId: "Pola operasi standar SPAM: pompa isi menara otomatis + distribusi gravitasi.", recommendedHighlightEn: "Classic utility pattern: level-controlled pumping + gravity tower supply.",
    buildNetwork: () => {
      const utmZone = "48S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -6.480175, "lng": 106.845111, "elevation": 128.0, "head": 130.0, "description": "Ground Reservoir IPA", "tag": "IPA"},
        {"id": "J-01", "type": "junction", "lat": -6.480521, "lng": 106.845012, "elevation": 129.0, "baseDemand": 0, "description": "Header Pompa Transmisi", "tag": "Pompa"},
        {"id": "T-01", "type": "tank", "lat": -6.481423, "lng": 106.844695, "elevation": 167.0, "initLevel": 2.4, "minLevel": 0.5, "maxLevel": 5.5, "diameter": 10, "description": "Menara Air Distribusi", "tag": "Menara", "minVolume": 0, "canOverflow": false},
        {"id": "J-02", "type": "junction", "lat": -6.482135, "lng": 106.84503, "elevation": 133.0, "baseDemand": 3.8, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-02", "tag": "Distribusi"},
        {"id": "J-03", "type": "junction", "lat": -6.482246, "lng": 106.846352, "elevation": 128.0, "baseDemand": 3.8, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": -6.483415, "lng": 106.845821, "elevation": 137.0, "baseDemand": 3.8, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-04", "tag": "Distribusi"},
        {"id": "J-05", "type": "junction", "lat": -6.484799, "lng": 106.845569, "elevation": 136.0, "baseDemand": 3.8, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-05", "tag": "Distribusi"},
        {"id": "J-06", "type": "junction", "lat": -6.484938, "lng": 106.846334, "elevation": 137.0, "baseDemand": 3.8, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-06", "tag": "Distribusi"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        {"id": "PMP-01", "type": "pump", "fromNode": "R-01", "toNode": "J-01", "vertices": [], "pumpType": "3-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Pengisi Menara Air", "tag": "Pompa", "enabled": true, "curveId": "CRV-TANK"},
        makePipe(nm, utmZone, "P-TR", "J-01", "T-01", 200, 145, [{"lat": -6.481032, "lng": 106.844866}], {"description": "Pipa Transmisi Naik ke Menara"}),
        makePipe(nm, utmZone, "P-01", "J-03", "J-04", 150, 140, [{"lat": -6.482284, "lng": 106.846093}, {"lat": -6.482577, "lng": 106.846082}, {"lat": -6.482555, "lng": 106.845999}, {"lat": -6.482605, "lng": 106.84581}, {"lat": -6.48294, "lng": 106.845963}, {"lat": -6.483114, "lng": 106.845879}]),
        makePipe(nm, utmZone, "P-02", "J-04", "J-02", 150, 140, [{"lat": -6.483343, "lng": 106.845261}, {"lat": -6.482941, "lng": 106.84513}, {"lat": -6.482223, "lng": 106.844804}]),
        makePipe(nm, utmZone, "P-03", "J-02", "J-03", 150, 140, [{"lat": -6.481941, "lng": 106.845528}, {"lat": -6.482605, "lng": 106.84581}, {"lat": -6.482555, "lng": 106.845999}, {"lat": -6.482577, "lng": 106.846082}, {"lat": -6.482284, "lng": 106.846093}]),
        makePipe(nm, utmZone, "P-04", "T-01", "J-02", 200, 140, [{"lat": -6.481702, "lng": 106.844646}, {"lat": -6.482223, "lng": 106.844804}]),
        makePipe(nm, utmZone, "P-05", "J-04", "J-05", 150, 140, []),
        makePipe(nm, utmZone, "P-06", "J-05", "J-06", 150, 140, []),
      ];
      return createNetworkBase({
        id: "demo_06_pump_tank_controls", name: "Demo 06 - Pompa 3-Titik + Tangki Otomatis", description: "Pompa 3-titik ke tangki menara dengan kontrol level otomatis (UTM 48S).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN],
        curves: [{ id: 'CRV-TANK', curveType: 'PUMP', description: 'Kurva Pompa 3-Titik Menara', points: [{ x: 0, y: 54 }, { x: 22, y: 44 }, { x: 42, y: 22 }] }],
        controls: [{"id": "ctl-06-1", "enabled": true, "text": "LINK PMP-01 CLOSED IF NODE T-01 ABOVE 4.8"}, {"id": "ctl-06-2", "enabled": true, "text": "LINK PMP-01 OPEN IF NODE T-01 BELOW 1.5"}],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-07-parallel-pumps", number: 7, category: "pump", difficulty: "intermediate", utmZone: "50S", epsg: 32750,
    titleId: "Dua Pompa Booster Paralel (Duty + Assist)", titleEn: "Parallel Booster Pumps (Duty + Peak Assist)", location: "Koridor Perkotaan Datar · UTM 50S",
    systemTypeId: "Pompa · Susunan Paralel", systemTypeEn: "Pump · Parallel Array", durationLabelId: "24 Jam (EPS)", durationLabelEn: "24 Hours (EPS)",
    summaryId: "Dua pompa beroperasi paralel di koridor stasiun pompa: PMP-01 (Duty) aktif 24 jam penuh, sementara PMP-02 (Assist) aktif terjadwal pada jam puncak pagi dan sore.", summaryEn: "Two pumps arranged in parallel: PMP-01 runs 24 hours continuously while PMP-02 joins via schedule during morning and evening peak hours.",
    learningPointsId: ["Bandingkan debit total stasiun pada jam 02:00 (1 pompa) vs jam 07:00 (2 pompa paralel aktif).", "Pelajari kaidah pompa paralel: Head relatif seragam, sedangkan kapasitas Debit (Q) bertambah.", "Periksa jadwal pengoperasian PAT-POMPA-PUNCAK pada properti pompa PMP-02."], learningPointsEn: ["Compare station flow at 02:00 (single duty pump) vs 07:00 (parallel duty + assist).", "Verify the parallel pump law: combined discharge increases at nearly constant head.", "Inspect the PAT-POMPA-PUNCAK schedule attached to PMP-02."],
    recommendedHighlightId: "Amati kontribusi pompa bantu paralel menjaga tekanan saat beban puncak.", recommendedHighlightEn: "Observe the assist pump stabilizing peak-hour network pressures.",
    buildNetwork: () => {
      const utmZone = "50S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -5.146145, "lng": 119.444413, "elevation": 4.0, "head": 6.0, "description": "Reservoir Clearwell IPA", "tag": "IPA"},
        {"id": "J-01", "type": "junction", "lat": -5.146511, "lng": 119.444319, "elevation": 5.0, "baseDemand": 0, "description": "Header Keluaran Stasiun Pompa", "tag": "Stasiun Pompa"},
        {"id": "J-03", "type": "junction", "lat": -5.150358, "lng": 119.443369, "elevation": 5.0, "baseDemand": 6.5, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": -5.149948, "lng": 119.442314, "elevation": 5.0, "baseDemand": 6.5, "patternId": "PAT-NIAGA", "description": "Simpul Layanan J-04", "tag": "Distribusi"},
        {"id": "J-05", "type": "junction", "lat": -5.150296, "lng": 119.44142, "elevation": 6.0, "baseDemand": 6.5, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-05", "tag": "Distribusi"},
        {"id": "J-06", "type": "junction", "lat": -5.151397, "lng": 119.441401, "elevation": 5.0, "baseDemand": 6.5, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-06", "tag": "Distribusi"},
        {"id": "J-02", "type": "junction", "lat": -5.149944, "lng": 119.444072, "elevation": 5.0, "baseDemand": 6.5, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-02", "tag": "Distribusi"},
        {"id": "J-07", "type": "junction", "lat": -5.151002, "lng": 119.445017, "elevation": 7.0, "baseDemand": 6.5, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-07", "tag": "Distribusi"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        {"id": "PMP-01", "type": "pump", "fromNode": "R-01", "toNode": "J-01", "vertices": [{"lat": -5.146336, "lng": 119.444397}], "pumpType": "3-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Duty Paralel (24 Jam)", "tag": "Pompa", "enabled": true, "curveId": "CRV-PAR"},
        {"id": "PMP-02", "type": "pump", "fromNode": "R-01", "toNode": "J-01", "vertices": [{"lat": -5.14632, "lng": 119.444335}], "pumpType": "3-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Assist Paralel (Jam Puncak)", "tag": "Pompa", "enabled": true, "curveId": "CRV-PAR", "patternId": "PAT-POMPA-PUNCAK"},
        makePipe(nm, utmZone, "P-01", "J-01", "J-02", 200, 145, [{"lat": -5.147293, "lng": 119.444117}, {"lat": -5.148346, "lng": 119.443937}, {"lat": -5.148414, "lng": 119.44408}, {"lat": -5.148484, "lng": 119.444097}, {"lat": -5.149251, "lng": 119.443841}, {"lat": -5.149783, "lng": 119.443547}], {"description": "Pipa Induk Keluaran Pompa"}),
        makePipe(nm, utmZone, "P-02", "J-03", "J-04", 150, 140, []),
        makePipe(nm, utmZone, "P-03", "J-04", "J-05", 150, 140, [{"lat": -5.149661, "lng": 119.44162}]),
        makePipe(nm, utmZone, "P-04", "J-05", "J-06", 150, 140, [{"lat": -5.151361, "lng": 119.441209}]),
        makePipe(nm, utmZone, "P-05", "J-06", "J-03", 125, 140, [{"lat": -5.151727, "lng": 119.443278}, {"lat": -5.150393, "lng": 119.443461}]),
        makePipe(nm, utmZone, "P-06", "J-02", "J-03", 125, 140, [{"lat": -5.149783, "lng": 119.443547}]),
        makePipe(nm, utmZone, "P-07", "J-03", "J-07", 125, 140, []),
      ];
      return createNetworkBase({
        id: "demo_07_parallel_pumps", name: "Demo 07 - Dua Pompa Booster Paralel", description: "Operasi paralel pompa duty + assist terjadwal jam puncak (UTM 50S).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN, COMMERCIAL_PATTERN, PUMP_PEAK_SCHEDULE],
        curves: [{ id: 'CRV-PAR', curveType: 'PUMP', description: 'Kurva Pompa Paralel (20 LPS @ 36 m)', points: [{ x: 0, y: 46 }, { x: 20, y: 36 }, { x: 38, y: 18 }] }],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-08-series-pumps-hill", number: 8, category: "pump", difficulty: "intermediate", utmZone: "47S", epsg: 32747,
    titleId: "Pompa Seri 2 Tahap (Lembah ke Perbukitan Tinggi)", titleEn: "2-Stage Series Pumps (Valley to Hilltop Zone)", location: "Lembah ke Perbukitan · UTM 47S",
    systemTypeId: "Pompa · Susunan Seri", systemTypeEn: "Pump · Series Stages", durationLabelId: "Steady-State (Sesaat)", durationLabelEn: "Steady-State (Snapshot)",
    summaryId: "Untuk mengangkat air dari intake lembah menuju permukiman perbukitan tinggi (+75 m beda elevasi), dua pompa booster dipasang seri di sepanjang jalan menanjak untuk menjumlahkan Head.", summaryEn: "To lift water from a valley intake up to a high-elevation hilltop zone (+75 m static lift), two pumps operate in series along the mountain road to sum their heads.",
    learningPointsId: ["Bandingkan Head di J-01 (keluaran PMP-01) dengan J-02 (keluaran PMP-02): Head bertambah dua tahap!", "Buka Profil HGL dari R-01 ke titik puncak untuk melihat tangga kenaikan garis energi.", "Pelajari kaidah pompa seri: Debit sama melalui kedua pompa, sedangkan Head saling dijumlahkan."], learningPointsEn: ["Compare hydraulic head at J-01 (after stage 1) vs J-02 (after stage 2): heads sum directly.", "Open the HGL Profile from intake to hilltop to visualize the two-step energy lift.", "Confirm series pump behavior: equal flow passes both pumps while heads add together."],
    recommendedHighlightId: "Buka Profil HGL untuk melihat lonjakan tangga energi dua tahap pompa seri.", recommendedHighlightEn: "Open HGL Profile to inspect the two-stage hydraulic grade line step-up.",
    buildNetwork: () => {
      const utmZone = "47S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -0.460648, "lng": 100.396583, "elevation": 746.0, "head": 748.0, "description": "Intake Sumber Lembah", "tag": "Lembah"},
        {"id": "J-01", "type": "junction", "lat": -0.4608, "lng": 100.396338, "elevation": 748.0, "baseDemand": 0, "description": "Antara Pompa Seri Tahap 1 & 2", "tag": "Booster"},
        {"id": "J-02", "type": "junction", "lat": -0.460908, "lng": 100.396073, "elevation": 750.0, "baseDemand": 0, "description": "Keluaran Booster Seri 2 Tahap", "tag": "Booster"},
        {"id": "J-03", "type": "junction", "lat": -0.461015, "lng": 100.39501, "elevation": 818.5, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-03", "tag": "Perbukitan"},
        {"id": "J-04", "type": "junction", "lat": -0.462031, "lng": 100.393394, "elevation": 818.5, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-04", "tag": "Perbukitan"},
        {"id": "J-05", "type": "junction", "lat": -0.462102, "lng": 100.39423, "elevation": 821.1, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-05", "tag": "Perbukitan"},
        {"id": "J-06", "type": "junction", "lat": -0.462573, "lng": 100.395321, "elevation": 823.1, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-06", "tag": "Perbukitan"},
        {"id": "J-07", "type": "junction", "lat": -0.462965, "lng": 100.396582, "elevation": 824.4, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-07", "tag": "Perbukitan"},
        {"id": "J-08", "type": "junction", "lat": -0.463696, "lng": 100.397648, "elevation": 825.0, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-08", "tag": "Perbukitan"},
        {"id": "J-09", "type": "junction", "lat": -0.463818, "lng": 100.399127, "elevation": 822.5, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-09", "tag": "Perbukitan"},
        {"id": "J-10", "type": "junction", "lat": -0.463118, "lng": 100.399841, "elevation": 825.0, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-10", "tag": "Perbukitan"},
        {"id": "J-11", "type": "junction", "lat": -0.461266, "lng": 100.40065, "elevation": 825.0, "baseDemand": 1.4, "description": "Zona Puncak Bukit J-11", "tag": "Perbukitan"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        {"id": "PMP-01", "type": "pump", "fromNode": "R-01", "toNode": "J-01", "vertices": [], "pumpType": "3-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Booster Seri Tahap 1", "tag": "Pompa", "enabled": true, "curveId": "CRV-SERI"},
        {"id": "PMP-02", "type": "pump", "fromNode": "J-01", "toNode": "J-02", "vertices": [{"lat": -0.460842, "lng": 100.39627}], "pumpType": "3-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Booster Seri Tahap 2", "tag": "Pompa", "enabled": true, "curveId": "CRV-SERI"},
        makePipe(nm, utmZone, "P-01", "J-02", "J-03", 150, 135, [{"lat": -0.460951, "lng": 100.395946}], {"material": "Steel", "description": "Pipa Transmisi Baja Tekanan Tinggi"}),
        makePipe(nm, utmZone, "P-02", "J-03", "J-04", 125, 140, [{"lat": -0.460842, "lng": 100.394553}, {"lat": -0.460536, "lng": 100.394081}, {"lat": -0.46053, "lng": 100.393709}, {"lat": -0.460632, "lng": 100.393484}, {"lat": -0.460696, "lng": 100.393418}, {"lat": -0.460841, "lng": 100.393378}]),
        makePipe(nm, utmZone, "P-03", "J-04", "J-05", 125, 140, [{"lat": -0.462031, "lng": 100.393925}]),
        makePipe(nm, utmZone, "P-04", "J-05", "J-06", 100, 140, []),
        makePipe(nm, utmZone, "P-05", "J-06", "J-07", 100, 140, []),
        makePipe(nm, utmZone, "P-06", "J-07", "J-08", 100, 140, [{"lat": -0.463205, "lng": 100.397116}]),
        makePipe(nm, utmZone, "P-07", "J-08", "J-09", 100, 140, [{"lat": -0.46386, "lng": 100.39791}, {"lat": -0.463896, "lng": 100.398074}]),
        makePipe(nm, utmZone, "P-08", "J-09", "J-10", 100, 140, [{"lat": -0.463794, "lng": 100.399274}, {"lat": -0.463689, "lng": 100.399446}]),
        makePipe(nm, utmZone, "P-09", "J-10", "J-11", 100, 140, []),
      ];
      return createNetworkBase({
        id: "demo_08_series_pumps_hill", name: "Demo 08 - Pompa Seri 2 Tahap Perbukitan", description: "Dua pompa seri mengatasi elevasi tinggi mengikuti jalan menanjak (UTM 47S).", utmZone, nodes, links,
        curves: [{ id: 'CRV-SERI', curveType: 'PUMP', description: 'Kurva 1 Tahap Booster Seri (12 LPS @ 52 m)', points: [{ x: 0, y: 64 }, { x: 12, y: 52 }, { x: 24, y: 28 }] }],
      });
    },
  },
  {
    id: "demo-09-constant-power-pump", number: 9, category: "pump", difficulty: "beginner", utmZone: "50N", epsg: 32650,
    titleId: "Pompa Daya Konstan (6.0 kW) & Studi Energi", titleEn: "Constant Power Pump (6.0 kW) & Energy Study", location: "Dataran Pesisir · UTM 50N",
    systemTypeId: "Pompa · Daya Konstan (kW)", systemTypeEn: "Pump · Constant Power (kW)", durationLabelId: "24 Jam (EPS)", durationLabelEn: "24 Hours (EPS)",
    summaryId: "Pada tahap studi pra-desain sebelum kurva pompa pabrikan dipilih, pompa dimodelkan dengan daya hidrolis konstan (6.0 kW) untuk mengevaluasi kebutuhan head-debit dan biaya energi.", summaryEn: "During conceptual planning before selecting a vendor curve, a pump is modeled using constant power (6.0 kW) to evaluate operating head-flow envelopes and energy cost.",
    learningPointsId: ["Klik Pompa PMP-01 dan amati mode Daya Konstan (6.0 kW) tanpa memerlukan kurva Q–H.", "Amati hubungan terbalik Debit (Q) dan Head (H): saat Q meningkat di jam puncak, H turun otomatis.", "Buka Laporan Simulasi (.rpt) untuk memeriksa ringkasan konsumsi energi harian pompa."], learningPointsEn: ["Inspect PMP-01 configured in Constant Power mode (6.0 kW) with no Q-H curve needed.", "Watch the inverse Q-H tradeoff over 24 hours as network demand varies.", "Inspect the Simulation Report (.rpt) for pump energy usage metrics."],
    recommendedHighlightId: "Praktis untuk studi pra-desain berbasis kapasitas daya motor (kW).", recommendedHighlightEn: "Practical for early feasibility studies based on motor power rating (kW).",
    buildNetwork: () => {
      const utmZone = "50N";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": 3.31139, "lng": 117.597249, "elevation": 9.0, "head": 11.0, "description": "Reservoir Clearwell IPA", "tag": "IPA"},
        {"id": "J-01", "type": "junction", "lat": 3.311019, "lng": 117.597178, "elevation": 10.0, "baseDemand": 0, "description": "Header Keluaran Stasiun Pompa", "tag": "Stasiun Pompa"},
        {"id": "J-03", "type": "junction", "lat": 3.308523, "lng": 117.598104, "elevation": 14.0, "baseDemand": 4.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": 3.307734, "lng": 117.598922, "elevation": 9.0, "baseDemand": 4.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-04", "tag": "Distribusi"},
        {"id": "J-05", "type": "junction", "lat": 3.308631, "lng": 117.598983, "elevation": 11.0, "baseDemand": 4.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-05", "tag": "Distribusi"},
        {"id": "J-02", "type": "junction", "lat": 3.309723, "lng": 117.597361, "elevation": 14.0, "baseDemand": 4.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-02", "tag": "Distribusi"},
        {"id": "J-06", "type": "junction", "lat": 3.308369, "lng": 117.597346, "elevation": 14.0, "baseDemand": 4.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-06", "tag": "Distribusi"},
        {"id": "J-07", "type": "junction", "lat": 3.306942, "lng": 117.599647, "elevation": 14.0, "baseDemand": 4.4, "patternId": "PAT-HARIAN", "description": "Simpul Layanan J-07", "tag": "Distribusi"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        {"id": "PMP-01", "type": "pump", "fromNode": "R-01", "toNode": "J-01", "vertices": [], "pumpType": "constant-power", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Daya Konstan 6.0 kW", "tag": "Pompa", "enabled": true, "power": 6.0, "energyPrice": 1445},
        makePipe(nm, utmZone, "P-01", "J-01", "J-02", 200, 145, [{"lat": 3.310988, "lng": 117.597172}, {"lat": 3.310278, "lng": 117.596853}], {"description": "Pipa Induk Keluaran Pompa"}),
        makePipe(nm, utmZone, "P-02", "J-03", "J-04", 150, 140, [{"lat": 3.308579, "lng": 117.59803}, {"lat": 3.308668, "lng": 117.59802}, {"lat": 3.30874, "lng": 117.598081}, {"lat": 3.308745, "lng": 117.59817}, {"lat": 3.308648, "lng": 117.598248}, {"lat": 3.308374, "lng": 117.598162}, {"lat": 3.307901, "lng": 117.598256}, {"lat": 3.307849, "lng": 117.598343}]),
        makePipe(nm, utmZone, "P-03", "J-04", "J-05", 150, 140, []),
        makePipe(nm, utmZone, "P-04", "J-05", "J-02", 150, 140, [{"lat": 3.308664, "lng": 117.598378}, {"lat": 3.308751, "lng": 117.598159}]),
        makePipe(nm, utmZone, "P-05", "J-02", "J-03", 125, 140, [{"lat": 3.308977, "lng": 117.59797}, {"lat": 3.308773, "lng": 117.598051}, {"lat": 3.308603, "lng": 117.59802}]),
        makePipe(nm, utmZone, "P-06", "J-03", "J-05", 125, 140, [{"lat": 3.308568, "lng": 117.598037}, {"lat": 3.308642, "lng": 117.598016}, {"lat": 3.30875, "lng": 117.598114}, {"lat": 3.30866, "lng": 117.598406}]),
        makePipe(nm, utmZone, "P-07", "J-03", "J-06", 125, 140, [{"lat": 3.308538, "lng": 117.598196}, {"lat": 3.308606, "lng": 117.598245}, {"lat": 3.308689, "lng": 117.598235}, {"lat": 3.308745, "lng": 117.59817}, {"lat": 3.30874, "lng": 117.598081}, {"lat": 3.308613, "lng": 117.597957}]),
        makePipe(nm, utmZone, "P-08", "J-04", "J-07", 125, 140, [{"lat": 3.307622, "lng": 117.599232}, {"lat": 3.30751, "lng": 117.599406}]),
      ];
      return createNetworkBase({
        id: "demo_09_constant_power_pump", name: "Demo 09 - Pompa Daya Konstan (6.0 kW)", description: "Simulasi pompa daya konstan 6.0 kW selama 24 jam (UTM 50N).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-10-prv-pressure-zone", number: 10, category: "valve", difficulty: "beginner", utmZone: "48S", epsg: 32748,
    titleId: "Katup PRV Penurun Tekanan (Zona Lembah Curam)", titleEn: "PRV Pressure Reducing Valve (Steep Valley Zone)", location: "Lereng Curam ke Lembah · UTM 48S",
    systemTypeId: "Gravitasi · Katup PRV", systemTypeEn: "Gravity · PRV Valve", durationLabelId: "24 Jam (EPS)", durationLabelEn: "24 Hours (EPS)",
    summaryId: "Suplai gravitasi dari lereng tinggi turun curam ke kawasan lembah sehingga berpotensi memicu tekanan berlebih (>60 m). Katup PRV-01 menjaga tekanan hilir konstan aman pada 28 m.", summaryEn: "Steep mountain gravity supply plunges toward a valley zone risking excessive static pressure (>60 m). Inline valve PRV-01 regulates downstream pressure safely at 28 m.",
    learningPointsId: ["Bandingkan tekanan tepat di hulu PRV (J-HULU > 60 m) vs hilir PRV (J-HILIR = tepat 28.0 m).", "Ubah Setting PRV-01 dari 28 m menjadi 22 atau 35 m lalu simulasikan ulang untuk melihat efeknya.", "Pelajari peran manajemen zona tekanan dalam menekan kebocoran fisik pipa (NRW)."], learningPointsEn: ["Compare pressure upstream of PRV-01 (J-HULU > 60 m) vs downstream (J-HILIR = exact 28.0 m).", "Edit PRV-01 Setting from 28 to 22 or 35 m and re-simulate to observe direct regulation.", "Understand how PRV pressure zoning cuts pipe bursts and physical water losses (NRW)."],
    recommendedHighlightId: "Amati pemangkasan tekanan terkendali tepat sebelum & sesudah PRV-01.", recommendedHighlightEn: "Inspect the controlled pressure drop directly across inline valve PRV-01.",
    buildNetwork: () => {
      const utmZone = "48S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -6.729408, "lng": 107.040894, "elevation": 1053.0, "head": 1067.0, "description": "Reservoir Mata Air Pegunungan", "tag": "Zona Atas"},
        {"id": "J-01", "type": "junction", "lat": -6.729274, "lng": 107.042676, "elevation": 1042.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Atas J-01", "tag": "Zona Atas"},
        {"id": "J-02", "type": "junction", "lat": -6.72794, "lng": 107.042942, "elevation": 998.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Lembah J-02", "tag": "Zona Bawah"},
        {"id": "J-03", "type": "junction", "lat": -6.727091, "lng": 107.043182, "elevation": 998.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Lembah J-03", "tag": "Zona Bawah"},
        {"id": "J-04", "type": "junction", "lat": -6.726287, "lng": 107.04368, "elevation": 998.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Lembah J-04", "tag": "Zona Bawah"},
        {"id": "J-05", "type": "junction", "lat": -6.72524, "lng": 107.045133, "elevation": 998.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Lembah J-05", "tag": "Zona Bawah"},
        {"id": "J-06", "type": "junction", "lat": -6.724488, "lng": 107.046099, "elevation": 998.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Lembah J-06", "tag": "Zona Bawah"},
        {"id": "J-07", "type": "junction", "lat": -6.725481, "lng": 107.046831, "elevation": 998.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Lembah J-07", "tag": "Zona Bawah"},
        {"id": "J-08", "type": "junction", "lat": -6.725856, "lng": 107.047518, "elevation": 998.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Lembah J-08", "tag": "Zona Bawah"},
        {"id": "J-09", "type": "junction", "lat": -6.725753, "lng": 107.049395, "elevation": 989.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Lembah J-09", "tag": "Zona Bawah"},
        {"id": "J-HULU", "type": "junction", "lat": -6.728837, "lng": 107.042697, "elevation": 1002.0, "baseDemand": 0.5, "patternId": "PAT-HARIAN", "description": "Sisi Hulu PRV (Tekanan Tinggi)", "tag": "Zona Atas"},
        {"id": "J-HILIR", "type": "junction", "lat": -6.728489, "lng": 107.042788, "elevation": 1002.0, "baseDemand": 0.5, "patternId": "PAT-HARIAN", "description": "Sisi Hilir PRV (Tekanan Terkendali 28 m)", "tag": "Zona Bawah"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        makePipe(nm, utmZone, "P-01", "R-01", "J-01", 150, 140, [{"lat": -6.729335, "lng": 107.041261}]),
        makePipe(nm, utmZone, "P-02", "J-01", "J-HULU", 150, 135, [], {"material": "Ductile Iron"}),
        {"id": "PRV-01", "type": "valve", "fromNode": "J-HULU", "toNode": "J-HILIR", "vertices": [], "valveType": "PRV", "diameter": 150, "setting": 28, "minorLoss": 0, "status": "Active", "description": "Katup Penurun Tekanan (28 m)", "tag": "Katup", "enabled": true},
        makePipe(nm, utmZone, "P-03", "J-HILIR", "J-02", 150, 140, []),
        makePipe(nm, utmZone, "P-04", "J-02", "J-03", 125, 140, []),
        makePipe(nm, utmZone, "P-05", "J-03", "J-04", 125, 140, [{"lat": -6.726723, "lng": 107.043362}]),
        makePipe(nm, utmZone, "P-06", "J-04", "J-05", 125, 140, [{"lat": -6.725888, "lng": 107.044092}]),
        makePipe(nm, utmZone, "P-07", "J-05", "J-06", 125, 140, []),
        makePipe(nm, utmZone, "P-08", "J-06", "J-07", 125, 140, [{"lat": -6.724923, "lng": 107.046567}, {"lat": -6.724982, "lng": 107.046529}, {"lat": -6.72505, "lng": 107.046546}, {"lat": -6.725086, "lng": 107.046607}, {"lat": -6.725067, "lng": 107.046675}]),
        makePipe(nm, utmZone, "P-09", "J-07", "J-08", 125, 140, []),
        makePipe(nm, utmZone, "P-10", "J-08", "J-09", 125, 140, [{"lat": -6.725559, "lng": 107.047666}, {"lat": -6.726232, "lng": 107.048869}, {"lat": -6.725668, "lng": 107.049199}]),
      ];
      return createNetworkBase({
        id: "demo_10_prv_pressure_zone", name: "Demo 10 - Katup PRV Penurun Tekanan", description: "Manajemen tekanan zona lembah curam menggunakan PRV (UTM 48S).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-11-fcv-check-valve", number: 11, category: "valve", difficulty: "intermediate", utmZone: "51N", epsg: 32651,
    titleId: "Katup Pembatas Debit (FCV) & Pipa Check Valve (CV)", titleEn: "Flow Control Valve (FCV) & Check Valve Pipe (CV)", location: "Koridor Industri & Permukiman · UTM 51N",
    systemTypeId: "Katup FCV · Check Valve", systemTypeEn: "FCV Valve · Check Valve", durationLabelId: "24 Jam (EPS)", durationLabelEn: "24 Hours (EPS)",
    summaryId: "Katup FCV-01 membatasi debit jalur utama ke zona industri sebesar 5.0 LPS (dari total kebutuhan 7.5 LPS; kekurangannya disuplai jalur penyeimbang loop), dilengkapi pipa Check Valve (CV) satu arah.", summaryEn: "Flow Control Valve FCV-01 caps the primary industrial branch at 5.0 LPS (out of 7.5 LPS demand; the balance flows via the loop bypass), paired with a one-way Check Valve (CV) pipe.",
    learningPointsId: ["Periksa debit melewati FCV-01 yang selalu terkunci tepat pada 5.00 LPS meski beban industri 7.5 LPS.", "Klik pipa P-CV dan lihat status \"CV\" (Check Valve) untuk mencegah aliran balik ke reservoir.", "Pahami perbedaan fungsi PRV (mengatur tekanan) vs FCV (membatasi debit)."], learningPointsEn: ["Check flow through FCV-01 locked cleanly at 5.00 LPS despite 7.5 LPS industrial demand.", "Select pipe P-CV to inspect its \"CV\" Check Valve property blocking reverse flow.", "Contrast PRV pressure regulation against FCV flow limiting."],
    recommendedHighlightId: "Pelajari pembatasan debit antar-zona dengan FCV serta proteksi aliran balik CV.", recommendedHighlightEn: "Learn inter-zone flow capping with FCV and backflow prevention with CV.",
    buildNetwork: () => {
      const utmZone = "51N";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": 1.478646, "lng": 124.842837, "elevation": 78.0, "head": 80.0, "description": "Reservoir Utama Sistem", "tag": "Sumber"},
        {"id": "J-IND", "type": "junction", "lat": 1.481835, "lng": 124.841933, "elevation": 26.0, "baseDemand": 7.5, "patternId": "PAT-KONSTAN", "description": "Kawasan Industri (7.5 LPS)", "tag": "Industri"},
        {"id": "J-02", "type": "junction", "lat": 1.481984, "lng": 124.842784, "elevation": 35.0, "baseDemand": 2.8, "patternId": "PAT-HARIAN", "description": "Simpul Permukiman J-02", "tag": "Permukiman"},
        {"id": "J-03", "type": "junction", "lat": 1.480867, "lng": 124.842934, "elevation": 36.0, "baseDemand": 2.8, "patternId": "PAT-HARIAN", "description": "Simpul Permukiman J-03", "tag": "Permukiman"},
        {"id": "J-01", "type": "junction", "lat": 1.479594, "lng": 124.842601, "elevation": 44.0, "baseDemand": 2.8, "patternId": "PAT-HARIAN", "description": "Simpul Permukiman J-01", "tag": "Permukiman"},
        {"id": "J-FCV1", "type": "junction", "lat": 1.480366, "lng": 124.842532, "elevation": 44.0, "baseDemand": 0, "description": "Hulu Katup Pembatas Debit", "tag": "Industri"},
        {"id": "J-FCV2", "type": "junction", "lat": 1.480689, "lng": 124.842518, "elevation": 44.0, "baseDemand": 0, "description": "Hilir Katup Pembatas Debit", "tag": "Industri"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        makePipe(nm, utmZone, "P-01", "J-IND", "J-02", 100, 135, [{"lat": 1.481024, "lng": 124.842386}, {"lat": 1.480902, "lng": 124.842522}, {"lat": 1.481477, "lng": 124.842696}]),
        makePipe(nm, utmZone, "P-02", "J-02", "J-03", 150, 140, [{"lat": 1.481477, "lng": 124.842696}, {"lat": 1.480902, "lng": 124.842522}]),
        makePipe(nm, utmZone, "P-03", "J-03", "J-01", 150, 140, [{"lat": 1.480902, "lng": 124.842522}, {"lat": 1.480546, "lng": 124.842516}]),
        makePipe(nm, utmZone, "P-04", "J-01", "J-FCV1", 200, 145, []),
        {"id": "FCV-01", "type": "valve", "fromNode": "J-FCV1", "toNode": "J-FCV2", "vertices": [{"lat": 1.480546, "lng": 124.842516}], "valveType": "FCV", "diameter": 150, "setting": 5.0, "minorLoss": 0, "status": "Active", "description": "Pembatas Debit Maksimal 5.0 LPS", "tag": "Katup", "enabled": true},
        makePipe(nm, utmZone, "P-05", "J-FCV2", "J-IND", 200, 145, [{"lat": 1.480902, "lng": 124.842522}, {"lat": 1.481024, "lng": 124.842386}]),
        makePipe(nm, utmZone, "P-CV", "R-01", "J-01", 200, 145, [], {"status": "CV", "description": "Pipa Utama Ber-Check Valve (1 Arah)"}),
      ];
      return createNetworkBase({
        id: "demo_11_fcv_check_valve", name: "Demo 11 - Katup FCV & Check Valve", description: "Pengendalian debit cabang industri dengan FCV & Check Valve (UTM 51N).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN, CONSTANT_PATTERN],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-12-hybrid-gravity-pump", number: 12, category: "hybrid", difficulty: "intermediate", utmZone: "51S", epsg: 32751,
    titleId: "Sistem Hibrida 2 Sumber (Gravitasi + Pompa Sumur)", titleEn: "Dual-Source Hybrid (Gravity + Borehole Pump)", location: "Cekungan Perkotaan · UTM 51S",
    systemTypeId: "Hibrida · Gravitasi + Pompa", systemTypeEn: "Hybrid · Gravity + Pump", durationLabelId: "24 Jam (EPS)", durationLabelEn: "24 Hours (EPS)",
    summaryId: "Menggabungkan dua sumber air berbeda karakter dalam satu jaringan jalan: sumber gravitasi dari dataran tinggi (R-01) dan sumur bor berpompa (R-02 + PMP-01) dari sisi berlawanan.", summaryEn: "Combines two distinct sources into one street distribution grid: an uphill gravity spring (R-01) and a pumped borehole (R-02 + PMP-01) feeding from opposite ends.",
    learningPointsId: ["Amati zona pertemuan aliran dari dua sumber di jaringan loop tengah.", "Perhatikan pergeseran proporsi suplai antara sumber gravitasi dan pompa saat malam vs jam puncak.", "Buka Tabel Data → Link untuk membandingkan debit keluaran R-01 terhadap PMP-01."], learningPointsEn: ["Observe the hydraulic convergence zone where gravity and pumped flows meet.", "Track how the flow share between both sources shifts from off-peak to peak demand.", "Open Data Tables → Links to compare discharge from R-01 vs PMP-01."],
    recommendedHighlightId: "Memahami keseimbangan hidrolika saat sumber gravitasi & pompa bertemu.", recommendedHighlightEn: "Understand hydraulic load balancing between dual gravity and pumped supplies.",
    buildNetwork: () => {
      const utmZone = "51S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -10.167475, "lng": 123.598395, "elevation": 107.0, "head": 109.0, "description": "Sumber Gravitasi Hulu", "tag": "Gravitasi"},
        {"id": "R-02", "type": "reservoir", "lat": -10.169312, "lng": 123.590583, "elevation": 71.0, "head": 73.0, "description": "Sumber Sumur Dalam Berpompa", "tag": "Pompa"},
        {"id": "J-01", "type": "junction", "lat": -10.168993, "lng": 123.590731, "elevation": 72.0, "baseDemand": 0, "description": "Header Pompa Sumur", "tag": "Pompa"},
        {"id": "J-02", "type": "junction", "lat": -10.166674, "lng": 123.596254, "elevation": 70.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-02", "tag": "Distribusi"},
        {"id": "J-03", "type": "junction", "lat": -10.166204, "lng": 123.595581, "elevation": 65.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": -10.166167, "lng": 123.597637, "elevation": 75.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-04", "tag": "Distribusi"},
        {"id": "J-05", "type": "junction", "lat": -10.167112, "lng": 123.597109, "elevation": 70.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-05", "tag": "Distribusi"},
        {"id": "J-06", "type": "junction", "lat": -10.165538, "lng": 123.594248, "elevation": 63.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-06", "tag": "Distribusi"},
        {"id": "J-07", "type": "junction", "lat": -10.1685, "lng": 123.591163, "elevation": 68.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-07", "tag": "Distribusi"},
        {"id": "J-08", "type": "junction", "lat": -10.168305, "lng": 123.592412, "elevation": 65.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-08", "tag": "Distribusi"},
        {"id": "J-09", "type": "junction", "lat": -10.167588, "lng": 123.593129, "elevation": 68.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-09", "tag": "Distribusi"},
        {"id": "J-10", "type": "junction", "lat": -10.166575, "lng": 123.594409, "elevation": 66.0, "baseDemand": 4.2, "patternId": "PAT-HARIAN", "description": "Zona Pertemuan 2 Sumber J-10", "tag": "Distribusi"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        {"id": "PMP-01", "type": "pump", "fromNode": "R-02", "toNode": "J-01", "vertices": [], "pumpType": "3-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Submersible Sumur", "tag": "Pompa", "enabled": true, "curveId": "CRV-SUMUR"},
        makePipe(nm, utmZone, "P-01", "J-01", "J-07", 200, 145, []),
        makePipe(nm, utmZone, "P-02", "J-02", "J-03", 150, 140, []),
        makePipe(nm, utmZone, "P-03", "J-03", "J-04", 150, 140, [{"lat": -10.166028, "lng": 123.595341}, {"lat": -10.165839, "lng": 123.59551}, {"lat": -10.165816, "lng": 123.595909}, {"lat": -10.165632, "lng": 123.596524}, {"lat": -10.165631, "lng": 123.596714}, {"lat": -10.165758, "lng": 123.59714}]),
        makePipe(nm, utmZone, "P-04", "J-04", "J-05", 150, 140, [{"lat": -10.166384, "lng": 123.598015}, {"lat": -10.167357, "lng": 123.597538}, {"lat": -10.167571, "lng": 123.597363}]),
        makePipe(nm, utmZone, "P-05", "J-05", "J-02", 150, 140, []),
        makePipe(nm, utmZone, "P-06", "R-01", "J-05", 200, 140, [{"lat": -10.167487, "lng": 123.597837}]),
        makePipe(nm, utmZone, "P-07", "J-03", "J-06", 150, 140, [{"lat": -10.165861, "lng": 123.59511}]),
        makePipe(nm, utmZone, "P-08", "J-07", "J-08", 150, 140, [{"lat": -10.168006, "lng": 123.591473}, {"lat": -10.16821, "lng": 123.591921}]),
        makePipe(nm, utmZone, "P-09", "J-08", "J-09", 150, 140, [{"lat": -10.168021, "lng": 123.592608}]),
        makePipe(nm, utmZone, "P-10", "J-09", "J-10", 150, 140, [{"lat": -10.167299, "lng": 123.593498}, {"lat": -10.166845, "lng": 123.593945}, {"lat": -10.166715, "lng": 123.594264}]),
        makePipe(nm, utmZone, "P-11", "J-10", "J-06", 150, 140, [{"lat": -10.166325, "lng": 123.594188}, {"lat": -10.165418, "lng": 123.59383}]),
      ];
      return createNetworkBase({
        id: "demo_12_hybrid_gravity_pump", name: "Demo 12 - Hibrida 2 Sumber (Gravitasi + Pompa)", description: "Kombinasi sumber gravitasi dan pompa sumur bor pada jaringan loop (UTM 51S).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN],
        curves: [{ id: 'CRV-SUMUR', curveType: 'PUMP', description: 'Kurva Pompa Sumur (14 LPS @ 35 m)', points: [{ x: 0, y: 44 }, { x: 14, y: 35 }, { x: 26, y: 18 }] }],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
  {
    id: "demo-13-chlorine-decay", number: 13, category: "quality", difficulty: "intermediate", utmZone: "47N", epsg: 32647,
    titleId: "Kualitas Air: Peluruhan Sisa Klorin (24 Jam)", titleEn: "Water Quality: Chlorine Residual Decay (24h)", location: "Koridor Jalan Utama · UTM 47N",
    systemTypeId: "Kualitas Air · Klorin (mg/L)", systemTypeEn: "Water Quality · Chlorine (mg/L)", durationLabelId: "24 Jam (EPS + Kualitas)", durationLabelEn: "24 Hours (EPS + Quality)",
    summaryId: "Melacak peluruhan sisa klorin bebas dari IPA (dosis awal 0.85 mg/L) di sepanjang koridor pipa jalan akibat reaksi kimia bulk (-0.5/hari) dan dinding pipa (-0.1).", summaryEn: "Tracks free chlorine residual leaving the treatment plant (0.85 mg/L) as it decays along the arterial street pipeline via bulk (-0.5/day) and wall reactions.",
    learningPointsId: ["Ubah Warna Node di Tab Peta ke \"Kualitas Air\" untuk memantau gradien sisa klorin (mg/L).", "Periksa apakah titik ujung J-UJUNG tetap memenuhi ambang aman (sisa klorin ≥ 0.2 mg/L).", "Buka Pengaturan Simulasi → Kualitas Air untuk memeriksa koefisien reaksi bulk & wall."], learningPointsEn: ["Switch Node Color to \"Quality\" in the Map tab to inspect chlorine residual (mg/L).", "Verify whether terminal junction J-UJUNG stays above minimum safe residual (≥ 0.2 mg/L).", "Open Simulation Settings → Water Quality to review bulk and wall decay coefficients."],
    recommendedHighlightId: "Gunakan pewarnaan \"Kualitas Air\" untuk memantau peluruhan klorin sepanjang koridor.", recommendedHighlightEn: "Switch map coloring to \"Quality\" to trace chlorine decay along the arterial.",
    buildNetwork: () => {
      const utmZone = "47N";
      const nodes: NetworkNode[] = [
        {"id": "R-IPA", "type": "reservoir", "lat": 3.58382, "lng": 98.670192, "elevation": 61.0, "head": 64.0, "initQuality": 0.85, "chemicalSource": {"type": "CONCEN", "strength": 0.85}, "description": "IPA Dosis Klorin 0.85 mg/L", "tag": "IPA"},
        {"id": "J-01", "type": "junction", "lat": 3.586162, "lng": 98.672124, "elevation": 27.0, "baseDemand": 2.8, "patternId": "PAT-HARIAN", "initQuality": 0.62, "description": "Simpul Koridor J-01", "tag": "Distribusi"},
        {"id": "J-02", "type": "junction", "lat": 3.58362, "lng": 98.671775, "elevation": 30.0, "baseDemand": 2.8, "patternId": "PAT-HARIAN", "initQuality": 0.54, "description": "Simpul Koridor J-02", "tag": "Distribusi"},
        {"id": "J-03", "type": "junction", "lat": 3.586946, "lng": 98.671414, "elevation": 25.0, "baseDemand": 2.8, "patternId": "PAT-HARIAN", "initQuality": 0.46, "description": "Simpul Koridor J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": 3.586971, "lng": 98.670166, "elevation": 25.0, "baseDemand": 2.8, "patternId": "PAT-HARIAN", "initQuality": 0.38, "description": "Simpul Koridor J-04", "tag": "Distribusi"},
        {"id": "J-05", "type": "junction", "lat": 3.587479, "lng": 98.667372, "elevation": 27.0, "baseDemand": 2.8, "patternId": "PAT-HARIAN", "initQuality": 0.3, "description": "Simpul Koridor J-05", "tag": "Distribusi"},
        {"id": "J-UJUNG", "type": "junction", "lat": 3.589164, "lng": 98.668256, "elevation": 28.0, "baseDemand": 1.0, "patternId": "PAT-HARIAN", "initQuality": 0.25, "description": "Ujung Jaringan (Cek Sisa Klorin)", "tag": "Ujung"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        makePipe(nm, utmZone, "P-01", "R-IPA", "J-01", 200, 140, [{"lat": 3.583689, "lng": 98.671181}, {"lat": 3.586208, "lng": 98.671345}]),
        makePipe(nm, utmZone, "P-02", "J-01", "J-02", 150, 138, [{"lat": 3.583654, "lng": 98.671998}, {"lat": 3.583666, "lng": 98.671828}]),
        makePipe(nm, utmZone, "P-03", "J-02", "J-03", 150, 136, [{"lat": 3.583666, "lng": 98.671828}, {"lat": 3.583654, "lng": 98.671998}, {"lat": 3.584972, "lng": 98.672062}, {"lat": 3.585002, "lng": 98.671283}]),
        makePipe(nm, utmZone, "P-04", "J-03", "J-04", 125, 134, []),
        makePipe(nm, utmZone, "P-05", "J-04", "J-05", 100, 132, [{"lat": 3.586944, "lng": 98.668819}]),
        makePipe(nm, utmZone, "P-06", "J-05", "J-UJUNG", 100, 130, [{"lat": 3.588268, "lng": 98.66764}, {"lat": 3.588636, "lng": 98.66783}]),
      ];
      return createNetworkBase({
        id: "demo_13_chlorine_decay", name: "Demo 13 - Peluruhan Sisa Klorin (24 Jam)", description: "Simulasi kualitas air peluruhan sisa klorin koridor jalan (UTM 47N).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN", "qualityType": "CHEMICAL", "chemicalName": "Chlorine", "massUnits": "mg/L", "defaultBulkCoeff": -0.5, "defaultWallCoeff": -0.1},
      });
    },
  },
  {
    id: "demo-14-water-age-tank", number: 14, category: "quality", difficulty: "intermediate", utmZone: "52S", epsg: 32752,
    titleId: "Analisis Umur Air (Water Age) 48 Jam — Tangki & Pipa Buntu", titleEn: "48-Hour Water Age Analysis — Tank & Dead-End Branch", location: "Kawasan Pesisir · UTM 52S",
    systemTypeId: "Kualitas Air · Umur Air (Jam)", systemTypeEn: "Water Quality · Water Age (hr)", durationLabelId: "48 Jam (EPS + Umur Air)", durationLabelEn: "48 Hours (EPS + Water Age)",
    summaryId: "Menghitung waktu tinggal air (jam) di dalam tangki menara dan jaringan pipa jalan hingga mencapai konsumen. Berguna mendeteksi stagnasi pada cabang pipa buntu (dead-end).", summaryEn: "Computes hydraulic water residence time (hours) across the elevated tank and street network, highlighting stagnation risk in low-demand dead-end spurs.",
    learningPointsId: ["Ubah Warna Node ke \"Umur Air (Jam)\" lalu geser slider waktu ke jam 48:00.", "Bandingkan umur air pada J-DEKAT (aliran aktif) terhadap J-DEADEND (cabang buntu debit kecil).", "Pelajari pentingnya sirkulasi tangki dan pembilasan (flushing) pada ujung pipa buntu."], learningPointsEn: ["Switch Node Color to \"Water Age\" and scrub the timeline to hour 48:00.", "Contrast water age at active node J-DEKAT vs low-demand spur J-DEADEND.", "Understand tank turnover and flushing strategies for stagnant dead-end lines."],
    recommendedHighlightId: "Bandingkan umur air pada pipa aktif vs cabang buntu (dead-end) pada jam ke-48.", recommendedHighlightEn: "Contrast water age on active mains vs dead-end spurs at hour 48:00.",
    buildNetwork: () => {
      const utmZone = "52S";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": -3.655885, "lng": 128.197439, "elevation": 2.0, "head": 4.0, "description": "Ground Reservoir IPA", "tag": "IPA"},
        {"id": "J-01", "type": "junction", "lat": -3.655871, "lng": 128.197079, "elevation": 3.0, "baseDemand": 0, "description": "Header Pompa Transmisi", "tag": "Pompa"},
        {"id": "T-01", "type": "tank", "lat": -3.6547, "lng": 128.19692, "elevation": 38.0, "initLevel": 3.2, "minLevel": 0.5, "maxLevel": 6.0, "diameter": 14, "description": "Menara Air Distribusi", "tag": "Menara", "minVolume": 0, "mixingModel": "MIXED"},
        {"id": "J-DEKAT", "type": "junction", "lat": -3.65395, "lng": 128.197534, "elevation": 4.0, "baseDemand": 4.5, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-DEKAT", "tag": "Distribusi"},
        {"id": "J-02", "type": "junction", "lat": -3.653062, "lng": 128.197078, "elevation": 2.0, "baseDemand": 4.5, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-02", "tag": "Distribusi"},
        {"id": "J-03", "type": "junction", "lat": -3.655752, "lng": 128.194929, "elevation": 8.0, "baseDemand": 4.5, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-03", "tag": "Distribusi"},
        {"id": "J-04", "type": "junction", "lat": -3.649385, "lng": 128.193468, "elevation": 3.0, "baseDemand": 4.5, "patternId": "PAT-HARIAN", "description": "Simpul Distribusi J-04", "tag": "Distribusi"},
        {"id": "J-DEADEND", "type": "junction", "lat": -3.648506, "lng": 128.193385, "elevation": 4.0, "baseDemand": 0.35, "patternId": "PAT-HARIAN", "description": "Cabang Buntu (Debit Kecil)", "tag": "Dead-End"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        {"id": "PMP-01", "type": "pump", "fromNode": "R-01", "toNode": "J-01", "vertices": [], "pumpType": "3-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Pengisi Menara Air", "tag": "Pompa", "enabled": true, "curveId": "CRV-TANK"},
        makePipe(nm, utmZone, "P-TR", "J-01", "T-01", 200, 145, [{"lat": -3.655866, "lng": 128.196952}], {"description": "Pipa Transmisi Naik ke Menara"}),
        makePipe(nm, utmZone, "P-01", "J-02", "T-01", 200, 140, [{"lat": -3.65314, "lng": 128.196888}]),
        makePipe(nm, utmZone, "P-02", "T-01", "J-04", 200, 140, [{"lat": -3.654782, "lng": 128.19692}, {"lat": -3.654779, "lng": 128.196832}, {"lat": -3.653018, "lng": 128.196791}, {"lat": -3.652839, "lng": 128.196763}, {"lat": -3.652513, "lng": 128.19662}, {"lat": -3.651199, "lng": 128.195356}, {"lat": -3.649938, "lng": 128.194276}, {"lat": -3.649702, "lng": 128.193993}]),
        makePipe(nm, utmZone, "P-03", "J-04", "J-02", 150, 140, [{"lat": -3.649702, "lng": 128.193993}, {"lat": -3.649938, "lng": 128.194276}, {"lat": -3.651199, "lng": 128.195356}, {"lat": -3.652513, "lng": 128.19662}, {"lat": -3.652839, "lng": 128.196763}, {"lat": -3.653657, "lng": 128.196802}, {"lat": -3.653651, "lng": 128.196889}, {"lat": -3.65314, "lng": 128.196888}]),
        makePipe(nm, utmZone, "P-04", "T-01", "J-DEKAT", 200, 140, [{"lat": -3.654259, "lng": 128.196916}]),
        makePipe(nm, utmZone, "P-05", "T-01", "J-03", 200, 140, [{"lat": -3.655866, "lng": 128.196952}]),
        makePipe(nm, utmZone, "P-DEAD", "J-04", "J-DEADEND", 150, 140, [{"lat": -3.649376, "lng": 128.193349}, {"lat": -3.64924, "lng": 128.19324}, {"lat": -3.648687, "lng": 128.193408}]),
      ];
      return createNetworkBase({
        id: "demo_14_water_age_tank", name: "Demo 14 - Umur Air (Water Age) 48 Jam", description: "Analisis umur air pada tangki distribusi & cabang buntu (UTM 52S).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN],
        curves: [{ id: 'CRV-TANK', curveType: 'PUMP', description: 'Kurva Pompa Pengisi Tangki', points: [{ x: 0, y: 56 }, { x: 16, y: 45 }, { x: 32, y: 24 }] }],
        controls: [{"id": "ctl-14-1", "enabled": true, "text": "LINK PMP-01 CLOSED IF NODE T-01 ABOVE 5.4"}, {"id": "ctl-14-2", "enabled": true, "text": "LINK PMP-01 OPEN IF NODE T-01 BELOW 2.0"}],
        optionOverrides: {"durationHours": 48, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN", "qualityType": "AGE"},
      });
    },
  },
  {
    id: "demo-15-complete-municipal-spam", number: 15, category: "hybrid", difficulty: "advanced", utmZone: "46N", epsg: 32646,
    titleId: "SPAM Terpadu Multi-Zona (Pompa + Tangki + PRV + SR)", titleEn: "Integrated Multi-Zone SPAM (Pump + Tank + PRV + SR)", location: "Kawasan Terpadu Multi-Zona · UTM 46N",
    systemTypeId: "Kota Terpadu · Semua Komponen", systemTypeEn: "Full City · All Components", durationLabelId: "24 Jam (EPS Lengkap)", durationLabelEn: "24 Hours (Full EPS)",
    summaryId: "Model SPAM perkotaan lengkap mengikuti koridor jalan: IPA, pompa 3-titik otomatis ke Menara Distribusi, loop Zona Atas, katup PRV-01 menuju Zona Bawah, serta 6 Titik Pelanggan (SR) di tepi jalan.", summaryEn: "Complete street-aligned municipal water model integrating treatment reservoir, auto-controlled 3-point pump to elevated tank, upper zone loop, inline PRV-01 to lower zone, and 6 roadside Customer Points (SR).",
    learningPointsId: ["Telusuri alur lengkap SPAM: R-01 → PMP-01 → T-01 → Zona Atas → PRV-01 → Zona Bawah → SR.", "Uji seluruh alat analisis: Profil Ketinggian, Profil HGL, Tabel Data, dan Alokasi Pelanggan SR.", "Gunakan jaringan ini sebagai templat referensi pemodelan SPAM perkotaan multi-zona."], learningPointsEn: ["Trace the full utility chain: R-01 → PMP-01 → T-01 → Upper Zone → PRV-01 → Lower Zone → SR.", "Test every analysis tool on one model: Elevation Profile, HGL Profile, Data Tables, and Customer Points.", "Use this model as a reference blueprint for multi-zone municipal water distribution design."],
    recommendedHighlightId: "Studi kasus menyeluruh memadukan Pompa, Tangki, PRV, Loop, dan Titik Pelanggan SR.", recommendedHighlightEn: "End-to-end showcase combining Pump, Tank, PRV, Loop, and roadside Customer Points.",
    buildNetwork: () => {
      const utmZone = "46N";
      const nodes: NetworkNode[] = [
        {"id": "R-01", "type": "reservoir", "lat": 5.54748, "lng": 95.319752, "elevation": 5.0, "head": 7.0, "description": "Reservoir IPA Utama", "tag": "IPA"},
        {"id": "J-01", "type": "junction", "lat": 5.547136, "lng": 95.319646, "elevation": 6.0, "baseDemand": 0, "description": "Header Pompa Transmisi", "tag": "IPA"},
        {"id": "T-01", "type": "tank", "lat": 5.545893, "lng": 95.320166, "elevation": 49.0, "initLevel": 3.0, "minLevel": 0.6, "maxLevel": 5.5, "diameter": 12, "description": "Menara Distribusi Utama 600 m³", "tag": "Zona Atas", "minVolume": 0, "canOverflow": false},
        {"id": "J-02", "type": "junction", "lat": 5.545906, "lng": 95.320975, "elevation": 13.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Atas J-02", "tag": "Zona Atas"},
        {"id": "J-03", "type": "junction", "lat": 5.546066, "lng": 95.322829, "elevation": 7.0, "baseDemand": 3.5, "patternId": "PAT-NIAGA", "description": "Simpul Zona Bawah J-03", "tag": "Zona Bawah"},
        {"id": "J-04", "type": "junction", "lat": 5.548116, "lng": 95.32387, "elevation": 7.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Bawah J-04", "tag": "Zona Bawah"},
        {"id": "J-05", "type": "junction", "lat": 5.546045, "lng": 95.321963, "elevation": 7.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Bawah J-05", "tag": "Zona Bawah"},
        {"id": "J-06", "type": "junction", "lat": 5.543337, "lng": 95.322034, "elevation": 7.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Bawah J-06", "tag": "Zona Bawah"},
        {"id": "J-07", "type": "junction", "lat": 5.543318, "lng": 95.322826, "elevation": 7.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Bawah J-07", "tag": "Zona Bawah"},
        {"id": "J-08", "type": "junction", "lat": 5.546096, "lng": 95.323659, "elevation": 7.0, "baseDemand": 3.5, "patternId": "PAT-HARIAN", "description": "Simpul Zona Bawah J-08", "tag": "Zona Bawah"},
        {"id": "J-PRV1", "type": "junction", "lat": 5.545912, "lng": 95.321296, "elevation": 9.0, "baseDemand": 0.4, "patternId": "PAT-HARIAN", "description": "Hulu PRV Zona Hilir", "tag": "Zona Atas"},
        {"id": "J-PRV2", "type": "junction", "lat": 5.54596, "lng": 95.321634, "elevation": 9.0, "baseDemand": 0.4, "patternId": "PAT-HARIAN", "description": "Hilir PRV (Setting 26 m)", "tag": "Zona Bawah"},
      ];
      const nm = toNodeMap(nodes);
      const links: NetworkLink[] = [
        {"id": "PMP-01", "type": "pump", "fromNode": "R-01", "toNode": "J-01", "vertices": [], "pumpType": "3-point", "speed": 1, "status": "Open", "efficiency": 77, "description": "Pompa Transmisi Utama", "tag": "Pompa", "enabled": true, "curveId": "CRV-KOTA"},
        makePipe(nm, utmZone, "P-TR", "J-01", "T-01", 250, 145, [{"lat": 5.547104, "lng": 95.319636}, {"lat": 5.54596, "lng": 95.319576}, {"lat": 5.545918, "lng": 95.319624}]),
        makePipe(nm, utmZone, "P-01", "T-01", "J-02", 200, 140, []),
        makePipe(nm, utmZone, "P-02", "J-02", "J-PRV1", 200, 140, []),
        {"id": "PRV-01", "type": "valve", "fromNode": "J-PRV1", "toNode": "J-PRV2", "vertices": [{"lat": 5.545915, "lng": 95.321457}], "valveType": "PRV", "diameter": 200, "setting": 26, "minorLoss": 0, "status": "Active", "description": "PRV Pembatas Tekanan Zona Bawah (26 m)", "tag": "Katup", "enabled": true},
        makePipe(nm, utmZone, "P-03", "J-PRV2", "J-05", 150, 140, []),
        makePipe(nm, utmZone, "P-04", "J-03", "J-04", 150, 140, [{"lat": 5.546056, "lng": 95.322909}, {"lat": 5.547084, "lng": 95.322948}, {"lat": 5.548251, "lng": 95.32314}]),
        makePipe(nm, utmZone, "P-05", "J-04", "J-05", 150, 140, [{"lat": 5.548385, "lng": 95.322247}, {"lat": 5.547574, "lng": 95.322197}, {"lat": 5.54639, "lng": 95.321986}]),
        makePipe(nm, utmZone, "P-06", "J-05", "J-06", 150, 140, [{"lat": 5.545348, "lng": 95.322036}]),
        makePipe(nm, utmZone, "P-07", "J-06", "J-07", 150, 140, []),
        makePipe(nm, utmZone, "P-08", "J-07", "J-03", 150, 140, []),
        makePipe(nm, utmZone, "P-09", "J-03", "J-08", 150, 140, [{"lat": 5.545992, "lng": 95.323629}]),
      ];
      return createNetworkBase({
        id: "demo_15_complete_municipal_spam", name: "Demo 15 - SPAM Terpadu Multi-Zona", description: "Studi kasus lengkap SPAM multi-zona dengan SR di tepi jalan (UTM 46N).", utmZone, nodes, links,
        patterns: [DAILY_RESIDENTIAL_PATTERN, COMMERCIAL_PATTERN],
        curves: [{ id: 'CRV-KOTA', curveType: 'PUMP', description: 'Kurva Pompa Transmisi Utama SPAM', points: [{ x: 0, y: 62 }, { x: 28, y: 52 }, { x: 52, y: 26 }] }],
        controls: [{"id": "ctl-15-1", "enabled": true, "text": "LINK PMP-01 CLOSED IF NODE T-01 ABOVE 5.0"}, {"id": "ctl-15-2", "enabled": true, "text": "LINK PMP-01 OPEN IF NODE T-01 BELOW 1.8"}],
        customerPoints: [{"id": "SR-01", "label": "SR-001 (Rumah Tangga)", "lat": 5.54598, "lng": 95.320529, "baseDemand": 0.2, "allocatedNodeId": "J-02", "allocatedPipeId": "P-01", "zone": "Zona Bawah", "enabled": true}, {"id": "SR-02", "label": "SR-002 (Niaga Ruko)", "lat": 5.547771, "lng": 95.323143, "baseDemand": 0.25, "allocatedNodeId": "J-04", "allocatedPipeId": "P-04", "zone": "Zona Bawah", "enabled": true}, {"id": "SR-03", "label": "SR-003 (Perumahan)", "lat": 5.548219, "lng": 95.322318, "baseDemand": 0.15, "allocatedNodeId": "J-05", "allocatedPipeId": "P-05", "zone": "Zona Bawah", "enabled": true}, {"id": "SR-04", "label": "SR-004 (Fasilitas Kesehatan)", "lat": 5.544422, "lng": 95.321954, "baseDemand": 0.2, "allocatedNodeId": "J-06", "allocatedPipeId": "P-06", "zone": "Zona Bawah", "enabled": true}, {"id": "SR-05", "label": "SR-005 (Sekolah)", "lat": 5.543409, "lng": 95.322392, "baseDemand": 0.25, "allocatedNodeId": "J-07", "allocatedPipeId": "P-07", "zone": "Zona Bawah", "enabled": true}, {"id": "SR-06", "label": "SR-006 (Kantor Layanan)", "lat": 5.544967, "lng": 95.322909, "baseDemand": 0.15, "allocatedNodeId": "J-03", "allocatedPipeId": "P-08", "zone": "Zona Bawah", "enabled": true}],
        optionOverrides: {"durationHours": 24, "hydraulicTimestepHours": 1, "patternTimestepHours": 1, "defaultPatternId": "PAT-HARIAN"},
      });
    },
  },
];
