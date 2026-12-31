import { parseInpFile } from './inpParser';
import { HydraulicNetwork } from './types';

/**
 * Pure TypeScript parser for EPANET 2.0 / 2.2 desktop binary project files (`.net`).
 *
 * Implements the Delphi TReader binary value stream defined in USEPA EPANET2.2
 * (`Delphi_GUI/epanet2w/Ufileio.pas` + `Uglobals.pas`), converts the extracted
 * network into canonical EPANET `.inp` text, and delegates final model construction
 * and coordinate projection to `parseInpFile`.
 *
 * Also handles plain-text `.inp` files that were renamed with a `.net` extension
 * (matching `epanet2w.exe`'s own fallback behavior).
 */

const VA_NULL = 0;
const VA_LIST = 1;
const VA_INT8 = 2;
const VA_INT16 = 3;
const VA_INT32 = 4;
const VA_EXTENDED = 5;
const VA_STRING = 6;
const VA_IDENT = 7;
const VA_FALSE = 8;
const VA_TRUE = 9;
const VA_LSTRING = 12;
const VA_SINGLE = 15;
const VA_WSTRING = 18;
const VA_INT64 = 19;
const VA_UTF8STRING = 20;
const VA_DOUBLE = 21;

const EPANET_NET_HEADER = '<EPANET2>';
const VERSION_ID_MIN = 20005;
const VERSION_ID_MAX = 20299;
const VERSION_ID_22 = 20201;
const MISSING_COORD = -1.0e10;
const MAX_ARRAY_COUNT = 2_000_000;
const MAX_STRING_BYTES = 16_000_000;

// Uglobals.pas property indexes
const COMMENT_INDEX = 0;
const TAG_INDEX = 1;

const JUNC_ELEV_INDEX = 2;
const JUNC_DEMAND_INDEX = 3;
const JUNC_PATTERN_INDEX = 4;
const JUNC_EMITTER_INDEX = 6;
const JUNC_INITQUAL_INDEX = 7;
const JUNC_SRCQUAL_INDEX = 8;

const RES_HEAD_INDEX = 2;
const RES_PATTERN_INDEX = 3;
const RES_INITQUAL_INDEX = 4;
const RES_SRCQUAL_INDEX = 5;

const TANK_ELEV_INDEX = 2;
const TANK_INITLVL_INDEX = 3;
const TANK_MINLVL_INDEX = 4;
const TANK_MAXLVL_INDEX = 5;
const TANK_DIAM_INDEX = 6;
const TANK_MINVOL_INDEX = 7;
const TANK_VCURVE_INDEX = 8;
const TANK_MIXMODEL_INDEX = 9;
const TANK_MIXFRAC_INDEX = 10;
const TANK_KBULK_INDEX = 11;
const TANK_INITQUAL_INDEX = 12;
const TANK_SRCQUAL_INDEX = 13;
const TANK_OVERFLOW_INDEX = 16;

const PIPE_LEN_INDEX = 2;
const PIPE_DIAM_INDEX = 3;
const PIPE_ROUGH_INDEX = 4;
const PIPE_MLOSS_INDEX = 5;
const PIPE_STATUS_INDEX = 6;
const PIPE_KBULK_INDEX = 7;
const PIPE_KWALL_INDEX = 8;

const PUMP_HCURVE_INDEX = 2;
const PUMP_HP_INDEX = 3;
const PUMP_SPEED_INDEX = 4;
const PUMP_PATTERN_INDEX = 5;
const PUMP_STATUS_INDEX = 6;
const PUMP_ECURVE_INDEX = 7;
const PUMP_EPRICE_INDEX = 8;
const PUMP_PRICEPAT_INDEX = 9;

const VALVE_DIAM_INDEX = 2;
const VALVE_TYPE_INDEX = 3;
const VALVE_SETTING_INDEX = 4;
const VALVE_MLOSS_INDEX = 5;
const VALVE_STATUS_INDEX = 6;

// Uglobals.pas analysis option indexes
const FLOW_UNITS_INDEX = 0;
const HLOSS_FORM_INDEX = 1;
const SPEC_GRAV_INDEX = 2;
const VISCOS_INDEX = 3;
const TRIALS_INDEX = 4;
const ACCURACY_INDEX = 5;
const UNBALANCED_INDEX = 6;
const GLOBAL_PAT_INDEX = 7;
const DEMAND_MULT_INDEX = 8;
const EMITTER_EXP_INDEX = 9;
const STATUS_RPT_INDEX = 10;
const QUAL_PARAM_INDEX = 11;
const QUAL_UNITS_INDEX = 12;
const DIFFUS_INDEX = 13;
const TRACE_NODE_INDEX = 14;
const QUAL_TOL_INDEX = 15;
const BULK_ORDER_INDEX = 17;
const WALL_ORDER_INDEX = 18;
const GLOBAL_KBULK_INDEX = 19;
const GLOBAL_KWALL_INDEX = 20;
const LIMIT_QUAL_INDEX = 21;
const ROUGH_CORREL_INDEX = 22;
const DURATION_INDEX = 23;
const HYD_TSTEP_INDEX = 24;
const QUAL_TSTEP_INDEX = 25;
const PAT_TSTEP_INDEX = 26;
const PAT_START_INDEX = 27;
const RPT_TSTEP_INDEX = 28;
const RPT_START_INDEX = 29;
const START_TIME_INDEX = 30;
const TIME_STAT_INDEX = 31;
const EFFIC_INDEX = 32;
const EPRICE_INDEX = 33;
const PRICE_PAT_INDEX = 34;
const DMND_CHARGE_INDEX = 35;
const CHECK_FREQ_INDEX = 36;
const MAX_CHECK_INDEX = 37;
const DAMP_LIMIT_INDEX = 38;
const HEAD_ERROR_INDEX = 39;
const FLOW_CHANGE_INDEX = 40;
const DEMAND_MODEL_INDEX = 41;
const MIN_PRESSURE_INDEX = 42;
const REQ_PRESSURE_INDEX = 43;
const PRESSURE_EXP_INDEX = 44;

