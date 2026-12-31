import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  convertNetBinaryToInp,
  hasEpanetNetSignature,
  isNetFileName,
  parseEpanetNetBytes,
} from './netParser';

// Minimal Delphi TWriter encoder matching USEPA EPANET2.2 Ufileio.pas for deterministic unit testing
class DelphiTestWriter {
  private readonly chunks: number[] = [];

  private pushInt32LE(v: number) {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setInt32(0, v, true);
    this.chunks.push(...new Uint8Array(buf));
  }

  private pushUint32LE(v: number) {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setUint32(0, v, true);
    this.chunks.push(...new Uint8Array(buf));
  }

  writeBoolean(val: boolean) {
    this.chunks.push(val ? 9 : 8);
  }

  writeInteger(val: number) {
    if (val >= -128 && val <= 127) {
      this.chunks.push(2, val & 0xff);
    } else if (val >= -32768 && val <= 32767) {
      this.chunks.push(3);
      const buf = new ArrayBuffer(2);
      new DataView(buf).setInt16(0, val, true);
      this.chunks.push(...new Uint8Array(buf));
    } else {
      this.chunks.push(4);
      this.pushInt32LE(val);
    }
  }

  writeExtended(val: number) {
    this.chunks.push(5); // vaExtended (10-byte IEEE-754 extended little-endian)
    if (val === 0) {
      this.chunks.push(0, 0, 0, 0, 0, 0, 0, 0, 0, Object.is(val, -0) ? 0x80 : 0);
      return;
    }
    const sign = val < 0 ? 1 : 0;
    const abs = Math.abs(val);
    const exp2 = Math.floor(Math.log2(abs));
    const biased = exp2 + 16383;
    // Scale mantissa so integer bit 63 is set (abs / 2^(exp2 - 63))
    const mantBig = BigInt(Math.round(abs * Math.pow(2, 63 - exp2)));
    const low = Number(mantBig & 0xffffffffn);
    const high = Number((mantBig >> 32n) & 0xffffffffn);
    this.pushUint32LE(low);
    this.pushUint32LE(high);
    const se = (sign << 15) | (biased & 0x7fff);
    this.chunks.push(se & 0xff, (se >> 8) & 0xff);
  }

  writeDouble(val: number) {
    this.chunks.push(21); // vaDouble
    const buf = new ArrayBuffer(8);
    new DataView(buf).setFloat64(0, val, true);
    this.chunks.push(...new Uint8Array(buf));
  }

  writeSingle(val: number) {
    this.chunks.push(15); // vaSingle
    const buf = new ArrayBuffer(4);
    new DataView(buf).setFloat32(0, val, true);
    this.chunks.push(...new Uint8Array(buf));
  }

  writeString(str: string) {
    const enc = new TextEncoder().encode(str);
    if (enc.length <= 255) {
      this.chunks.push(6, enc.length, ...enc); // vaString
    } else {
      this.chunks.push(12); // vaLString
      this.pushUint32LE(enc.length);
      this.chunks.push(...enc);
    }
  }

  writeUtf8String(str: string) {
    const enc = new TextEncoder().encode(str);
    this.chunks.push(20); // vaUTF8String
    this.pushUint32LE(enc.length);
    this.chunks.push(...enc);
  }

  writeWString(str: string) {
    this.chunks.push(18); // vaWString
    this.pushUint32LE(str.length);
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      this.chunks.push(code & 0xff, (code >> 8) & 0xff);
    }
  }

  writeArray(arr: string[]) {
    this.writeInteger(arr.length);
    arr.forEach((s) => this.writeString(s));
  }

  writeList(list: string[]) {
    this.chunks.push(1); // vaList
    list.forEach((s) => this.writeString(s));
    this.chunks.push(0); // vaNull
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.chunks);
  }
}

