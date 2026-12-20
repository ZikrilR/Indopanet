import {
  BoqSettings,
  createDefaultBoqSettings,
  getDefaultPipeUnitPricePerM,
  getExcavationRatePerM,
  makePipePriceKey,
  normalizePipeMaterialFamily,
  PipeMaterialFamily,
  snapNominalDiameterMm,
} from './boqEstimator';
import { suggestPipeRoughness } from './pipeLibraryPresets';
import { HeadlossFormula, HydraulicNetwork, PipeLink } from './types';
import { getUnitConversion } from './units';

export type PipeAgeCondition = 'kritis' | 'tua' | 'menengah' | 'baru' | 'belum_tercatat';

export const MATERIAL_DESIGN_LIFE_YEARS: Record<PipeMaterialFamily, number> = {
  PVC: 40,
  HDPE: 50,
  'Ductile Iron': 60,
  Steel: 45,
  'Cast Iron': 40,
  'Asbestos Cement': 35,
};

export interface PipeAgeAuditRow {
  pipeId: string;
  material: string;
  materialFamily: PipeMaterialFamily;
  nominalDiameterMm: number;
  lengthM: number;
  installYear: number | null;
  ageYears: number | null;
  designLifeYears: number;
  remainingLifeYears: number | null;
  ageRatioPct: number | null;
  condition: PipeAgeCondition;
  currentRoughness: number;
  suggestedRoughness: number;
  roughnessDelta: number;
  roughnessNote: string;
  needsRoughnessCalibration: boolean;
  needsReplacement: boolean;
  replacementDirectCostIdr: number;
  replacementTotalWithTaxIdr: number;
  zone: string;
}

export interface PipeAgeReplacementReport {
  referenceYear: number;
  formula: HeadlossFormula;
  totalPipes: number;
  recordedYearCount: number;
  unrecordedYearCount: number;
  kritisCount: number;
  tuaCount: number;
  menengahCount: number;
  baruCount: number;
  needsRoughnessUpdateCount: number;
  kritisLengthM: number;
  tuaLengthM: number;
  kritisReplacementIdr: number;
  tuaReplacementIdr: number;
  priorityReplacementTotalIdr: number;
  avgAgeYears: number | null;
  rows: PipeAgeAuditRow[];
}