const MAP_UNITS = ['FEET', 'METERS', 'DEGREES', 'NONE'] as const;

const utf8FatalDecoder = new TextDecoder('utf-8', { fatal: true });
const utf8LenientDecoder = new TextDecoder('utf-8');
const utf16LeDecoder = new TextDecoder('utf-16le');
let win1252Decoder: TextDecoder | null = null;
try {
  win1252Decoder = new TextDecoder('windows-1252');
} catch {
  win1252Decoder = null;
}

function decodeAnsiOrUtf8(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  try {
    return utf8FatalDecoder.decode(bytes);
  } catch {
    if (win1252Decoder) return win1252Decoder.decode(bytes);
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }
}

/**
 * Decodes an IEEE-754 80-bit little-endian extended precision float (`Extended` in Delphi).
 */
export function float80ToNumber(view: DataView, offset: number): number {
  const low = view.getUint32(offset, true);
  const high = view.getUint32(offset + 4, true);
  const signAndExp = view.getUint16(offset + 8, true);
  const sign = (signAndExp & 0x8000) !== 0 ? -1 : 1;
  const exp = signAndExp & 0x7fff;

  if (exp === 0) {
    if (low === 0 && high === 0) return sign < 0 ? -0 : 0;
    const mant = high * 4294967296 + low;
    return sign * mant * Math.pow(2, 1 - 16383 - 63);
  }
  if (exp === 0x7fff) {
    if ((high & 0x7fffffff) === 0 && low === 0) return sign * Infinity;
    return NaN;
  }
  const mant = high * 4294967296 + low;
  return sign * mant * Math.pow(2, exp - 16383 - 63);
}

class DelphiBinaryReader {
  private readonly bytes: Uint8Array;
  private readonly view: DataView;
  private pos = 0;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get offset(): number {
    return this.pos;
  }

  get remaining(): number {
    return this.bytes.byteLength - this.pos;
  }

  private ensure(count: number): void {
    if (count < 0 || this.pos + count > this.bytes.byteLength) {
      throw new Error('Berkas .net terpotong atau tidak lengkap.');
    }
  }

  private readTag(): number {
    this.ensure(1);
    return this.bytes[this.pos++];
  }

  peekTag(): number {
    this.ensure(1);
    return this.bytes[this.pos];
  }

  readBoolean(): boolean {
    const tag = this.readTag();
    if (tag === VA_TRUE) return true;
    if (tag === VA_FALSE) return false;
    throw new Error(`Format boolean .net tidak valid (tag ${tag} di offset ${this.pos - 1}).`);
  }

  readInteger(): number {
    const tag = this.readTag();
    switch (tag) {
      case VA_INT8: {
        this.ensure(1);
        const v = this.view.getInt8(this.pos);
        this.pos += 1;
        return v;
      }
      case VA_INT16: {
        this.ensure(2);
        const v = this.view.getInt16(this.pos, true);
        this.pos += 2;
        return v;
      }
      case VA_INT32: {
        this.ensure(4);
        const v = this.view.getInt32(this.pos, true);
        this.pos += 4;
        return v;
      }
      case VA_INT64: {
        this.ensure(8);
        const v = Number(this.view.getBigInt64(this.pos, true));
        this.pos += 8;
        return v;
      }
      default:
        throw new Error(`Format integer .net tidak valid (tag ${tag} di offset ${this.pos - 1}).`);
    }
  }

  readFloat(): number {
    const tag = this.readTag();
    switch (tag) {
      case VA_EXTENDED: {
        this.ensure(10);
        const v = float80ToNumber(this.view, this.pos);
        this.pos += 10;
        return v;
      }
      case VA_DOUBLE: {
        this.ensure(8);
        const v = this.view.getFloat64(this.pos, true);
        this.pos += 8;
        return v;
      }
      case VA_SINGLE: {
        this.ensure(4);
        const v = this.view.getFloat32(this.pos, true);
        this.pos += 4;
        return v;
      }
      case VA_INT8:
      case VA_INT16:
      case VA_INT32:
      case VA_INT64:
        this.pos -= 1;
        return this.readInteger();
      default:
        throw new Error(`Format angka .net tidak valid (tag ${tag} di offset ${this.pos - 1}).`);
    }
  }