function buildSampleNetBinary(opts: {
  version?: number;
  floatMode?: 'extended' | 'double' | 'single';
  missingCoordForJ2?: boolean;
}): Uint8Array {
  const w = new DelphiTestWriter();
  const wf = (v: number) => {
    if (opts.floatMode === 'double') w.writeDouble(v);
    else if (opts.floatMode === 'single') w.writeSingle(v);
    else w.writeExtended(v);
  };

  w.writeString('<EPANET2>');
  w.writeInteger(opts.version ?? 20201);

  // Component counts JUNCS..CNTRLS (10 ints)
  [2, 1, 1, 2, 1, 1, 1, 1, 1, 1].forEach((c) => w.writeInteger(c));

  // Title & Notes
  w.writeUtf8String('SPAM Uji Coba .NET');
  w.writeList(['Dibuat untuk pengujian parser biner EPANET 2.2']);

  // Options array (45 entries, indices 0..44)
  const opt = new Array<string>(45).fill('');
  opt[0] = 'LPS'; // FLOW_UNITS
  opt[1] = 'H-W'; // HLOSS_FORM
  opt[2] = '1.0'; // SPEC_GRAV
  opt[3] = '1.0'; // VISCOS
  opt[4] = '40'; // TRIALS
  opt[5] = '0.001'; // ACCURACY
  opt[6] = 'Continue'; // UNBALANCED
  opt[8] = '1.0'; // DEMAND_MULT
  opt[9] = '0.5'; // EMITTER_EXP
  opt[10] = 'Full'; // STATUS_RPT
  opt[11] = 'Age'; // QUAL_PARAM
  opt[13] = '1.0'; // DIFFUS
  opt[15] = '0.01'; // QUAL_TOL
  opt[17] = '1'; // BULK_ORDER
  opt[18] = 'First'; // WALL_ORDER
  opt[23] = '24:00'; // DURATION
  opt[24] = '1:00'; // HYD_TSTEP
  opt[25] = '0:05'; // QUAL_TSTEP
  opt[26] = '1:00'; // PAT_TSTEP
  opt[27] = '0:00'; // PAT_START
  opt[28] = '1:00'; // RPT_TSTEP
  opt[29] = '0:00'; // RPT_START
  opt[30] = '12:00 AM'; // START_TIME
  opt[31] = 'None'; // TIME_STAT
  opt[36] = '2'; // CHECK_FREQ
  opt[37] = '10'; // MAX_CHECK
  opt[38] = '0'; // DAMP_LIMIT
  opt[41] = 'PDA'; // DEMAND_MODEL
  opt[42] = '0'; // MIN_PRESSURE
  opt[43] = '15'; // REQ_PRESSURE
  opt[44] = '0.5'; // PRESSURE_EXP
  w.writeArray(opt);
  w.writeBoolean(false); // AutoLength

  // Patterns (1)
  w.writeInteger(1);
  w.writeString('PAT1');
  w.writeString('Pola harian');
  w.writeList(['0.8', '1.0', '1.3', '1.1', '0.9', '0.7', '0.6']);

  // Curves (1)
  w.writeInteger(1);
  w.writeString('PUMP_C1');
  w.writeString('Kurva pompa utama');
  w.writeString('PUMP');
  w.writeList(['0', '20', '40']);
  w.writeList(['60', '48', '20']);

  // Junctions (2)
  w.writeInteger(2);
  // J1 with multi-demand categories
  w.writeWString('J1');
  wf(107.6191);
  wf(-6.9175);
  const j1 = new Array<string>(11).fill('');
  j1[0] = 'Simpul utama';
  j1[1] = 'DMA-1';
  j1[2] = '12.5';
  j1[3] = '4.2';
  j1[4] = 'PAT1';
  w.writeArray(j1);
  w.writeList(['3.0\rPAT1\rDomestik', '1.2\r\rKomersial']);

  // J2 (optionally MISSING coord)
  w.writeString('J2');
  wf(opts.missingCoordForJ2 ? -1.0e10 : 107.624);
  wf(opts.missingCoordForJ2 ? -1.0e10 : -6.9205);
  const j2 = new Array<string>(11).fill('');
  j2[2] = '10';
  j2[3] = '2.5';
  w.writeArray(j2);
  w.writeList([]);

  // Reservoirs (1)
  w.writeInteger(1);
  w.writeString('R1');
  wf(107.615);
  wf(-6.915);
  const r1 = new Array<string>(8).fill('');
  r1[2] = '75';
  w.writeArray(r1);

  // Tanks (1)
  w.writeInteger(1);
  w.writeString('T1');
  wf(107.6215);
  wf(-6.9185);
  const t1 = new Array<string>(17).fill('');
  t1[2] = '40';
  t1[3] = '3';
  t1[4] = '1';
  t1[5] = '6';
  t1[6] = '12';
  t1[7] = '0';
  t1[9] = 'MIXED';
  t1[16] = 'Yes';
  w.writeArray(t1);

  // Pipes (2)
  w.writeInteger(2);
  w.writeString('P1');
  w.writeString('R1');
  w.writeString('T1');
  w.writeInteger(1); // 1 vertex
  wf(107.618);
  wf(-6.9165);
  const p1 = new Array<string>(9).fill('');
  p1[1] = 'TRANS';
  p1[2] = '450';
  p1[3] = '200';
  p1[4] = '130';
  p1[5] = '0';
  p1[6] = 'Open';
  w.writeArray(p1);

  w.writeString('P2');
  w.writeString('J1');
  w.writeString('J2');
  w.writeInteger(0);
  const p2 = new Array<string>(9).fill('');
  p2[2] = '300';
  p2[3] = '150';
  p2[4] = '120';
  p2[5] = '0.2';
  p2[6] = 'Open';
  w.writeArray(p2);

  // Pumps (1)
  w.writeInteger(1);
  w.writeString('PU1');
  w.writeString('T1');
  w.writeString('J1');
  w.writeInteger(0);
  const pu1 = new Array<string>(10).fill('');
  pu1[2] = 'PUMP_C1';
  pu1[4] = '1.0';
  pu1[6] = 'Open';
  w.writeArray(pu1);

  // Valves (1)
  w.writeInteger(1);
  w.writeString('V1');
  w.writeString('J2');
  w.writeString('T1');
  w.writeInteger(0);
  const v1 = new Array<string>(7).fill('');
  v1[2] = '100';
  v1[3] = 'PRV';
  v1[4] = '25';
  v1[5] = '0';
  v1[6] = 'None';
  w.writeArray(v1);

  // Controls & Rules
  w.writeList(['LINK PU1 CLOSED IF NODE T1 BELOW 1.5']);
  w.writeList(['RULE R1', 'IF NODE T1 LEVEL > 5.5', 'THEN PUMP PU1 STATUS IS CLOSED']);

  // Map Labels (1)
  w.writeInteger(1);
  w.writeString('Zona Barat');
  wf(107.62);
  wf(-6.917);
  w.writeString('J1');
  w.writeString('Arial');
  w.writeInteger(9);
  w.writeBoolean(true);
  w.writeBoolean(false);
  w.writeInteger(0);
  w.writeString('');

  // Map Dimensions
  wf(107.61);
  wf(-6.925);
  wf(107.63);
  wf(-6.91);
  w.writeInteger(2); // muDegrees

  // Backdrop
  w.writeString('');
  wf(0);
  wf(0);

  return w.toUint8Array();
}