export function computePipeAgeAudit(
  network: HydraulicNetwork,
  boqSettingsPartial?: Partial<BoqSettings>,
  referenceYear = new Date().getFullYear(),
  lang: 'id' | 'en' = 'id'
): PipeAgeReplacementReport {
  const settings: BoqSettings = {
    ...createDefaultBoqSettings(),
    ...(boqSettingsPartial || {}),
  };
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const lengthFactorToM = conv.lengthToM || 1;
  const isSI = !['CFS', 'GPM', 'MGD', 'IMGD', 'AFD'].includes(network.options.flowUnits);
  const diamFactorToMm = isSI ? 1 : 25.4;
  const formula = network.options.headlossFormula || 'H-W';
  const contFrac = settings.includeContingency ? (settings.contingencyPercent || 0) / 100 : 0;
  const taxFrac = settings.includeTax ? (settings.taxPercent || 0) / 100 : 0;
  const taxMult = (1 + contFrac) * (1 + taxFrac);

  const activePipes = Object.values(network.links)
    .filter((l): l is PipeLink => l.enabled !== false && l.type === 'pipe')
    .sort((a, b) => a.id.localeCompare(b.id));

  let recordedYearCount = 0;
  let unrecordedYearCount = 0;
  let kritisCount = 0;
  let tuaCount = 0;
  let menengahCount = 0;
  let baruCount = 0;
  let needsRoughnessUpdateCount = 0;
  let kritisLengthM = 0;
  let tuaLengthM = 0;
  let kritisReplacementIdr = 0;
  let tuaReplacementIdr = 0;
  let ageSum = 0;

  const rows: PipeAgeAuditRow[] = activePipes.map((pipe) => {
    const family = normalizePipeMaterialFamily(pipe.material);
    const designLifeYears = MATERIAL_DESIGN_LIFE_YEARS[family] || 40;
    const lengthM = Math.max(0, (pipe.length || 0) * lengthFactorToM);
    const diameterMmRaw = Math.max(10, (pipe.diameter || 100) * diamFactorToMm);
    const nominalDiameterMm = snapNominalDiameterMm(diameterMmRaw);

    const validYear =
      typeof pipe.installYear === 'number' &&
      Number.isFinite(pipe.installYear) &&
      pipe.installYear > 1900 &&
      pipe.installYear <= referenceYear + 1
        ? Math.round(pipe.installYear)
        : null;

    const ageYears = validYear !== null ? Math.max(0, referenceYear - validYear) : null;
    const remainingLifeYears =
      ageYears !== null ? designLifeYears - ageYears : null;
    const ageRatioPct =
      ageYears !== null ? (ageYears / designLifeYears) * 100 : null;

    let condition: PipeAgeCondition = 'belum_tercatat';
    if (ageYears !== null && ageRatioPct !== null) {
      recordedYearCount++;
      ageSum += ageYears;
      // Asbestos Cement (AC) older than 28 yrs is automatically high replacement priority
      if (
        ageRatioPct >= 85 ||
        (family === 'Asbestos Cement' && ageYears >= 28)
      ) {
        condition = 'kritis';
        kritisCount++;
        kritisLengthM += lengthM;
      } else if (ageRatioPct >= 65) {
        condition = 'tua';
        tuaCount++;
        tuaLengthM += lengthM;
      } else if (ageRatioPct >= 35) {
        condition = 'menengah';
        menengahCount++;
      } else {
        condition = 'baru';
        baruCount++;
      }
    } else {
      unrecordedYearCount++;
    }

    const suggestion = suggestPipeRoughness(
      pipe.material || family,
      validYear,
      formula,
      referenceYear,
      lang,
      network.pipeLibrary
    );
    const currentRoughness = Number.isFinite(pipe.roughness) ? pipe.roughness : 130;
    const roughnessDelta = Math.abs(currentRoughness - suggestion.value);
    const threshold = formula === 'H-W' ? 2 : formula === 'D-W' ? 0.02 : 0.0005;
    const needsRoughnessCalibration = validYear !== null && roughnessDelta >= threshold;
    if (needsRoughnessCalibration) {
      needsRoughnessUpdateCount++;
    }

    // Replacement cost (pipe procurement + installation + trench excavation/restoration)
    const pipeKey = makePipePriceKey(family, nominalDiameterMm);
    const unitPipePrice =
      settings.pipePriceOverrides[pipeKey] ??
      getDefaultPipeUnitPricePerM(family, nominalDiameterMm);
    const excavPrice = settings.includeExcavation
      ? getExcavationRatePerM(nominalDiameterMm, settings.excavationBaseRatePerM)
      : 0;
    const replacementDirectCostIdr = lengthM * (unitPipePrice + excavPrice);
    const replacementTotalWithTaxIdr = replacementDirectCostIdr * taxMult;

    const needsReplacement = condition === 'kritis' || condition === 'tua';
    if (condition === 'kritis') {
      kritisReplacementIdr += replacementTotalWithTaxIdr;
    } else if (condition === 'tua') {
      tuaReplacementIdr += replacementTotalWithTaxIdr;
    }

    const fromZone = network.nodes[pipe.fromNode]?.tag;
    const zone = (pipe.tag || fromZone || 'Umum').trim() || 'Umum';

    return {
      pipeId: pipe.id,
      material: pipe.material || family,
      materialFamily: family,
      nominalDiameterMm,
      lengthM,
      installYear: validYear,
      ageYears,
      designLifeYears,
      remainingLifeYears,
      ageRatioPct,
      condition,
      currentRoughness,
      suggestedRoughness: suggestion.value,
      roughnessDelta,
      roughnessNote: suggestion.note,
      needsRoughnessCalibration,
      needsReplacement,
      replacementDirectCostIdr,
      replacementTotalWithTaxIdr,
      zone,
    };
  });

  // Sort: Kritis first, then Tua, then Menengah, Baru, Belum Tercatat
  const tierRank: Record<PipeAgeCondition, number> = {
    kritis: 0,
    tua: 1,
    menengah: 2,
    baru: 3,
    belum_tercatat: 4,
  };
  rows.sort(
    (a, b) =>
      tierRank[a.condition] - tierRank[b.condition] ||
      (b.ageYears ?? -1) - (a.ageYears ?? -1) ||
      a.pipeId.localeCompare(b.pipeId)
  );

  return {
    referenceYear,
    formula,
    totalPipes: activePipes.length,
    recordedYearCount,
    unrecordedYearCount,
    kritisCount,
    tuaCount,
    menengahCount,
    baruCount,
    needsRoughnessUpdateCount,
    kritisLengthM,
    tuaLengthM,
    kritisReplacementIdr,
    tuaReplacementIdr,
    priorityReplacementTotalIdr: kritisReplacementIdr + tuaReplacementIdr,
    avgAgeYears: recordedYearCount > 0 ? ageSum / recordedYearCount : null,
    rows,
  };
}