  readString(): string {
    const tag = this.readTag();
    switch (tag) {
      case VA_STRING:
      case VA_IDENT: {
        this.ensure(1);
        const len = this.bytes[this.pos++];
        this.ensure(len);
        const slice = this.bytes.subarray(this.pos, this.pos + len);
        this.pos += len;
        return decodeAnsiOrUtf8(slice);
      }
      case VA_LSTRING: {
        this.ensure(4);
        const len = this.view.getUint32(this.pos, true);
        this.pos += 4;
        if (len > MAX_STRING_BYTES) {
          throw new Error('Panjang string dalam berkas .net melebihi batas wajar.');
        }
        this.ensure(len);
        const slice = this.bytes.subarray(this.pos, this.pos + len);
        this.pos += len;
        return decodeAnsiOrUtf8(slice);
      }
      case VA_UTF8STRING: {
        this.ensure(4);
        const len = this.view.getUint32(this.pos, true);
        this.pos += 4;
        if (len > MAX_STRING_BYTES) {
          throw new Error('Panjang string UTF-8 dalam berkas .net melebihi batas wajar.');
        }
        this.ensure(len);
        const slice = this.bytes.subarray(this.pos, this.pos + len);
        this.pos += len;
        return utf8LenientDecoder.decode(slice);
      }
      case VA_WSTRING: {
        this.ensure(4);
        const charCount = this.view.getUint32(this.pos, true);
        this.pos += 4;
        const byteLen = charCount * 2;
        if (byteLen > MAX_STRING_BYTES) {
          throw new Error('Panjang string UTF-16 dalam berkas .net melebihi batas wajar.');
        }
        this.ensure(byteLen);
        const slice = this.bytes.subarray(this.pos, this.pos + byteLen);
        this.pos += byteLen;
        return utf16LeDecoder.decode(slice);
      }
      case VA_NULL:
        return '';
      default:
        throw new Error(`Format teks .net tidak valid (tag ${tag} di offset ${this.pos - 1}).`);
    }
  }

  readCount(): number {
    const n = this.readInteger();
    if (!Number.isInteger(n) || n < 0 || n > MAX_ARRAY_COUNT) {
      throw new Error(`Jumlah elemen tidak valid dalam berkas .net (${n}).`);
    }
    return n;
  }

  readStringArray(): string[] {
    const n = this.readCount();
    const out: string[] = new Array(n);
    for (let i = 0; i < n; i++) {
      out[i] = this.readString();
    }
    return out;
  }

  readStringList(): string[] {
    const tag = this.readTag();
    if (tag !== VA_LIST) {
      throw new Error(`Awal daftar .net tidak valid (tag ${tag} di offset ${this.pos - 1}).`);
    }
    const list: string[] = [];
    while (this.peekTag() !== VA_NULL) {
      list.push(this.readString());
      if (list.length > MAX_ARRAY_COUNT) {
        throw new Error('Jumlah item daftar dalam berkas .net melebihi batas.');
      }
    }
    this.pos += 1; // consume vaNull end-of-list marker
    return list;
  }
}

function getStr(arr: string[], idx: number, fallback = ''): string {
  const val = arr[idx];
  return typeof val === 'string' ? val.trim() : fallback;
}

function isValidCoord(x: number, y: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Math.abs(x - MISSING_COORD) > 1 &&
    Math.abs(y - MISSING_COORD) > 1
  );
}

function fmtCoord(v: number): string {
  if (!Number.isFinite(v)) return '0';
  return Number.isInteger(v) ? String(v) : v.toFixed(8).replace(/\.?0+$/, '');
}

function parsePositiveNum(raw: string): number | null {
  if (!raw) return null;
  const n = parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function isNetFileName(fileName: string): boolean {
  return fileName.trim().toLowerCase().endsWith('.net');
}

export function hasEpanetNetSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 11) return false;
  const tag = bytes[0];
  if (tag === VA_STRING || tag === VA_IDENT) {
    const len = bytes[1];
    if (len < EPANET_NET_HEADER.length || bytes.length < 2 + len) return false;
    const text = decodeAnsiOrUtf8(bytes.subarray(2, 2 + len)).trim();
    return text === EPANET_NET_HEADER;
  }
  if (tag === VA_LSTRING || tag === VA_UTF8STRING) {
    if (bytes.length < 5 + EPANET_NET_HEADER.length) return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const len = view.getUint32(1, true);
    if (len < EPANET_NET_HEADER.length || bytes.length < 5 + len) return false;
    const text = decodeAnsiOrUtf8(bytes.subarray(5, 5 + len)).trim();
    return text === EPANET_NET_HEADER;
  }
  return false;
}

export function looksLikeEpanetInpText(text: string): boolean {
  if (!text) return false;
  return /\[(JUNCTIONS|PIPES|RESERVOIRS|TANKS|OPTIONS|TITLE|PUMPS|VALVES)\]/i.test(text);
}

interface ParsedNetNode {
  id: string;
  x: number;
  y: number;
  data: string[];
  demands?: string[];
}

interface ParsedNetLink {
  id: string;
  node1: string;
  node2: string;
  vertices: Array<{ x: number; y: number }>;
  data: string[];
}

/**
 * Decodes an EPANET 2.x binary `.net` buffer into canonical EPANET `.inp` text.
 */
