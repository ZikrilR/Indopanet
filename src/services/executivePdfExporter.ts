import { formatIdr } from '../engine/boqEstimator';
import {
  buildExecutiveReportData,
  ExecutiveReportOptions,
} from '../engine/executiveReportData';
import { HydraulicNetwork, SimulationResult } from '../engine/types';

function sanitizeFilename(name: string): string {
  const slug = (name || 'indopanet').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return slug || 'indopanet';
}

function safePdfText(s: string): string {
  // jsPDF standard Helvetica supports Latin-1; normalize dashes/typographic marks cleanly
  return String(s || '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\u00b2/g, '2')
    .replace(/\u00b3/g, '3')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function fmtNum(n: number, digits = 2): string {
  return Number.isFinite(n) ? n.toFixed(digits) : '0';
}

/**
 * Generates and downloads an integrated multi-page A4 Executive Engineering PDF Report.
 * Lazy-loads jsPDF so initial app startup stays fast.
 */
export async function exportExecutiveReportPdf(
  network: HydraulicNetwork,
  simResult: SimulationResult,
  options: ExecutiveReportOptions = {}
): Promise<{ filename: string; pageCount: number }> {
  const { jsPDF } = await import('jspdf');
  const data = buildExecutiveReportData(network, simResult, options);
  const isEn = data.lang === 'en';

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 210;
  const pageH = 297;
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageH - 18) {
      doc.addPage();
      y = margin + 4;
    }
  };

  const drawSectionHeading = (num: string, title: string) => {
    ensureSpace(14);
    doc.setDrawColor(14, 116, 144); // #0E7490
    doc.setLineWidth(0.6);
    doc.line(margin, y + 5.2, margin + contentW, y + 5.2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(14, 116, 144);
    doc.text(safePdfText(`${num}. ${title}`), margin, y + 3.8);
    y += 9;
  };

  const drawKpiRow = (
    items: Array<{ label: string; value: string; sub?: string; alert?: boolean }>
  ) => {
    ensureSpace(19);
    const gap = 2.5;
    const boxW = (contentW - gap * (items.length - 1)) / items.length;
    const boxH = 15.5;
    items.forEach((it, idx) => {
      const x = margin + idx * (boxW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, y, boxW, boxH, 1.2, 1.2, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(100, 116, 139);
      doc.text(safePdfText(it.label), x + 2.5, y + 4.4);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      if (it.alert) {
        doc.setTextColor(190, 18, 60);
      } else {
        doc.setTextColor(15, 23, 42);
      }
      doc.text(safePdfText(it.value), x + 2.5, y + 10);

      if (it.sub) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(safePdfText(it.sub), x + 2.5, y + 13.7);
      }
    });
    y += boxH + 4;
  };

  const drawMiniTable = (
    headers: string[],
    rows: string[][],
    colFractions: number[],
    alignRightCols: number[] = []
  ) => {
    const rowH = 5.4;
    ensureSpace(rowH * Math.min(rows.length + 1, 4) + 2);
    // Header
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, rowH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(51, 65, 85);
    let cx = margin;
    headers.forEach((h, i) => {
      const cw = contentW * colFractions[i];
      const tx = alignRightCols.includes(i) ? cx + cw - 1.5 : cx + 1.5;
      doc.text(safePdfText(h), tx, y + 3.7, {
        align: alignRightCols.includes(i) ? 'right' : 'left',
      });
      cx += cw;
    });
    y += rowH;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    rows.forEach((r, ri) => {
      ensureSpace(rowH + 1);
      if (ri % 2 === 1) {
        doc.setFillColor(250, 252, 254);
        doc.rect(margin, y, contentW, rowH, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.15);
      doc.line(margin, y + rowH, margin + contentW, y + rowH);
      doc.setTextColor(30, 41, 59);
      let rx = margin;
      r.forEach((cell, i) => {
        const cw = contentW * colFractions[i];
        const tx = alignRightCols.includes(i) ? rx + cw - 1.5 : rx + 1.5;
        const maxChars = Math.max(8, Math.floor(cw / 1.45));
        const clipped = cell.length > maxChars ? `${cell.slice(0, maxChars - 1)}.` : cell;
        doc.text(safePdfText(clipped), tx, y + 3.7, {
          align: alignRightCols.includes(i) ? 'right' : 'left',
        });
        rx += cw;
      });
      y += rowH;
    });
    y += 3.5;
  };

  // --- PAGE 1 HEADER BANNER ---
  doc.setFillColor(14, 116, 144);
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.text(
    safePdfText(isEn ? 'EXECUTIVE HYDRAULIC REPORT' : 'LAPORAN EKSEKUTIF HIDROLIKA SPAM'),
    margin,
    11.5
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(safePdfText(data.projectName), margin, 17.5);
  doc.setFontSize(7.5);
  const dateStr = new Date(data.generatedAtIso).toLocaleDateString(
    isEn ? 'en-US' : 'id-ID',
    { year: 'numeric', month: 'long', day: 'numeric' }
  );
  doc.text(
    safePdfText(
      `Indopanet EPANET 2.2 · UTM ${data.utmZoneId} · ${data.headlossFormula} / ${data.demandModel} · ${data.flowUnits} · ${dateStr}`
    ),
    margin,
    23
  );
  y = 34;

  if (data.description) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const descLines = doc.splitTextToSize(safePdfText(data.description), contentW);
    doc.text(descLines.slice(0, 2), margin, y);
    y += Math.min(2, descLines.length) * 4 + 2;
  }

  // --- 1. HYDRAULIC SUMMARY & SCHEMATIC ---
  drawSectionHeading(
    '1',
    isEn ? 'Network Overview & Hydraulic Summary' : 'Ringkasan Jaringan & Performa Hidraulika'
  );
  drawKpiRow([
    {
      label: isEn ? 'Network Assets' : 'Total Aset',
      value: `${data.counts.junctions}N / ${data.counts.pipes}P`,
      sub: `${(data.counts.totalPipeLengthM / 1000).toFixed(2)} km · ${data.counts.pumps}Pmp · ${data.counts.tanks}Tnk`,
    },
    {
      label: isEn ? 'Min Pressure' : 'Tekanan Min',
      value: `${fmtNum(data.hydraulics.minPressure)} m`,
      sub: data.hydraulics.minPressureNodeId || '-',
      alert: data.hydraulics.minPressure < 10,
    },
    {
      label: isEn ? 'Max Pressure' : 'Tekanan Maks',
      value: `${fmtNum(data.hydraulics.maxPressure)} m`,
      sub: data.hydraulics.maxPressureNodeId || '-',
    },
    {
      label: isEn ? 'Max Velocity' : 'Kecepatan Maks',
      value: `${fmtNum(data.hydraulics.maxVelocity)} m/s`,
      sub: data.hydraulics.maxVelocityLinkId || '-',
      alert: data.hydraulics.maxVelocity > 3.0,
    },
  ]);

  // Mini vector schematic of network
  const activeNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const activeLinks = Object.values(network.links).filter((l) => l.enabled !== false);
  if (activeNodes.length >= 2) {
    ensureSpace(44);
    const mapH = 38;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(margin, y, contentW, mapH, 1.2, 1.2, 'FD');

    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    for (const n of activeNodes) {
      if (n.lat < minLat) minLat = n.lat;
      if (n.lat > maxLat) maxLat = n.lat;
      if (n.lng < minLng) minLng = n.lng;
      if (n.lng > maxLng) maxLng = n.lng;
    }
    const pad = 4;
    const spanLng = Math.max(maxLng - minLng, 1e-5);
    const spanLat = Math.max(maxLat - minLat, 1e-5);
    const scale = Math.min((contentW - pad * 2) / spanLng, (mapH - pad * 2) / spanLat);
    const drawW = spanLng * scale;
    const drawH = spanLat * scale;
    const ox = margin + (contentW - drawW) / 2;
    const oy = y + (mapH - drawH) / 2;
    const toPdfXY = (lat: number, lng: number) => ({
      x: ox + (lng - minLng) * scale,
      y: oy + (maxLat - lat) * scale,
    });

    for (const l of activeLinks) {
      const a = network.nodes[l.fromNode];
      const b = network.nodes[l.toNode];
      if (!a || !b) continue;
      if (l.type === 'pump') doc.setDrawColor(192, 38, 211);
      else if (l.type === 'valve') doc.setDrawColor(22, 163, 74);
      else doc.setDrawColor(14, 116, 144);
      doc.setLineWidth(l.type === 'pipe' ? 0.45 : 0.65);
      const pts = [a, ...(l.vertices || []), b].map((pt) => toPdfXY(pt.lat, pt.lng));
      for (let i = 0; i < pts.length - 1; i++) {
        doc.line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      }
    }
    for (const n of activeNodes) {
      const p = toPdfXY(n.lat, n.lng);
      if (n.type === 'reservoir') {
        doc.setFillColor(220, 38, 38);
        doc.rect(p.x - 1.2, p.y - 1.2, 2.4, 2.4, 'F');
      } else if (n.type === 'tank') {
        doc.setFillColor(234, 88, 12);
        doc.circle(p.x, p.y, 1.3, 'F');
      } else {
        doc.setFillColor(37, 99, 235);
        doc.circle(p.x, p.y, 0.75, 'F');
      }
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      safePdfText(
        isEn
          ? `Vector schematic · ${data.timestepCount} timesteps · Converged: ${data.convergedAllSteps ? 'Yes' : 'Check warnings'}`
          : `Skema vektor jaringan · ${data.timestepCount} langkah waktu · Konvergen: ${data.convergedAllSteps ? 'Ya' : 'Periksa peringatan'}`
      ),
      margin + 2.5,
      y + mapH - 1.6
    );
    y += mapH + 5;
  }

  // Extremes side-by-side mini tables (sequential for simplicity & clean wrapping)
  if (data.lowestPressureNodes.length > 0) {
    drawMiniTable(
      [isEn ? 'Node (Lowest P)' : 'Simpul (Tekanan Terendah)', isEn ? 'Zone / Note' : 'Zona / Ket.', isEn ? 'Pressure' : 'Tekanan'],
      data.lowestPressureNodes.map((r) => [r.id, r.label, `${fmtNum(r.value)} ${r.unit}`]),
      [0.25, 0.5, 0.25],
      [2]
    );
  }
  if (data.highestVelocityLinks.length > 0) {
    drawMiniTable(
      [isEn ? 'Pipe (Highest V)' : 'Pipa (Kecepatan Tertinggi)', isEn ? 'Spec' : 'Spesifikasi', isEn ? 'Velocity' : 'Kecepatan'],
      data.highestVelocityLinks.map((r) => [r.id, r.label, `${fmtNum(r.value)} ${r.unit}`]),
      [0.25, 0.5, 0.25],
      [2]
    );
  }

  // --- 2. WATER QUALITY ---
  drawSectionHeading(
    '2',
    isEn ? 'Water Quality & Residual Chlorine Audit' : 'Audit Kualitas Air & Sisa Klorin'
  );
  if (data.quality.qualityType === 'CHEMICAL') {
    drawKpiRow([
      {
        label: isEn ? 'Compliance' : 'Kepatuhan Node',
        value: `${data.quality.nodeCompliancePct.toFixed(1)}%`,
        sub: `${data.quality.compliantCount}/${data.quality.junctionCount} node`,
        alert: data.quality.nodeCompliancePct < 80,
      },
      {
        label: isEn ? 'Min Residual' : 'Klorin Min',
        value: `${data.quality.globalMinMgL.toFixed(3)} mg/L`,
        alert: data.quality.globalMinMgL < data.quality.settings.minResidualMgL,
      },
      {
        label: isEn ? 'Avg / Max' : 'Rata2 / Maks',
        value: `${data.quality.globalAvgMgL.toFixed(2)} / ${data.quality.globalMaxMgL.toFixed(2)}`,
        sub: 'mg/L',
      },
      {
        label: isEn ? 'Boosters / Kb,Kw' : 'Booster / Kb,Kw',
        value: `${data.quality.boosters.length} [SOURCES]`,
        sub: `${data.quality.reactions.defaultBulkCoeff} / ${data.quality.reactions.defaultWallCoeff}`,
      },
    ]);
  } else {
    drawKpiRow([
      {
        label: isEn ? 'Quality Mode' : 'Mode Kualitas',
        value: data.quality.qualityType,
      },
      {
        label: isEn ? 'Max Value' : 'Nilai Maks',
        value: fmtNum(data.quality.globalMaxRaw),
        sub: data.quality.qualityType === 'AGE' ? (isEn ? 'hours' : 'jam') : '-',
      },
      {
        label: isEn ? 'Avg Value' : 'Nilai Rata2',
        value: fmtNum(data.quality.globalAvgRaw),
      },
      {
        label: isEn ? 'Global Kb / Kw' : 'Kb / Kw Global',
        value: `${data.quality.reactions.defaultBulkCoeff} / ${data.quality.reactions.defaultWallCoeff}`,
      },
    ]);
  }

  // --- 3. IWA WATER BALANCE & NRW ---
  drawSectionHeading(
    '3',
    isEn ? 'IWA Water Balance & NRW' : 'Neraca Air IWA & Kehilangan Air (NRW)'
  );
  drawKpiRow([
    {
      label: isEn ? 'System Input (SIV)' : 'Input Sistem (SIV)',
      value: `${fmtNum(data.iwa.systemInputVolumeM3Day, 1)}`,
      sub: isEn ? 'm3/day' : 'm3/hari',
    },
    {
      label: isEn ? 'NRW Ratio' : 'Rasio NRW',
      value: `${data.iwa.nrwPct.toFixed(1)}%`,
      sub: data.iwa.nrwStatus.toUpperCase(),
      alert: data.iwa.nrwPct > 25,
    },
    {
      label: isEn ? 'Real / Apparent' : 'Fisik / Komersial',
      value: `${data.iwa.realLossesPct.toFixed(1)}% / ${data.iwa.apparentLossesPct.toFixed(1)}%`,
      sub: isEn ? 'of SIV' : 'dari SIV',
    },
    {
      label: 'ILI (IWA)',
      value: data.iwa.ili > 0 ? data.iwa.ili.toFixed(2) : 'N/A',
      sub: `Band ${data.iwa.iliBand}`,
    },
  ]);

  // --- 4. PUMP ENERGY ---
  drawSectionHeading(
    '4',
    isEn ? 'Pump Energy & Cost Analysis' : 'Laporan Energi & Biaya Pompa'
  );
  if (data.energy.pumpCount === 0) {
    ensureSpace(8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      safePdfText(
        isEn
          ? 'This network operates purely by gravity (0 pumps).'
          : 'Jaringan ini beroperasi secara gravitasi penuh (0 pompa).'
      ),
      margin,
      y + 3
    );
    y += 8;
  } else {
    drawKpiRow([
      {
        label: isEn ? 'Total Energy' : 'Total Energi',
        value: `${fmtNum(data.energy.totalEnergyKwh, 1)} kWh`,
        sub: `${data.energy.durationHours.toFixed(1)} ${isEn ? 'h' : 'jam'}`,
      },
      {
        label: isEn ? 'Specific Energy' : 'Energi Spesifik',
        value: `${fmtNum(data.energy.avgKwhPerM3, 3)}`,
        sub: 'kWh/m3',
      },
      {
        label: isEn ? 'Peak Power' : 'Daya Puncak',
        value: `${fmtNum(data.energy.peakTotalKw, 1)} kW`,
        sub: `${data.energy.activePumpCount}/${data.energy.pumpCount} aktif`,
      },
      {
        label: isEn ? 'Monthly Cost Est.' : 'Est. Biaya / Bln',
        value: formatIdr(data.energy.projectedMonthlyTotalCost, true),
      },
    ]);
    drawMiniTable(
      [isEn ? 'Pump ID' : 'ID Pompa', 'kWh', 'kWh/m3', isEn ? 'Avg Eff.' : 'Ef. Rata2', isEn ? 'Cost' : 'Biaya'],
      data.energy.rows.slice(0, 8).map((r) => [
        r.pumpId,
        fmtNum(r.totalEnergyKwh, 1),
        fmtNum(r.kwhPerM3, 3),
        `${fmtNum(r.avgEfficiencyPct, 1)}%`,
        formatIdr(r.energyCost, true),
      ]),
      [0.24, 0.16, 0.18, 0.18, 0.24],
      [1, 2, 3, 4]
    );
  }

  // --- 5. RAB / BOQ SUMMARY ---
  drawSectionHeading(
    '5',
    isEn ? 'Cost Estimate Summary (BoQ)' : 'Ringkasan Rencana Anggaran Biaya (RAB / BoQ)'
  );
  drawKpiRow([
    {
      label: isEn ? 'Direct Subtotal' : 'Subtotal Fisik',
      value: formatIdr(data.boq.subtotalDirect, true),
    },
    {
      label: isEn ? 'VAT (PPN)' : 'PPN',
      value: formatIdr(data.boq.taxAmount, true),
    },
    {
      label: isEn ? 'Grand Total' : 'Total RAB',
      value: formatIdr(data.boq.grandTotal, true),
    },
    {
      label: isEn ? 'Cost / Meter Pipe' : 'Biaya / m Pipa',
      value: formatIdr(data.boq.costPerMeterPipe, true),
      sub: `${Math.round(data.boq.totalPipeLengthM).toLocaleString('id-ID')} m`,
    },
  ]);

  if (data.boq.pipeBreakdown.length > 0) {
    drawMiniTable(
      [isEn ? 'Material / DN' : 'Material / DN', isEn ? 'Length (m)' : 'Panjang (m)', isEn ? 'Count' : 'Jml', isEn ? 'Cost Est.' : 'Estimasi Biaya'],
      data.boq.pipeBreakdown.slice(0, 8).map((b) => [
        `${b.materialFamily} DN${b.nominalDiameterMm}`,
        Math.round(b.totalLengthM).toLocaleString('id-ID'),
        String(b.pipeCount),
        formatIdr(b.combinedSubtotal, true),
      ]),
      [0.36, 0.22, 0.12, 0.3],
      [1, 2, 3]
    );
  }

  // --- 6. DIAGNOSTICS ---
  if (data.diagnostics.length > 0) {
    drawSectionHeading(
      '6',
      isEn ? 'Key Diagnostics & Recommendations' : 'Diagnostik & Rekomendasi Teknis'
    );
    drawMiniTable(
      [isEn ? 'Code' : 'Kode', isEn ? 'Finding' : 'Temuan', isEn ? 'Suggestion' : 'Saran'],
      data.diagnostics.map((d) => [d.code, d.title, d.suggestion]),
      [0.14, 0.34, 0.52]
    );
  }

  // Add page numbers & footer to every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, pageH - 11, margin + contentW, pageH - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      safePdfText(`Indopanet · ${data.projectName}`),
      margin,
      pageH - 7
    );
    doc.text(
      safePdfText(isEn ? `Page ${p} of ${pageCount}` : `Halaman ${p} dari ${pageCount}`),
      margin + contentW,
      pageH - 7,
      { align: 'right' }
    );
  }

  const filename = `${sanitizeFilename(data.projectName)}_laporan_eksekutif.pdf`;
  doc.save(filename);
  return { filename, pageCount };
}
