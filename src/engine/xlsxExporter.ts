import { HydraulicNetwork, SimulationResult } from './types';
import { getUnitConversion } from './units';
import { latLngToUtm } from './utmProjection';
import { buildZipArchive } from '../utils/zipBuilder';
import {
  BoqSettings,
  computeBoqReport,
  createDefaultBoqSettings,
} from './boqEstimator';
import {
  IwaBalanceSettings,
  computeIwaWaterBalance,
  createDefaultIwaSettings,
} from './waterBalanceIwa';
import { computePumpEnergyReport } from './pumpEnergyReport';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetters(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

type CellValue = string | number | null | undefined;

function buildWorksheetXml(rows: CellValue[][], boldFirstRow = true): string {
  const rowXml: string[] = [];
  rows.forEach((row, rIdx) => {
    const rNum = rIdx + 1;
    const styleAttr = boldFirstRow && rIdx === 0 ? ' s="1"' : '';
    const cells = row
      .map((val, cIdx) => {
        if (val === null || val === undefined || val === '') return '';
        const ref = `${colIndexToLetters(cIdx)}${rNum}`;
        if (typeof val === 'number' && Number.isFinite(val)) {
          return `<c r="${ref}"${styleAttr}><v>${val}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t>${escapeXml(String(val))}</t></is></c>`;
      })
      .filter(Boolean)
      .join('');
    rowXml.push(`<row r="${rNum}">${cells}</row>`);
  });

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetData>${rowXml.join('')}</sheetData>` +
    `</worksheet>`
  );
}

/**
 * Exports full network model & hydraulic simulation results as a valid multi-sheet Excel OOXML (.xlsx) workbook.
 * Copyright (c) ZeecDev (MIT License)
 */
export function exportResultsXlsx(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  timestepIndex: number,
  lang: 'id' | 'en' = 'id',
  boqSettings?: Partial<BoqSettings>,
  iwaSettings?: Partial<IwaBalanceSettings>
): Uint8Array {
  const isEn = lang === 'en';
  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);

  const summaryRows: CellValue[][] = [
    [isEn ? 'Property' : 'Parameter', isEn ? 'Value' : 'Nilai', isEn ? 'Notes' : 'Keterangan'],
    [isEn ? 'Project Name' : 'Nama Proyek', network.name, 'Indopanet'],
    [isEn ? 'Copyright' : 'Hak Cipta', 'Copyright (c) ZeecDev', 'MIT Open Source Edition'],
    [isEn ? 'Flow Units' : 'Satuan Debit', network.options.flowUnits, ''],
    [isEn ? 'Headloss Formula' : 'Formula Headloss', network.options.headlossFormula, ''],
    [isEn ? 'Demand Model' : 'Model Demand', network.options.demandModel || 'DDA', ''],
    [isEn ? 'Active Timestep' : 'Langkah Waktu Aktif', ts?.timeLabel || '0:00', ''],
    [isEn ? 'Engine' : 'Mesin Simulasi', simResult?.engineUsed || 'epanet-wasm', 'OWA EPANET 2.2 WASM'],
    [
      isEn ? `Min Pressure (${conv.pressureLabel})` : `Tekanan Minimum (${conv.pressureLabel})`,
      simResult ? Number(simResult.summary.minPressure.toFixed(3)) : null,
      simResult?.summary.minPressureNodeId || '',
    ],
    [
      isEn ? `Max Pressure (${conv.pressureLabel})` : `Tekanan Maksimum (${conv.pressureLabel})`,
      simResult ? Number(simResult.summary.maxPressure.toFixed(3)) : null,
      simResult?.summary.maxPressureNodeId || '',
    ],
    [
      isEn ? `Max Velocity (${conv.velocityLabel})` : `Kecepatan Maksimum (${conv.velocityLabel})`,
      simResult ? Number(simResult.summary.maxVelocity.toFixed(3)) : null,
      simResult?.summary.maxVelocityLinkId || '',
    ],
    [
      isEn ? 'Pump Energy (kWh)' : 'Total Energi Pompa (kWh)',
      simResult ? Number(simResult.summary.totalPumpEnergyKwh.toFixed(2)) : null,
      '',
    ],
  ];

  const prefUtmZone = network.coordinateBounds?.preferredUtmZone;
  const forceUtmZone = prefUtmZone && prefUtmZone !== 'auto' ? prefUtmZone : undefined;

  const junctionRows: CellValue[][] = [
    [
      'ID',
      isEn ? `Elevation (${conv.lengthLabel})` : `Elevasi (${conv.lengthLabel})`,
      isEn ? `Base Demand (${conv.flowLabel})` : `Demand Dasar (${conv.flowLabel})`,
      isEn ? `Actual Demand (${conv.flowLabel})` : `Demand Aktual (${conv.flowLabel})`,
      isEn ? `Head (${conv.lengthLabel})` : `Head (${conv.lengthLabel})`,
      isEn ? `Pressure (${conv.pressureLabel})` : `Tekanan (${conv.pressureLabel})`,
      isEn ? 'Water Age (hr)' : 'Umur Air (jam)',
      isEn ? 'Quality' : 'Kualitas',
      isEn ? 'Zone' : 'Zona DMA',
      'Latitude',
      'Longitude',
      'UTM_Zone',
      'UTM_Easting_m',
      'UTM_Northing_m',
    ],
  ];
  for (const n of Object.values(network.nodes)) {
    if (n.type !== 'junction') continue;
    const r = ts?.nodes[n.id];
    const utm = latLngToUtm(n.lat, n.lng, forceUtmZone);
    junctionRows.push([
      n.id,
      n.elevation,
      n.baseDemand,
      r ? Number(r.demand.toFixed(4)) : null,
      r ? Number(r.head.toFixed(3)) : null,
      r ? Number(r.pressure.toFixed(3)) : null,
      r ? Number(r.waterAge.toFixed(2)) : null,
      r ? Number(r.quality.toFixed(4)) : null,
      n.tag || '',
      n.lat,
      n.lng,
      utm.zoneId,
      utm.easting,
      utm.northing,
    ]);
  }

  const pipeRows: CellValue[][] = [
    [
      'ID',
      isEn ? 'From Node' : 'Dari Node',
      isEn ? 'To Node' : 'Ke Node',
      isEn ? `Length (${conv.lengthLabel})` : `Panjang (${conv.lengthLabel})`,
      isEn ? `Diameter (${conv.diamLabel})` : `Diameter (${conv.diamLabel})`,
      isEn ? 'Roughness' : 'Kekasaran',
      'Material',
      isEn ? `Flow (${conv.flowLabel})` : `Debit (${conv.flowLabel})`,
      isEn ? `Velocity (${conv.velocityLabel})` : `Kecepatan (${conv.velocityLabel})`,
      isEn ? `Unit Headloss (${conv.headlossLabel})` : `Headloss Unit (${conv.headlossLabel})`,
      'Status',
      isEn ? 'Zone' : 'Zona DMA',
    ],
  ];
  for (const l of Object.values(network.links)) {
    if (l.type !== 'pipe') continue;
    const r = ts?.links[l.id];
    pipeRows.push([
      l.id,
      l.fromNode,
      l.toNode,
      l.length,
      l.diameter,
      l.roughness,
      l.material || '',
      r ? Number(r.flow.toFixed(4)) : null,
      r ? Number(r.velocity.toFixed(4)) : null,
      r ? Number(r.unitHeadloss.toFixed(4)) : null,
      r ? r.status : l.status,
      l.tag || '',
    ]);
  }

  const pumpValveRows: CellValue[][] = [
    [
      'ID',
      isEn ? 'Type' : 'Tipe',
      isEn ? 'From Node' : 'Dari Node',
      isEn ? 'To Node' : 'Ke Node',
      isEn ? 'Config / Setting' : 'Konfigurasi / Setting',
      isEn ? `Flow (${conv.flowLabel})` : `Debit (${conv.flowLabel})`,
      isEn ? `Velocity (${conv.velocityLabel})` : `Kecepatan (${conv.velocityLabel})`,
      isEn ? `Headloss (${conv.lengthLabel})` : `Headloss (${conv.lengthLabel})`,
      isEn ? 'Pump Power (kW)' : 'Daya Pompa (kW)',
      'Status',
    ],
  ];
  for (const l of Object.values(network.links)) {
    if (l.type !== 'pump' && l.type !== 'valve') continue;
    const r = ts?.links[l.id];
    const cfg =
      l.type === 'pump'
        ? l.curveId
          ? `Curve:${l.curveId}`
          : l.power
            ? `${l.power} kW`
            : l.pumpType || 'Pump'
        : `${l.valveType} (${l.setting})`;
    pumpValveRows.push([
      l.id,
      l.type.toUpperCase(),
      l.fromNode,
      l.toNode,
      cfg,
      r ? Number(r.flow.toFixed(4)) : null,
      r ? Number(r.velocity.toFixed(4)) : null,
      r ? Number(r.headloss.toFixed(3)) : null,
      r && typeof r.pumpPowerKw === 'number' ? Number(r.pumpPowerKw.toFixed(3)) : null,
      r ? r.status : l.status,
    ]);
  }

  const storageRows: CellValue[][] = [
    [
      'ID',
      isEn ? 'Type' : 'Tipe',
      isEn ? `Elevation / Head (${conv.lengthLabel})` : `Elevasi / Head (${conv.lengthLabel})`,
      isEn ? 'Init Level' : 'Level Awal',
      isEn ? 'Min Level' : 'Level Min',
      isEn ? 'Max Level' : 'Level Maks',
      isEn ? 'Sim Level' : 'Level Simulasi',
      isEn ? 'Full (%)' : 'Terisi (%)',
      isEn ? `Head (${conv.lengthLabel})` : `Head (${conv.lengthLabel})`,
      isEn ? 'Quality' : 'Kualitas',
    ],
  ];
  for (const n of Object.values(network.nodes)) {
    if (n.type !== 'tank' && n.type !== 'reservoir') continue;
    const r = ts?.nodes[n.id];
    storageRows.push([
      n.id,
      n.type.toUpperCase(),
      n.type === 'reservoir' ? n.head : n.elevation,
      n.type === 'tank' ? n.initLevel : null,
      n.type === 'tank' ? n.minLevel : null,
      n.type === 'tank' ? n.maxLevel : null,
      r && typeof r.tankLevel === 'number' ? Number(r.tankLevel.toFixed(3)) : null,
      r && typeof r.tankPercent === 'number' ? Number(r.tankPercent.toFixed(1)) : null,
      r ? Number(r.head.toFixed(3)) : null,
      r ? Number(r.quality.toFixed(4)) : null,
    ]);
  }

  const customerRows: CellValue[][] = [
    [
      'ID',
      isEn ? 'Label' : 'Nama Pelanggan',
      isEn ? 'Customer No' : 'No. Sambungan',
      isEn ? 'Tariff' : 'Golongan',
      isEn ? 'Monthly m3' : 'Pemakaian m3',
      isEn ? `Demand (${conv.flowLabel})` : `Demand (${conv.flowLabel})`,
      isEn ? 'Allocated Junction' : 'Junction Alokasi',
      isEn ? 'Allocated Pipe' : 'Pipa Alokasi',
      isEn ? 'Zone' : 'Zona DMA',
      'Latitude',
      'Longitude',
      'UTM_Zone',
      'UTM_Easting_m',
      'UTM_Northing_m',
    ],
  ];
  for (const cp of Object.values(network.customerPoints ?? {})) {
    const utm = latLngToUtm(cp.lat, cp.lng, forceUtmZone);
    customerRows.push([
      cp.id,
      cp.label,
      cp.customerNumber || '',
      cp.tariffClass || '',
      cp.monthlyUsageM3 ?? null,
      cp.baseDemand,
      cp.allocatedNodeId || '',
      cp.allocatedPipeId || '',
      cp.zone || '',
      cp.lat,
      cp.lng,
      utm.zoneId,
      utm.easting,
      utm.northing,
    ]);
  }

  const effectiveBoqSettings: BoqSettings = {
    ...createDefaultBoqSettings(),
    ...(boqSettings || {}),
  };
  const boq = computeBoqReport(network, { settings: effectiveBoqSettings });
  const boqRows: CellValue[][] = [
    [
      isEn ? 'Code' : 'Kode',
      isEn ? 'Category' : 'Kategori',
      isEn ? 'Work Item Description' : 'Uraian Pekerjaan',
      isEn ? 'Specification' : 'Spesifikasi',
      isEn ? 'Quantity' : 'Volume',
      isEn ? 'Unit' : 'Satuan',
      isEn ? 'Unit Price (IDR)' : 'Harga Satuan (Rp)',
      isEn ? 'Total Price (IDR)' : 'Jumlah Harga (Rp)',
    ],
    ...boq.items.map((item) => [
      item.code,
      item.category.toUpperCase(),
      isEn ? item.descriptionEn : item.descriptionId,
      item.specification,
      item.quantity,
      item.unit,
      item.unitPrice,
      item.totalPrice,
    ]),
    [],
    ['', '', isEn ? 'Direct Cost Subtotal' : 'Subtotal Pekerjaan Fisik', '', '', '', '', boq.subtotalDirect],
    ...(boq.contingencyAmount > 0
      ? [
          [
            '',
            '',
            isEn
              ? `Contingency (${effectiveBoqSettings.contingencyPercent}%)`
              : `Biaya Tak Terduga (${effectiveBoqSettings.contingencyPercent}%)`,
            '',
            '',
            '',
            '',
            boq.contingencyAmount,
          ] as CellValue[],
        ]
      : []),
    ['', '', isEn ? 'Subtotal Before Tax' : 'Subtotal Sebelum PPN', '', '', '', '', boq.subtotalBeforeTax],
    ...(boq.taxAmount > 0
      ? [
          [
            '',
            '',
            `PPN (${effectiveBoqSettings.taxPercent}%)`,
            '',
            '',
            '',
            '',
            boq.taxAmount,
          ] as CellValue[],
        ]
      : []),
    ['', '', isEn ? 'GRAND TOTAL (IDR)' : 'TOTAL RAB (Rp)', '', '', '', '', boq.grandTotal],
    [],
    [
      isEn ? 'DMA Zone Summary' : 'Ringkasan per Zona DMA',
      isEn ? 'Pipes' : 'Pipa',
      isEn ? 'Length (m)' : 'Panjang (m)',
      isEn ? 'Pumps' : 'Pompa',
      isEn ? 'Valves' : 'Katup',
      isEn ? 'Tanks' : 'Tangki',
      isEn ? 'Customers (SR)' : 'Pelanggan (SR)',
      isEn ? 'Est. Direct Cost (IDR)' : 'Est. Biaya Fisik (Rp)',
    ],
    ...boq.zoneBreakdown.map((z) => [
      z.zone,
      z.pipeCount,
      z.pipeLengthM,
      z.pumpCount,
      z.valveCount,
      z.tankCount,
      z.customerCount,
      z.estimatedDirectCost,
    ]),
  ];

  const effectiveIwaSettings: IwaBalanceSettings = {
    ...createDefaultIwaSettings(),
    ...(iwaSettings || {}),
  };
  const iwa = computeIwaWaterBalance(network, simResult, effectiveIwaSettings);
  const iwaRows: CellValue[][] = [
    [
      isEn ? 'IWA Water Balance Component' : 'Komponen Neraca Air IWA',
      isEn ? 'Volume (m3/day)' : 'Volume (m3/hari)',
      isEn ? `Volume (${effectiveIwaSettings.periodDays}d m3)` : `Volume (${effectiveIwaSettings.periodDays} hr m3)`,
      isEn ? '% of SIV' : '% dari SIV',
      isEn ? 'Notes' : 'Keterangan',
    ],
    [
      isEn ? 'System Input Volume (SIV)' : 'Volume Input Sistem (SIV)',
      Number(iwa.systemInputVolumeM3Day.toFixed(2)),
      Number((iwa.systemInputVolumeM3Day * effectiveIwaSettings.periodDays).toFixed(1)),
      100,
      iwa.usedCustomerMeters
        ? isEn
          ? 'Customer meters active'
          : 'Berbasis meter SR pelanggan'
        : isEn
          ? 'Ratio assumptions'
          : 'Berbasis rasio asumsi',
    ],
    [
      isEn ? 'Authorized Consumption' : 'Konsumsi Resmi',
      Number(iwa.authorizedConsumptionM3Day.toFixed(2)),
      Number((iwa.authorizedConsumptionM3Day * effectiveIwaSettings.periodDays).toFixed(1)),
      Number(iwa.authorizedPct.toFixed(2)),
      '',
    ],
    [
      isEn ? 'Billed Authorized (Revenue Water)' : 'Konsumsi Resmi Berekening (RW)',
      Number(iwa.billedAuthorizedM3Day.toFixed(2)),
      Number(iwa.revenueWaterM3Period.toFixed(1)),
      Number(iwa.revenueWaterPct.toFixed(2)),
      '',
    ],
    [
      isEn ? 'Unbilled Authorized' : 'Konsumsi Resmi Tak Berekening',
      Number(iwa.unbilledAuthorizedM3Day.toFixed(2)),
      Number((iwa.unbilledAuthorizedM3Day * effectiveIwaSettings.periodDays).toFixed(1)),
      Number((iwa.systemInputVolumeM3Day > 0 ? (iwa.unbilledAuthorizedM3Day / iwa.systemInputVolumeM3Day) * 100 : 0).toFixed(2)),
      '',
    ],
    [
      isEn ? 'Apparent Losses (Commercial)' : 'Kehilangan Non-Fisik (Komersial)',
      Number(iwa.apparentLossesM3Day.toFixed(2)),
      Number((iwa.apparentLossesM3Day * effectiveIwaSettings.periodDays).toFixed(1)),
      Number(iwa.apparentLossesPct.toFixed(2)),
      '',
    ],
    [
      isEn ? 'Real Losses (Physical)' : 'Kehilangan Fisik (Kebocoran)',
      Number(iwa.realLossesM3Day.toFixed(2)),
      Number((iwa.realLossesM3Day * effectiveIwaSettings.periodDays).toFixed(1)),
      Number(iwa.realLossesPct.toFixed(2)),
      `CARL ${iwa.carlLitersPerConnDay.toFixed(1)} / UARL ${iwa.uarlLitersPerConnDay.toFixed(1)} L/SR/hr`,
    ],
    [
      isEn ? 'Non-Revenue Water (NRW)' : 'Air Tak Berekening (NRW)',
      Number(iwa.nonRevenueWaterM3Day.toFixed(2)),
      Number(iwa.nrwM3Period.toFixed(1)),
      Number(iwa.nrwPct.toFixed(2)),
      `Status: ${iwa.nrwStatus.toUpperCase()}`,
    ],
    [
      isEn ? 'Estimated Revenue Loss (IDR)' : 'Estimasi Kerugian Pendapatan (Rp)',
      null,
      Math.round(iwa.estimatedRevenueLossIdr),
      null,
      `${isEn ? 'Tariff' : 'Tarif'} Rp ${effectiveIwaSettings.tariffIdrPerM3}/m3`,
    ],
    [
      'ILI (Infrastructure Leakage Index)',
      Number(iwa.ili.toFixed(2)),
      null,
      null,
      `${isEn ? 'Band' : 'Kelas'} ${iwa.iliBand}`,
    ],
    [],
    [
      isEn ? 'DMA Zone' : 'Zona DMA',
      isEn ? 'Pipe (km)' : 'Pipa (km)',
      isEn ? 'Customers (SR)' : 'Pelanggan (SR)',
      isEn ? 'Avg Pressure (m)' : 'Tekanan Rata2 (m)',
      'SIV (m3/hr)',
      isEn ? 'Billed (m3/hr)' : 'Berekening (m3/hr)',
      'NRW (m3/hr)',
      'NRW (%)',
      isEn ? 'Est. Loss (IDR)' : 'Est. Rugi (Rp)',
    ],
    ...iwa.dmaBreakdown.map((z) => [
      z.zone,
      Number(z.pipeLengthKm.toFixed(3)),
      z.customerCount,
      Number(z.avgPressureM.toFixed(2)),
      Number(z.sivM3Day.toFixed(2)),
      Number(z.billedM3Day.toFixed(2)),
      Number(z.nrwM3Day.toFixed(2)),
      Number(z.nrwPct.toFixed(2)),
      Math.round(z.monthlyRevenueLossIdr),
    ]),
  ];

  const energyReport = computePumpEnergyReport(network, simResult);
  const energyRows: CellValue[][] = [
    [isEn ? 'EPANET Pump Energy Report' : 'Laporan Energi Pompa (EPANET)', network.name],
    [isEn ? 'Simulation Duration (h)' : 'Durasi Simulasi (jam)', Number(energyReport.durationHours.toFixed(2))],
    [isEn ? 'Energy Tariff (per kWh)' : 'Tarif Energi (per kWh)', energyReport.tariffPerKwh],
    [isEn ? 'Demand Charge (per kW)' : 'Beban Puncak / Demand Charge (per kW)', energyReport.demandChargePerKw],
    [isEn ? 'Total Energy (kWh)' : 'Total Energi (kWh)', Number(energyReport.totalEnergyKwh.toFixed(2))],
    [isEn ? 'Total Volume (m3)' : 'Total Volume Pompa (m3)', Number(energyReport.totalVolumeM3.toFixed(2))],
    [isEn ? 'Specific Energy (kWh/m3)' : 'Energi Spesifik (kWh/m3)', Number(energyReport.avgKwhPerM3.toFixed(4))],
    [isEn ? 'Peak Demand (kW)' : 'Daya Puncak Total (kW)', Number(energyReport.peakTotalKw.toFixed(2))],
    [isEn ? 'Combined Sim Cost' : 'Total Biaya Energi + Puncak', Math.round(energyReport.totalCombinedCost)],
    [isEn ? 'Projected Monthly Total' : 'Proyeksi Biaya / Bulan', Math.round(energyReport.projectedMonthlyTotalCost)],
    [],
    [
      isEn ? 'Pump ID' : 'ID Pompa',
      'Label',
      isEn ? 'Utilization (%)' : 'Utilisasi (%)',
      isEn ? 'Active Hours' : 'Jam Operasi',
      isEn ? 'Avg Efficiency (%)' : 'Efisiensi Rata2 (%)',
      isEn ? 'Volume (m3)' : 'Volume (m3)',
      isEn ? 'Energy (kWh)' : 'Energi (kWh)',
      'kWh/m3',
      isEn ? 'Avg kW' : 'kW Rata2',
      isEn ? 'Peak kW' : 'kW Puncak',
      isEn ? 'Energy Cost' : 'Biaya Energi',
      isEn ? 'Demand Charge' : 'Beban Puncak',
      isEn ? 'Est. Monthly Cost' : 'Proyeksi / Bln',
    ],
    ...energyReport.rows.map((r) => [
      r.pumpId,
      r.label,
      Number(r.utilizationPct.toFixed(1)),
      Number(r.activeHours.toFixed(1)),
      Number(r.avgEfficiencyPct.toFixed(1)),
      Number(r.totalVolumeM3.toFixed(1)),
      Number(r.totalEnergyKwh.toFixed(2)),
      Number(r.kwhPerM3.toFixed(4)),
      Number(r.avgKw.toFixed(2)),
      Number(r.peakKw.toFixed(2)),
      Math.round(r.energyCost),
      Math.round(r.demandChargeCost),
      Math.round(r.projectedMonthlyCost),
    ]),
  ];

  const sheets: Array<{ name: string; rows: CellValue[][] }> = [
    { name: isEn ? 'Summary' : 'Ringkasan', rows: summaryRows },
    { name: 'Junctions', rows: junctionRows },
    { name: isEn ? 'Pipes' : 'Pipa', rows: pipeRows },
    { name: isEn ? 'Pumps_Valves' : 'Pompa_Katup', rows: pumpValveRows },
    { name: isEn ? 'Tanks_Reservoirs' : 'Tangki_Reservoir', rows: storageRows },
    { name: isEn ? 'Customer_Points' : 'Titik_Pelanggan', rows: customerRows },
    { name: isEn ? 'BoQ_Estimate' : 'RAB_BoQ', rows: boqRows },
    { name: isEn ? 'Water_Balance_IWA' : 'Neraca_Air_IWA', rows: iwaRows },
    { name: isEn ? 'Pump_Energy' : 'Energi_Pompa', rows: energyRows },
  ];

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join('') +
    `</Types>`;

  const rootRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>` +
    sheets
      .map((s, i) => `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('') +
    `</sheets></workbook>`;

  const workbookRelsXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join('') +
    `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const stylesXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<fonts count="2">` +
    `<font><sz val="11"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF0369A1"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="3">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFE0F2FE"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="2">` +
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
    `</cellXfs>` +
    `</styleSheet>`;

  return buildZipArchive([
    { path: '[Content_Types].xml', content: contentTypesXml },
    { path: '_rels/.rels', content: rootRelsXml },
    { path: 'xl/workbook.xml', content: workbookXml },
    { path: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { path: 'xl/styles.xml', content: stylesXml },
    ...sheets.map((s, i) => ({
      path: `xl/worksheets/sheet${i + 1}.xml`,
      content: buildWorksheetXml(s.rows, true),
    })),
  ]);
}