export function convertNetBinaryToInp(bytes: Uint8Array): { inpText: string; version: number } {
  const reader = new DelphiBinaryReader(bytes);

  const signature = reader.readString().trim();
  if (signature !== EPANET_NET_HEADER) {
    throw new Error('Berkas .net bukan format proyek EPANET 2 yang valid.');
  }

  const version = reader.readInteger();
  if (!Number.isInteger(version) || version < VERSION_ID_MIN || version > VERSION_ID_MAX) {
    throw new Error(`Versi berkas EPANET .net tidak didukung (${version}).`);
  }

  // Component counts for JUNCS..CNTRLS (indices 0..9)
  for (let i = 0; i <= 9; i++) {
    reader.readInteger();
  }

  const title = reader.readString();
  const notes = reader.readStringList();
  const optData = reader.readStringArray();
  reader.readBoolean(); // AutoLength

  const patternCount = reader.readCount();
  const patterns: Array<{ id: string; comment: string; multipliers: string[] }> = [];
  for (let i = 0; i < patternCount; i++) {
    patterns.push({
      id: reader.readString(),
      comment: reader.readString(),
      multipliers: reader.readStringList(),
    });
  }

  const curveCount = reader.readCount();
  const curves: Array<{
    id: string;
    comment: string;
    ctype: string;
    xdata: string[];
    ydata: string[];
  }> = [];
  for (let i = 0; i < curveCount; i++) {
    curves.push({
      id: reader.readString(),
      comment: reader.readString(),
      ctype: reader.readString(),
      xdata: reader.readStringList(),
      ydata: reader.readStringList(),
    });
  }

  const readNodeGroup = (withDemands: boolean): ParsedNetNode[] => {
    const count = reader.readCount();
    const list: ParsedNetNode[] = [];
    for (let i = 0; i < count; i++) {
      const id = reader.readString();
      const x = reader.readFloat();
      const y = reader.readFloat();
      const data = reader.readStringArray();
      const demands = withDemands ? reader.readStringList() : undefined;
      list.push({ id, x, y, data, demands });
    }
    return list;
  };

  const junctions = readNodeGroup(true);
  const reservoirs = readNodeGroup(false);
  const tanks = readNodeGroup(false);

  const readLinkGroup = (): ParsedNetLink[] => {
    const count = reader.readCount();
    const list: ParsedNetLink[] = [];
    for (let i = 0; i < count; i++) {
      const id = reader.readString();
      const node1 = reader.readString();
      const node2 = reader.readString();
      const vCount = reader.readCount();
      const vertices: Array<{ x: number; y: number }> = [];
      for (let v = 0; v < vCount; v++) {
        vertices.push({ x: reader.readFloat(), y: reader.readFloat() });
      }
      const data = reader.readStringArray();
      list.push({ id, node1, node2, vertices, data });
    }
    return list;
  };

  const pipes = readLinkGroup();
  const pumps = readLinkGroup();
  const valves = readLinkGroup();

  const simpleControls = reader.readStringList();
  const ruleControls = reader.readStringList();

  const labelCount = reader.readCount();
  const mapLabels: Array<{ text: string; x: number; y: number; anchorId: string }> = [];
  for (let i = 0; i < labelCount; i++) {
    const text = reader.readString();
    const x = reader.readFloat();
    const y = reader.readFloat();
    const anchorId = reader.readString();
    reader.readString(); // fontName
    reader.readInteger(); // fontSize
    reader.readBoolean(); // fontBold
    reader.readBoolean(); // fontItalic
    reader.readInteger(); // meterType
    reader.readString(); // meterId
    mapLabels.push({ text, x, y, anchorId });
  }

  // Optional trailing map dimensions & backdrop (guard against truncated older exports)
  let mapUnits = 'NONE';
  let mapDims: { llx: number; lly: number; urx: number; ury: number } | null = null;
  let backdropFile = '';
  let backdropOffset: { x: number; y: number } | null = null;
  try {
    if (reader.remaining > 0) {
      const llx = reader.readFloat();
      const lly = reader.readFloat();
      const urx = reader.readFloat();
      const ury = reader.readFloat();
      const unitOrd = reader.readInteger();
      mapDims = { llx, lly, urx, ury };
      mapUnits = MAP_UNITS[unitOrd] ?? 'NONE';
    }
    if (reader.remaining > 0) {
      backdropFile = reader.readString();
      backdropOffset = { x: reader.readFloat(), y: reader.readFloat() };
    }
  } catch {
    // Non-fatal: core network topology and options were already parsed completely.
  }

  // Emit canonical EPANET 2.2 .inp text matching Uexport.pas
  const lines: string[] = [];

  lines.push('[TITLE]');
  if (title.trim()) lines.push(title.trim());
  for (const n of notes) {
    if (n.trim()) lines.push(n.trim());
  }
  lines.push('');

  lines.push('[JUNCTIONS]');
  for (const j of junctions) {
    const elev = getStr(j.data, JUNC_ELEV_INDEX, '0') || '0';
    const dem = getStr(j.data, JUNC_DEMAND_INDEX, '0') || '0';
    const pat = getStr(j.data, JUNC_PATTERN_INDEX);
    const comment = getStr(j.data, COMMENT_INDEX);
    const parts = [j.id, elev, dem];
    if (pat) parts.push(pat);
    lines.push(comment ? `${parts.join('\t')}\t;${comment}` : parts.join('\t'));
  }
  lines.push('');

  lines.push('[RESERVOIRS]');
  for (const r of reservoirs) {
    const head = getStr(r.data, RES_HEAD_INDEX, '0') || '0';
    const pat = getStr(r.data, RES_PATTERN_INDEX);
    const comment = getStr(r.data, COMMENT_INDEX);
    const parts = [r.id, head];
    if (pat) parts.push(pat);
    lines.push(comment ? `${parts.join('\t')}\t;${comment}` : parts.join('\t'));
  }
  lines.push('');

  lines.push('[TANKS]');
  for (const t of tanks) {
    const elev = getStr(t.data, TANK_ELEV_INDEX, '0') || '0';
    const initLvl = getStr(t.data, TANK_INITLVL_INDEX, '0') || '0';
    const minLvl = getStr(t.data, TANK_MINLVL_INDEX, '0') || '0';
    const maxLvl = getStr(t.data, TANK_MAXLVL_INDEX, '10') || '10';
    const diam = getStr(t.data, TANK_DIAM_INDEX, '10') || '10';
    const minVol = getStr(t.data, TANK_MINVOL_INDEX, '0') || '0';
    const vCurve = getStr(t.data, TANK_VCURVE_INDEX);
    const overflow =
      version >= VERSION_ID_22 ? getStr(t.data, TANK_OVERFLOW_INDEX, 'No') : 'No';
    const comment = getStr(t.data, COMMENT_INDEX);
    const parts = [t.id, elev, initLvl, minLvl, maxLvl, diam, minVol];
    if (overflow.toLowerCase() === 'yes') {
      parts.push(vCurve || '*', 'Yes');
    } else if (vCurve) {
      parts.push(vCurve);
    }
    lines.push(comment ? `${parts.join('\t')}\t;${comment}` : parts.join('\t'));
  }
  lines.push('');

  lines.push('[PIPES]');
  for (const p of pipes) {
    if (!p.node1 || !p.node2) continue;
    const len = getStr(p.data, PIPE_LEN_INDEX, '100') || '100';
    const diam = getStr(p.data, PIPE_DIAM_INDEX, '100') || '100';
    const rough = getStr(p.data, PIPE_ROUGH_INDEX, '100') || '100';
    const mloss = getStr(p.data, PIPE_MLOSS_INDEX, '0') || '0';
    const status = getStr(p.data, PIPE_STATUS_INDEX, 'Open') || 'Open';
    const comment = getStr(p.data, COMMENT_INDEX);
    const row = [p.id, p.node1, p.node2, len, diam, rough, mloss, status].join('\t');
    lines.push(comment ? `${row}\t;${comment}` : row);
  }
  lines.push('');

  lines.push('[PUMPS]');
  for (const p of pumps) {
    if (!p.node1 || !p.node2) continue;
    const params: string[] = [];
    const hCurve = getStr(p.data, PUMP_HCURVE_INDEX);
    const hp = getStr(p.data, PUMP_HP_INDEX);
    const speed = getStr(p.data, PUMP_SPEED_INDEX);
    const pat = getStr(p.data, PUMP_PATTERN_INDEX);
    const comment = getStr(p.data, COMMENT_INDEX);
    if (hCurve) params.push('HEAD', hCurve);
    else if (hp) params.push('POWER', hp);
    if (speed) params.push('SPEED', speed);
    if (pat) params.push('PATTERN', pat);
    const row = [p.id, p.node1, p.node2, ...params].join('\t');
    lines.push(comment ? `${row}\t;${comment}` : row);
  }
  lines.push('');

  lines.push('[VALVES]');
  for (const v of valves) {
    if (!v.node1 || !v.node2) continue;
    const diam = getStr(v.data, VALVE_DIAM_INDEX, '100') || '100';
    const vType = getStr(v.data, VALVE_TYPE_INDEX, 'PRV') || 'PRV';
    const setting = getStr(v.data, VALVE_SETTING_INDEX, '0') || '0';
    const mloss = getStr(v.data, VALVE_MLOSS_INDEX, '0') || '0';
    const comment = getStr(v.data, COMMENT_INDEX);
    const row = [v.id, v.node1, v.node2, diam, vType, setting, mloss].join('\t');
    lines.push(comment ? `${row}\t;${comment}` : row);
  }
  lines.push('');

  // [TAGS]
  const tagLines: string[] = [];
  for (const n of [...junctions, ...reservoirs, ...tanks]) {
    const tag = getStr(n.data, TAG_INDEX);
    if (tag) tagLines.push(`NODE\t${n.id}\t${tag}`);
  }
  for (const l of [...pipes, ...pumps, ...valves]) {
    const tag = getStr(l.data, TAG_INDEX);
    if (tag) tagLines.push(`LINK\t${l.id}\t${tag}`);
  }
  if (tagLines.length > 0) {
    lines.push('[TAGS]', ...tagLines, '');
  }

  // [DEMANDS] (only junctions with >=2 demand categories, matching Uexport.pas)
  const demandLines: string[] = [];
  for (const j of junctions) {
    if (j.demands && j.demands.length >= 2) {
      for (const raw of j.demands) {
        const parts = raw.split('\r');
        const base = (parts[0] ?? '').trim() || '0';
        const pat = (parts[1] ?? '').trim();
        const cat = (parts[2] ?? '').trim();
        const fields = [j.id, base];
        if (pat) fields.push(pat);
        demandLines.push(cat ? `${fields.join('\t')}\t;${cat}` : fields.join('\t'));
      }
    }
  }
  if (demandLines.length > 0) {
    lines.push('[DEMANDS]', ...demandLines, '');
  }

  // [STATUS]
  const statusLines: string[] = [];
  for (const p of pumps) {
    const speed = parsePositiveNum(getStr(p.data, PUMP_SPEED_INDEX));
    if (speed !== null && Math.abs(speed - 1.0) > 1e-9) {
      statusLines.push(`${p.id}\t${getStr(p.data, PUMP_SPEED_INDEX)}`);
    }
    const status = getStr(p.data, PUMP_STATUS_INDEX);
    if (status.toLowerCase() === 'closed') {
      statusLines.push(`${p.id}\tClosed`);
    }
  }
  for (const v of valves) {
    const status = getStr(v.data, VALVE_STATUS_INDEX);
    if (status && status.toLowerCase() !== 'none') {
      statusLines.push(`${v.id}\t${status}`);
    }
  }
  if (statusLines.length > 0) {
    lines.push('[STATUS]', ...statusLines, '');
  }

  // [PATTERNS]
  if (patterns.length > 0) {
    lines.push('[PATTERNS]');
    for (const pat of patterns) {
      if (pat.comment.trim()) lines.push(`;${pat.comment.trim()}`);
      for (let i = 0; i < pat.multipliers.length; i += 6) {
        const chunk = pat.multipliers.slice(i, i + 6).map((m) => m.trim()).filter(Boolean);
        if (chunk.length > 0) lines.push(`${pat.id}\t${chunk.join('\t')}`);
      }
    }
    lines.push('');
  }

  // [CURVES]
  if (curves.length > 0) {
    lines.push('[CURVES]');
    for (const c of curves) {
      if (c.ctype.trim() || c.comment.trim()) {
        lines.push(`;${c.ctype.trim()}: ${c.comment.trim()}`);
      }
      const pairCount = Math.min(c.xdata.length, c.ydata.length);
      for (let i = 0; i < pairCount; i++) {
        lines.push(`${c.id}\t${c.xdata[i].trim()}\t${c.ydata[i].trim()}`);
      }
    }
    lines.push('');
  }

  if (simpleControls.some((c) => c.trim())) {
    lines.push('[CONTROLS]', ...simpleControls.filter((c) => c.trim()), '');
  }
  if (ruleControls.some((r) => r.trim())) {
    lines.push('[RULES]', ...ruleControls, '');
  }

  // [ENERGY]
  const energyLines: string[] = [];
  if (getStr(optData, EFFIC_INDEX)) energyLines.push(`Global Efficiency\t${getStr(optData, EFFIC_INDEX)}`);
  if (getStr(optData, EPRICE_INDEX)) energyLines.push(`Global Price\t${getStr(optData, EPRICE_INDEX)}`);
  if (getStr(optData, PRICE_PAT_INDEX)) energyLines.push(`Global Pattern\t${getStr(optData, PRICE_PAT_INDEX)}`);
  if (getStr(optData, DMND_CHARGE_INDEX)) energyLines.push(`Demand Charge\t${getStr(optData, DMND_CHARGE_INDEX)}`);
  for (const p of pumps) {
    if (getStr(p.data, PUMP_ECURVE_INDEX)) energyLines.push(`Pump\t${p.id}\tEfficiency\t${getStr(p.data, PUMP_ECURVE_INDEX)}`);
    if (getStr(p.data, PUMP_EPRICE_INDEX)) energyLines.push(`Pump\t${p.id}\tPrice\t${getStr(p.data, PUMP_EPRICE_INDEX)}`);
    if (getStr(p.data, PUMP_PRICEPAT_INDEX)) energyLines.push(`Pump\t${p.id}\tPattern\t${getStr(p.data, PUMP_PRICEPAT_INDEX)}`);
  }
  if (energyLines.length > 0) {
    lines.push('[ENERGY]', ...energyLines, '');
  }

  // [EMITTERS]
  const emitterLines = junctions
    .filter((j) => getStr(j.data, JUNC_EMITTER_INDEX))
    .map((j) => `${j.id}\t${getStr(j.data, JUNC_EMITTER_INDEX)}`);
  if (emitterLines.length > 0) {
    lines.push('[EMITTERS]', ...emitterLines, '');
  }

  // [QUALITY]
  const qualityLines: string[] = [];
  for (const j of junctions) {
    const q = getStr(j.data, JUNC_INITQUAL_INDEX);
    if (q) qualityLines.push(`${j.id}\t${q}`);
  }
  for (const r of reservoirs) {
    const q = getStr(r.data, RES_INITQUAL_INDEX);
    if (q) qualityLines.push(`${r.id}\t${q}`);
  }
  for (const t of tanks) {
    const q = getStr(t.data, TANK_INITQUAL_INDEX);
    if (q) qualityLines.push(`${t.id}\t${q}`);
  }
  if (qualityLines.length > 0) {
    lines.push('[QUALITY]', ...qualityLines, '');
  }

  // [SOURCES]
  const sourceLines: string[] = [];
  const collectSource = (n: ParsedNetNode, idx: number) => {
    const qStr = getStr(n.data, idx);
    if (parsePositiveNum(qStr) !== null) {
      const pat = getStr(n.data, idx + 1);
      const sType = getStr(n.data, idx + 2, 'CONCEN') || 'CONCEN';
      const fields = [n.id, sType, qStr];
      if (pat) fields.push(pat);
      sourceLines.push(fields.join('\t'));
    }
  };
  junctions.forEach((j) => collectSource(j, JUNC_SRCQUAL_INDEX));
  reservoirs.forEach((r) => collectSource(r, RES_SRCQUAL_INDEX));
  tanks.forEach((t) => collectSource(t, TANK_SRCQUAL_INDEX));
  if (sourceLines.length > 0) {
    lines.push('[SOURCES]', ...sourceLines, '');
  }

  // [REACTIONS]
  const reactLines: string[] = [];
  for (const p of pipes) {
    if (getStr(p.data, PIPE_KBULK_INDEX)) reactLines.push(`Bulk\t${p.id}\t${getStr(p.data, PIPE_KBULK_INDEX)}`);
    if (getStr(p.data, PIPE_KWALL_INDEX)) reactLines.push(`Wall\t${p.id}\t${getStr(p.data, PIPE_KWALL_INDEX)}`);
  }
  for (const t of tanks) {
    if (getStr(t.data, TANK_KBULK_INDEX)) reactLines.push(`Tank\t${t.id}\t${getStr(t.data, TANK_KBULK_INDEX)}`);
  }
  if (getStr(optData, BULK_ORDER_INDEX)) {
    reactLines.push(`Order Bulk\t${getStr(optData, BULK_ORDER_INDEX)}`);
    reactLines.push(`Order Tank\t${getStr(optData, BULK_ORDER_INDEX)}`);
  }
  const wallOrder = getStr(optData, WALL_ORDER_INDEX);
  if (wallOrder) {
    reactLines.push(`Order Wall\t${wallOrder.toUpperCase() === 'ZERO' ? '0' : '1'}`);
  }
  if (getStr(optData, GLOBAL_KBULK_INDEX)) reactLines.push(`Global Bulk\t${getStr(optData, GLOBAL_KBULK_INDEX)}`);
  if (getStr(optData, GLOBAL_KWALL_INDEX)) reactLines.push(`Global Wall\t${getStr(optData, GLOBAL_KWALL_INDEX)}`);
  if (getStr(optData, LIMIT_QUAL_INDEX)) reactLines.push(`Limiting Potential\t${getStr(optData, LIMIT_QUAL_INDEX)}`);
  if (getStr(optData, ROUGH_CORREL_INDEX)) reactLines.push(`Roughness Correlation\t${getStr(optData, ROUGH_CORREL_INDEX)}`);
  if (reactLines.length > 0) {
    lines.push('[REACTIONS]', ...reactLines, '');
  }

  // [MIXING]
  const mixLines: string[] = [];
  for (const t of tanks) {
    const model = getStr(t.data, TANK_MIXMODEL_INDEX);
    if (model && model.toUpperCase() !== 'MIXED') {
      const frac = getStr(t.data, TANK_MIXFRAC_INDEX);
      mixLines.push(frac ? `${t.id}\t${model}\t${frac}` : `${t.id}\t${model}`);
    }
  }
  if (mixLines.length > 0) {
    lines.push('[MIXING]', ...mixLines, '');
  }

  // [TIMES]
  lines.push('[TIMES]');
  const pushOpt = (label: string, idx: number) => {
    const val = getStr(optData, idx);
    if (val) lines.push(`${label}\t${val}`);
  };
  pushOpt('Duration', DURATION_INDEX);
  pushOpt('Hydraulic Timestep', HYD_TSTEP_INDEX);
  pushOpt('Quality Timestep', QUAL_TSTEP_INDEX);
  pushOpt('Pattern Timestep', PAT_TSTEP_INDEX);
  pushOpt('Pattern Start', PAT_START_INDEX);
  pushOpt('Report Timestep', RPT_TSTEP_INDEX);
  pushOpt('Report Start', RPT_START_INDEX);
  pushOpt('Start ClockTime', START_TIME_INDEX);
  pushOpt('Statistic', TIME_STAT_INDEX);
  lines.push('');

  // [REPORT]
  lines.push('[REPORT]');
  pushOpt('Status', STATUS_RPT_INDEX);
  lines.push('Summary\tNo');
  lines.push('Page\t0');
  lines.push('');

  // [OPTIONS]
  lines.push('[OPTIONS]');
  pushOpt('Units', FLOW_UNITS_INDEX);
  pushOpt('Headloss', HLOSS_FORM_INDEX);
  pushOpt('Specific Gravity', SPEC_GRAV_INDEX);
  pushOpt('Viscosity', VISCOS_INDEX);
  pushOpt('Trials', TRIALS_INDEX);
  pushOpt('Accuracy', ACCURACY_INDEX);
  if (version >= VERSION_ID_22) {
    if (parsePositiveNum(getStr(optData, HEAD_ERROR_INDEX)) !== null) {
      pushOpt('HEADERROR', HEAD_ERROR_INDEX);
    }
    if (parsePositiveNum(getStr(optData, FLOW_CHANGE_INDEX)) !== null) {
      pushOpt('FLOWCHANGE', FLOW_CHANGE_INDEX);
    }
  }
  pushOpt('CHECKFREQ', CHECK_FREQ_INDEX);
  pushOpt('MAXCHECK', MAX_CHECK_INDEX);
  pushOpt('DAMPLIMIT', DAMP_LIMIT_INDEX);
  const unbalanced = getStr(optData, UNBALANCED_INDEX);
  if (unbalanced) {
    lines.push(
      unbalanced.toLowerCase() === 'stop' ? 'Unbalanced\tStop' : 'Unbalanced\tContinue 10'
    );
  }
  pushOpt('Pattern', GLOBAL_PAT_INDEX);
  pushOpt('Demand Multiplier', DEMAND_MULT_INDEX);
  if (version >= VERSION_ID_22 && getStr(optData, DEMAND_MODEL_INDEX).toUpperCase() === 'PDA') {
    lines.push('Demand Model\tPDA');
    pushOpt('Minimum Pressure', MIN_PRESSURE_INDEX);
    pushOpt('Required Pressure', REQ_PRESSURE_INDEX);
    pushOpt('Pressure Exponent', PRESSURE_EXP_INDEX);
  }
  pushOpt('Emitter Exponent', EMITTER_EXP_INDEX);
  const qualParam = getStr(optData, QUAL_PARAM_INDEX);
  if (qualParam) {
    if (qualParam.toUpperCase() === 'TRACE') {
      lines.push(`Quality\tTrace ${getStr(optData, TRACE_NODE_INDEX)}`.trimEnd());
    } else {
      const qualUnits = getStr(optData, QUAL_UNITS_INDEX);
      lines.push(`Quality\t${qualParam}${qualUnits ? ' ' + qualUnits : ''}`);
    }
  }
  pushOpt('Diffusivity', DIFFUS_INDEX);
  pushOpt('Tolerance', QUAL_TOL_INDEX);
  lines.push('');

  // [COORDINATES]
  lines.push('[COORDINATES]');
  for (const n of [...junctions, ...reservoirs, ...tanks]) {
    if (isValidCoord(n.x, n.y)) {
      lines.push(`${n.id}\t${fmtCoord(n.x)}\t${fmtCoord(n.y)}`);
    }
  }
  lines.push('');

  // [VERTICES]
  const vertexLines: string[] = [];
  for (const l of [...pipes, ...pumps, ...valves]) {
    for (const v of l.vertices) {
      if (isValidCoord(v.x, v.y)) {
        vertexLines.push(`${l.id}\t${fmtCoord(v.x)}\t${fmtCoord(v.y)}`);
      }
    }
  }
  if (vertexLines.length > 0) {
    lines.push('[VERTICES]', ...vertexLines, '');
  }

  // [LABELS]
  if (mapLabels.length > 0) {
    lines.push('[LABELS]');
    for (const lbl of mapLabels) {
      if (isValidCoord(lbl.x, lbl.y)) {
        const cleanText = lbl.text.replace(/"/g, "'");
        lines.push(
          `${fmtCoord(lbl.x)}\t${fmtCoord(lbl.y)}\t"${cleanText}"${lbl.anchorId ? `\t${lbl.anchorId}` : ''}`
        );
      }
    }
    lines.push('');
  }

  // [BACKDROP]
  if (mapDims) {
    lines.push('[BACKDROP]');
    lines.push(
      `DIMENSIONS\t${fmtCoord(mapDims.llx)}\t${fmtCoord(mapDims.lly)}\t${fmtCoord(mapDims.urx)}\t${fmtCoord(mapDims.ury)}`
    );
    lines.push(`UNITS\t${mapUnits}`);
    if (backdropFile) lines.push(`FILE\t${backdropFile}`);
    if (backdropOffset) {
      lines.push(`OFFSET\t${fmtCoord(backdropOffset.x)}\t${fmtCoord(backdropOffset.y)}`);
    }
    lines.push('');
  }

  lines.push('[END]');
  return { inpText: lines.join('\n'), version };
}

/**
 * Opens an EPANET `.net` file (either binary `<EPANET2>` Delphi format or plain-text `.inp`
 * renamed to `.net`) and returns Indopanet's `HydraulicNetwork`.
 */
export function parseEpanetNetBytes(
  bytes: Uint8Array,
  fallbackName = 'Jaringan Impor',
  parseOpts?: { utmZone?: string }
): { network: HydraulicNetwork; sourceFormat: 'net-binary' | 'net-inp-text'; netVersion?: number } {
  if (hasEpanetNetSignature(bytes)) {
    const { inpText, version } = convertNetBinaryToInp(bytes);
    const network = parseInpFile(inpText, fallbackName, parseOpts);
    return { network, sourceFormat: 'net-binary', netVersion: version };
  }

  const maybeText = decodeAnsiOrUtf8(bytes);
  if (looksLikeEpanetInpText(maybeText)) {
    const network = parseInpFile(maybeText, fallbackName, parseOpts);
    return { network, sourceFormat: 'net-inp-text' };
  }

  throw new Error(
    'Berkas .net tidak valid atau bukan proyek EPANET 2.0/2.2 yang didukung.'
  );
}