/** Pure immutable updater: apply aged roughness suggestion based on material + installYear. */
export function applyAgedRoughnessSuggestions(
  network: HydraulicNetwork,
  pipeIds?: string[],
  referenceYear = new Date().getFullYear()
): { network: HydraulicNetwork; updatedCount: number } {
  const filterSet = pipeIds ? new Set(pipeIds) : null;
  const formula = network.options.headlossFormula || 'H-W';
  const nextLinks = { ...network.links };
  let updatedCount = 0;

  for (const [id, link] of Object.entries(nextLinks)) {
    if (link.enabled === false || link.type !== 'pipe') continue;
    if (filterSet && !filterSet.has(id)) continue;
    if (typeof link.installYear !== 'number' || !Number.isFinite(link.installYear)) continue;

    const suggestion = suggestPipeRoughness(
      link.material,
      link.installYear,
      formula,
      referenceYear,
      'id',
      network.pipeLibrary
    );
    if (Math.abs((link.roughness || 0) - suggestion.value) > 1e-4) {
      nextLinks[id] = {
        ...link,
        roughness: suggestion.value,
      };
      updatedCount++;
    }
  }

  if (updatedCount === 0) return { network, updatedCount: 0 };
  return {
    network: {
      ...network,
      links: nextLinks,
    },
    updatedCount,
  };
}

/** Pure immutable updater: batch-assign installYear (and optionally sync roughness C) on selected or unrecorded pipes. */
export function batchSetPipeInstallYear(
  network: HydraulicNetwork,
  pipeIds: string[],
  installYear: number | null,
  alsoUpdateRoughness = true,
  referenceYear = new Date().getFullYear()
): { network: HydraulicNetwork; updatedCount: number } {
  const idSet = new Set(pipeIds);
  const formula = network.options.headlossFormula || 'H-W';
  const nextLinks = { ...network.links };
  let updatedCount = 0;

  for (const id of idSet) {
    const link = nextLinks[id];
    if (!link || link.type !== 'pipe') continue;
    const cleanYear =
      installYear !== null && Number.isFinite(installYear) && installYear > 1900
        ? Math.round(installYear)
        : null;
    let nextRoughness = link.roughness;
    if (alsoUpdateRoughness && cleanYear !== null) {
      nextRoughness = suggestPipeRoughness(
        link.material,
        cleanYear,
        formula,
        referenceYear,
        'id',
        network.pipeLibrary
      ).value;
    }
    if (link.installYear !== cleanYear || link.roughness !== nextRoughness) {
      nextLinks[id] = {
        ...link,
        installYear: cleanYear,
        roughness: nextRoughness,
      };
      updatedCount++;
    }
  }

  if (updatedCount === 0) return { network, updatedCount: 0 };
  return {
    network: {
      ...network,
      links: nextLinks,
    },
    updatedCount,
  };
}

function csvCell(v: string | number | null | undefined): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportPipeAgeReplacementCsv(
  report: PipeAgeReplacementReport,
  networkName: string,
  lang: 'id' | 'en' = 'id'
): string {
  const isEn = lang === 'en';
  const lines: string[] = [];
  lines.push(
    isEn
      ? 'Indopanet Pipe Age, Roughness Suggestion & Replacement BoQ'
      : 'Audit Umur Pipa, Saran Koefisien Kekasaran & RAB Penggantian Indopanet'
  );
  lines.push(`${isEn ? 'Network' : 'Jaringan'},${csvCell(networkName)}`);
  lines.push(`${isEn ? 'Reference Year' : 'Tahun Referensi'},${report.referenceYear}`);
  lines.push(`${isEn ? 'Priority Replacement Total (IDR)' : 'Estimasi Total RAB Penggantian Kritis+Tua (Rp)'},${Math.round(report.priorityReplacementTotalIdr)}`);
  lines.push('');
  lines.push(
    isEn
      ? 'Pipe ID,Zone,Material,DN (mm),Length (m),Install Year,Age (yr),Condition,Current Roughness,Suggested Roughness,Replacement BoQ (IDR)'
      : 'ID Pipa,Zona,Material,DN (mm),Panjang (m),Tahun Pasang,Umur (thn),Kondisi,Kekasaran Saat Ini,Saran Kekasaran,RAB Penggantian (Rp)'
  );
  for (const r of report.rows) {
    lines.push(
      [
        r.pipeId,
        r.zone,
        r.materialFamily,
        r.nominalDiameterMm,
        r.lengthM.toFixed(1),
        r.installYear ?? '',
        r.ageYears ?? '',
        r.condition.toUpperCase(),
        r.currentRoughness,
        r.suggestedRoughness,
        Math.round(r.replacementTotalWithTaxIdr),
      ]
        .map(csvCell)
        .join(',')
    );
  }
  return '\uFEFF' + lines.join('\r\n');
}