describe('EPANET .net binary parser', () => {
  it('recognizes .net filenames and <EPANET2> binary signature', () => {
    assert.equal(isNetFileName('Jaringan.NET'), true);
    assert.equal(isNetFileName('jaringan.inp'), false);
    const bytes = buildSampleNetBinary({ version: 20201 });
    assert.equal(hasEpanetNetSignature(bytes), true);
    assert.equal(hasEpanetNetSignature(new TextEncoder().encode('[JUNCTIONS]\n')), false);
  });

  it('decodes EPANET 2.2 binary .net (80-bit extended floats) into full HydraulicNetwork', () => {
    const bytes = buildSampleNetBinary({ version: 20201, floatMode: 'extended' });
    const { inpText, version } = convertNetBinaryToInp(bytes);
    assert.equal(version, 20201);
    assert.match(inpText, /\[JUNCTIONS\]/);
    assert.match(inpText, /Demand Model\tPDA/);
    assert.match(inpText, /Yes/); // tank overflow

    const res = parseEpanetNetBytes(bytes, 'test_model');
    assert.equal(res.sourceFormat, 'net-binary');
    assert.equal(res.netVersion, 20201);
    const net = res.network;
    assert.equal(net.name, 'SPAM Uji Coba .NET');
    assert.equal(Object.keys(net.nodes).length, 4); // J1, J2, R1, T1
    assert.equal(Object.keys(net.links).length, 4); // P1, P2, PU1, V1
    assert.equal(net.options.flowUnits, 'LPS');
    assert.equal(net.options.demandModel, 'PDA');
    assert.equal(net.options.requiredPressure, 15);
    assert.equal(net.links['P1'].vertices?.length, 1);
    assert.ok(Math.abs(net.nodes['J1'].lat - -6.9175) < 1e-4);
    assert.ok(Math.abs(net.nodes['J1'].lng - 107.6191) < 1e-4);
    assert.equal(net.nodes['J1'].tag, 'DMA-1');
    assert.equal(net.patterns['PAT1']?.multipliers.length, 7);
    assert.equal(net.curves['PUMP_C1']?.points.length, 3);
    assert.equal(net.controls.length, 1);
    assert.equal(net.rules?.length, 1);
    assert.equal(net.mapLabels?.length, 1);
  });

  it('supports EPANET 2.00.05 files, Double/Single floats, and skips MISSING (-1e10) coords', () => {
    const bytes = buildSampleNetBinary({
      version: 20005,
      floatMode: 'double',
      missingCoordForJ2: true,
    });
    const { inpText, version } = convertNetBinaryToInp(bytes);
    assert.equal(version, 20005);
    // J2 has MISSING sentinel -> must NOT appear inside [COORDINATES]
    const coordSection = inpText.split('[COORDINATES]')[1]?.split('[')[0] ?? '';
    assert.ok(!coordSection.includes('\nJ2\t'));

    const singleBytes = buildSampleNetBinary({ version: 20005, floatMode: 'single' });
    const parsedSingle = parseEpanetNetBytes(singleBytes, 'legacy');
    assert.equal(parsedSingle.sourceFormat, 'net-binary');
    assert.equal(Object.keys(parsedSingle.network.nodes).length, 4);
  });

  it('falls back cleanly when a plain-text .inp file is renamed to .net', () => {
    const inpText = [
      '[TITLE]',
      'Teks INP sebagai NET',
      '[JUNCTIONS]',
      'J1 10 2.5',
      '[RESERVOIRS]',
      'R1 45',
      '[PIPES]',
      'P1 R1 J1 120 100 130 0 Open',
      '[COORDINATES]',
      'R1 107.61 -6.91',
      'J1 107.62 -6.92',
      '[END]',
    ].join('\n');
    const res = parseEpanetNetBytes(new TextEncoder().encode(inpText), 'renamed');
    assert.equal(res.sourceFormat, 'net-inp-text');
    assert.equal(res.network.name, 'Teks INP sebagai NET');
    assert.equal(Object.keys(res.network.nodes).length, 2);
    assert.equal(Object.keys(res.network.links).length, 1);
  });

  it('rejects corrupt or invalid .net files with a clear error message', () => {
    assert.throws(
      () => parseEpanetNetBytes(new Uint8Array([1, 2, 3, 4, 5]), 'broken.net'),
      /tidak valid/i
    );
    const truncated = buildSampleNetBinary({ version: 20201 }).slice(0, 40);
    assert.throws(() => parseEpanetNetBytes(truncated, 'cut.net'), /terpotong|tidak/i);
  });
});
