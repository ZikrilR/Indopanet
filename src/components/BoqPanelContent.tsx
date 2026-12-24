import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  AssetSelectionItem,
  HydraulicNetwork,
} from '../engine/types';
import {
  BASE_PIPE_UNIT_PRICES_IDR,
  BoqReport,
  BoqSettings,
  computeBoqReport,
  createDefaultBoqSettings,
  exportBoqCsv,
  formatIdr,
  getDefaultPipeUnitPricePerM,
  getDefaultValveUnitPrice,
  getEffectivePriceDiameters,
  makePipePriceKey,
  PipeMaterialFamily,
  saveBoqSettings,
  STANDARD_PRICE_DIAMETERS_MM,
} from '../engine/boqEstimator';
import {
  applyAgedRoughnessSuggestions,
  batchSetPipeInstallYear,
  computePipeAgeAudit,
  exportPipeAgeReplacementCsv,
  PipeAgeCondition,
} from '../engine/pipeAgeAndReplacement';
import { downloadTextFile } from '../services/localFileService';
import { PipeOptimizerPanel } from './PipeOptimizerPanel';

type BoqSubView = 'summary' | 'pipes' | 'zones' | 'prices' | 'age' | 'optimizer';

export interface BoqPanelContentProps {
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  selectedAssets: AssetSelectionItem[];
  boqSettings: BoqSettings;
  onChangeBoqSettings: (next: BoqSettings) => void;
  onExportXlsx?: () => void;
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
  onSelectPipe?: (pipeId: string) => void;
}

const MATERIAL_FAMILIES: PipeMaterialFamily[] = [
  'PVC',
  'HDPE',
  'Ductile Iron',
  'Steel',
  'Cast Iron',
  'Asbestos Cement',
];

export const BoqPanelContent: React.FC<BoqPanelContentProps> = ({
  lang,
  network,
  selectedAssets,
  boqSettings,
  onChangeBoqSettings,
  onExportXlsx,
  onUpdateNetwork,
  onSelectPipe,
}) => {
  const isEn = lang === 'en';
  const [subView, setSubView] = useState<BoqSubView>('summary');
  const [zoneFilter, setZoneFilter] = useState<string>('');
  const [selectedOnly, setSelectedOnly] = useState<boolean>(false);
  const [priceMat, setPriceMat] = useState<PipeMaterialFamily>('PVC');
  const [customDiamInput, setCustomDiamInput] = useState<string>('');
  const [customPriceInput, setCustomPriceInput] = useState<string>('');
  const [ageFilter, setAgeFilter] = useState<'all' | 'kritis' | 'tua' | 'calibrate'>('all');
  const [batchInstallYearInput, setBatchInstallYearInput] = useState<string>('2005');
  const [ageNotice, setAgeNotice] = useState<string | null>(null);

  const selectedSets = useMemo(() => {
    const linkIds = new Set<string>();
    const nodeIds = new Set<string>();
    const customerIds = new Set<string>();
    for (const s of selectedAssets) {
      if (s.kind === 'link') linkIds.add(s.id);
      else if (s.kind === 'node') nodeIds.add(s.id);
      else if (s.kind === 'customer') customerIds.add(s.id);
    }
    return { linkIds, nodeIds, customerIds };
  }, [selectedAssets]);

  const report: BoqReport = useMemo(
    () =>
      computeBoqReport(network, {
        settings: boqSettings,
        zoneFilter: zoneFilter || undefined,
        selectedLinkIds: selectedOnly && selectedAssets.length > 0 ? selectedSets.linkIds : undefined,
        selectedNodeIds: selectedOnly && selectedAssets.length > 0 ? selectedSets.nodeIds : undefined,
        selectedCustomerIds: selectedOnly && selectedAssets.length > 0 ? selectedSets.customerIds : undefined,
      }),
    [network, boqSettings, zoneFilter, selectedOnly, selectedAssets.length, selectedSets]
  );

  const pipeAgeReport = useMemo(
    () =>
      subView === 'age'
        ? computePipeAgeAudit(network, boqSettings, new Date().getFullYear(), lang)
        : null,
    [subView, network, boqSettings, lang]
  );

  const updateSettings = (patch: Partial<BoqSettings>) => {
    const next: BoqSettings = { ...boqSettings, ...patch };
    saveBoqSettings(next);
    onChangeBoqSettings(next);
  };

  const updateInlineUnitPrice = (
    editableKey: NonNullable<BoqReport['items'][number]['editableKey']>,
    rawValue: string
  ) => {
    const cleaned = Number(rawValue.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(cleaned) || cleaned < 0) return;
    const val = Math.round(cleaned);

    if (editableKey.kind === 'pipe') {
      updateSettings({
        pipePriceOverrides: { ...boqSettings.pipePriceOverrides, [editableKey.key]: val },
      });
    } else if (editableKey.kind === 'valve') {
      updateSettings({
        valvePriceOverrides: { ...boqSettings.valvePriceOverrides, [editableKey.key]: val },
      });
    } else if (editableKey.kind === 'customer') {
      updateSettings({ customerConnectionUnitPrice: val });
    } else if (editableKey.kind === 'excavation') {
      updateSettings({ excavationBaseRatePerM: val });
    } else if (editableKey.kind === 'tank') {
      updateSettings({ tankConcreteCostPerM3: val });
    } else if (editableKey.kind === 'item') {
      updateSettings({
        itemPriceOverrides: { ...boqSettings.itemPriceOverrides, [editableKey.key]: val },
      });
    }
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultBoqSettings();
    saveBoqSettings(defaults);
    onChangeBoqSettings(defaults);
  };

  const handleExportCsv = () => {
    const slug = (network.name || 'indopanet').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const csv = exportBoqCsv(report, network.name, lang, boqSettings);
    downloadTextFile(`${slug}_rab_boq.csv`, csv, 'text/csv;charset=utf-8');
  };

  const warnings = isEn ? report.warningsEn : report.warningsId;
  const maxZoneCost = Math.max(1, ...report.zoneBreakdown.map((z) => z.estimatedDirectCost));
  const standardDiamSet = useMemo(() => new Set(STANDARD_PRICE_DIAMETERS_MM), []);
  const customDiamSet = useMemo(
    () => new Set(boqSettings.customDiametersMm ?? []),
    [boqSettings.customDiametersMm]
  );
  const displayedDiameters = useMemo(() => {
    const netDiams = report.pipeBreakdown.map((r) => r.nominalDiameterMm);
    return getEffectivePriceDiameters(boqSettings, netDiams);
  }, [boqSettings, report.pipeBreakdown]);

  const handleAddCustomDiameter = () => {
    const dn = Math.round(Number(customDiamInput));
    if (!Number.isFinite(dn) || dn < 10 || dn > 5000) return;
    const nextCustomDiams = Array.from(
      new Set([...(boqSettings.customDiametersMm ?? []), dn])
    ).sort((a, b) => a - b);
    const nextOverrides = { ...boqSettings.pipePriceOverrides };
    const priceRaw = Number(customPriceInput.replace(/[^\d.]/g, ''));
    if (customPriceInput.trim() && Number.isFinite(priceRaw) && priceRaw > 0) {
      nextOverrides[makePipePriceKey(priceMat, dn)] = Math.round(priceRaw);
    }
    updateSettings({
      customDiametersMm: nextCustomDiams,
      pipePriceOverrides: nextOverrides,
    });
    setCustomDiamInput('');
    setCustomPriceInput('');
  };

  const handleRemoveCustomDiameter = (dn: number) => {
    const nextCustomDiams = (boqSettings.customDiametersMm ?? []).filter((d) => d !== dn);
    const nextOverrides = { ...boqSettings.pipePriceOverrides };
    for (const mat of MATERIAL_FAMILIES) {
      delete nextOverrides[makePipePriceKey(mat, dn)];
    }
    updateSettings({
      customDiametersMm: nextCustomDiams,
      pipePriceOverrides: nextOverrides,
    });
  };

  return (
    <div className="space-y-1.5" data-testid="boq-panel-content">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
        <div className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-sky-950/35 flex items-baseline justify-between gap-2">
          <span className="text-[10px] font-medium text-sky-700 dark:text-cyan-300 uppercase tracking-wide whitespace-nowrap">
            {isEn ? 'Total BoQ' : 'Total RAB'}
          </span>
          <span
            className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap"
            data-testid="boq-grand-total"
          >
            {formatIdr(report.grandTotal)}
          </span>
        </div>
        <div className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-baseline justify-between gap-2">
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">
            {isEn ? 'Pipe Length' : 'Panjang Pipa'}
          </span>
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
            {report.totalPipeLengthM.toLocaleString('id-ID', { maximumFractionDigits: 1 })} m{' '}
            <span className="text-[10px] font-normal text-slate-500">
              ({report.pipeCount})
            </span>
          </span>
        </div>
        <div className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-baseline justify-between gap-2">
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">
            {isEn ? 'Cost / m' : 'Biaya / m'}
          </span>
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
            {report.costPerMeterPipe > 0 ? formatIdr(report.costPerMeterPipe, true) : '—'}
          </span>
        </div>
        <div className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-baseline justify-between gap-2">
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">
            {isEn ? 'Cost / SR' : 'Biaya / SR'}
          </span>
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
            {report.customerCount > 0 ? (
              <>
                {formatIdr(report.costPerConnection, true)}{' '}
                <span className="text-[10px] font-normal text-slate-500">
                  ({report.customerCount})
                </span>
              </>
            ) : (
              <span className="text-slate-400 font-normal">—</span>
            )}
          </span>
        </div>
      </div>

      {/* Controls & Sub-views Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'summary', label: isEn ? 'BoQ Summary' : 'Rekap BoQ' },
              { id: 'pipes', label: isEn ? 'Pipe Breakdown' : 'Rincian Pipa' },
              { id: 'zones', label: isEn ? 'By DMA Zone' : 'Per Zona DMA' },
              { id: 'prices', label: isEn ? 'Unit Prices' : 'Harga Satuan' },
              { id: 'age', label: isEn ? 'Pipe Age & Replacement' : 'Umur & Penggantian' },
              { id: 'optimizer', label: isEn ? 'DN Optimizer' : 'Optimasi DN' },
            ] as const
          ).map((v) => (
            <button
              key={v.id}
              type="button"
              data-testid={`boq-subview-${v.id}`}
              onClick={() => setSubView(v.id)}
              className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${
                subView === v.id
                  ? 'bg-[#0B6E8C] text-white'
                  : 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/70 hover:bg-slate-200/80 dark:hover:bg-slate-700/70'
              }`}
            >
              {v.label}
            </button>
          ))}

          {report.availableZones.length > 1 && (
            <select
              aria-label={isEn ? 'Filter by DMA zone' : 'Filter berdasarkan zona DMA'}
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="ml-1 px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
            >
              <option value="">{isEn ? 'All Zones' : 'Semua Zona'}</option>
              {report.availableZones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          )}

          {selectedAssets.length > 0 && (
            <label className="ml-1 inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedOnly}
                onChange={(e) => setSelectedOnly(e.target.checked)}
                className="accent-[#0B6E8C]"
              />
              <span>
                {isEn
                  ? `Selected (${selectedAssets.length})`
                  : `Terpilih (${selectedAssets.length})`}
              </span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetDefaults}
            title={isEn ? 'Reset unit prices to default reference values' : 'Kembalikan harga satuan ke nilai referensi awal'}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isEn ? 'Reset' : 'Reset'}</span>
          </button>
          <button
            type="button"
            data-testid="boq-export-csv-btn"
            onClick={handleExportCsv}
            disabled={report.items.length === 0}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45"
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
          {onExportXlsx && (
            <button
              type="button"
              data-testid="boq-export-xlsx-btn"
              onClick={onExportXlsx}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-[#0B6E8C] hover:bg-[#0c627a] text-white"
            >
              <FileSpreadsheet className="w-3 h-3" />
              <span>{isEn ? 'Excel (9 Sheets)' : 'Excel (9 Sheet)'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Assumptions Strip */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={boqSettings.includeExcavation}
            onChange={(e) => updateSettings({ includeExcavation: e.target.checked })}
            className="accent-[#0B6E8C]"
          />
          <span>{isEn ? 'Excavation & Bedding' : 'Galian & Urugan'}</span>
        </label>

        <label className="inline-flex items-center gap-1 cursor-pointer">
          <input
            type="checkbox"
            checked={boqSettings.includeFittings}
            onChange={(e) => updateSettings({ includeFittings: e.target.checked })}
            className="accent-[#0B6E8C]"
          />
          <span>{isEn ? 'Fittings' : 'Aksesori'}</span>
          <input
            type="number"
            min={0}
            max={50}
            step={1}
            value={boqSettings.fittingsPercent}
            disabled={!boqSettings.includeFittings}
            onChange={(e) =>
              updateSettings({ fittingsPercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })
            }
            className="w-11 px-1 py-0.5 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums disabled:opacity-45"
          />
          <span>%</span>
        </label>

        <label className="inline-flex items-center gap-1 cursor-pointer">
          <input
            type="checkbox"
            checked={boqSettings.includeContingency}
            onChange={(e) => updateSettings({ includeContingency: e.target.checked })}
            className="accent-[#0B6E8C]"
          />
          <span>{isEn ? 'Contingency' : 'Tak Terduga'}</span>
          <input
            type="number"
            min={0}
            max={30}
            step={0.5}
            value={boqSettings.contingencyPercent}
            disabled={!boqSettings.includeContingency}
            onChange={(e) =>
              updateSettings({ contingencyPercent: Math.max(0, Math.min(30, Number(e.target.value) || 0)) })
            }
            className="w-11 px-1 py-0.5 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums disabled:opacity-45"
          />
          <span>%</span>
        </label>

        <label className="inline-flex items-center gap-1 cursor-pointer">
          <input
            type="checkbox"
            checked={boqSettings.includeTax}
            onChange={(e) => updateSettings({ includeTax: e.target.checked })}
            className="accent-[#0B6E8C]"
          />
          <span>{isEn ? 'VAT / PPN' : 'PPN'}</span>
          <input
            type="number"
            min={0}
            max={25}
            step={0.5}
            value={boqSettings.taxPercent}
            disabled={!boqSettings.includeTax}
            onChange={(e) =>
              updateSettings({ taxPercent: Math.max(0, Math.min(25, Number(e.target.value) || 0)) })
            }
            className="w-11 px-1 py-0.5 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums disabled:opacity-45"
          />
          <span>%</span>
        </label>
      </div>

      {/* Warnings */}
      {warnings.length > 0 && (
        <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 text-[10px] text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span className="truncate">{warnings.join(' · ')}</span>
        </div>
      )}

      {/* Sub-view: BoQ Summary */}
      {subView === 'summary' && (
        <div className="border border-slate-200 dark:border-slate-800 rounded overflow-x-auto bg-white dark:bg-slate-900/50">
          {report.items.length === 0 ? (
            <div className="px-4 py-6 text-center text-slate-500 dark:text-slate-400">
              {isEn
                ? 'No network assets found in the current scope. Draw pipes or load a demo network to generate an automatic BoQ.'
                : 'Belum ada aset jaringan pada cakupan ini. Gambar pipa atau muat proyek demo untuk menghasilkan RAB otomatis.'}
            </div>
          ) : (
            <table className="w-full text-[11px] border-collapse min-w-[680px]">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-1.5 px-2 text-left font-semibold w-14">{isEn ? 'Code' : 'Kode'}</th>
                  <th className="py-1.5 px-2 text-left font-semibold">{isEn ? 'Work Item' : 'Uraian Pekerjaan'}</th>
                  <th className="py-1.5 px-2 text-left font-semibold">{isEn ? 'Note' : 'Spesifikasi'}</th>
                  <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Qty' : 'Volume'}</th>
                  <th className="py-1.5 px-2 text-center font-semibold">{isEn ? 'Unit' : 'Satuan'}</th>
                  <th className="py-1.5 px-2 text-right font-semibold w-36">{isEn ? 'Unit Price (Rp)' : 'Harga Satuan (Rp)'}</th>
                  <th className="py-1.5 px-2 text-right font-semibold w-36">{isEn ? 'Total (Rp)' : 'Jumlah (Rp)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {report.items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-1 px-2 font-mono text-slate-500">{item.code}</td>
                    <td className="py-1 px-2 text-slate-800 dark:text-slate-100 font-medium">
                      {isEn ? item.descriptionEn : item.descriptionId}
                    </td>
                    <td className="py-1 px-2 text-slate-500 dark:text-slate-400">
                      {item.specification}
                    </td>
                    <td className="py-1 px-2 text-right tabular-nums text-slate-700 dark:text-slate-200">
                      {item.quantity.toLocaleString('id-ID', { maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-1 px-2 text-center text-slate-500">{item.unit}</td>
                    <td className="py-1 px-2 text-right">
                      {item.editableKey ? (
                        <input
                          type="number"
                          min={0}
                          step={item.unit === 'm' ? 5000 : 100000}
                          aria-label={`${isEn ? 'Unit price for' : 'Harga satuan'} ${item.code}`}
                          value={item.unitPrice}
                          onChange={(e) => updateInlineUnitPrice(item.editableKey!, e.target.value)}
                          className="w-28 px-1.5 py-0.5 text-right tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:border-[#0B6E8C] focus:outline-none"
                        />
                      ) : (
                        <span className="tabular-nums text-slate-600 dark:text-slate-300">
                          {item.unitPrice.toLocaleString('id-ID')}
                        </span>
                      )}
                    </td>
                    <td className="py-1 px-2 text-right tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {item.totalPrice.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100">
                <tr>
                  <td colSpan={6} className="py-1 px-2 text-right font-medium text-slate-600 dark:text-slate-300">
                    {isEn ? 'Direct Cost Subtotal' : 'Subtotal Pekerjaan Fisik'}
                  </td>
                  <td className="py-1 px-2 text-right tabular-nums font-semibold">
                    {formatIdr(report.subtotalDirect)}
                  </td>
                </tr>
                {report.contingencyAmount > 0 && (
                  <tr>
                    <td colSpan={6} className="py-0.5 px-2 text-right text-slate-600 dark:text-slate-300">
                      {isEn
                        ? `Contingency (${boqSettings.contingencyPercent}%)`
                        : `Biaya Tak Terduga (${boqSettings.contingencyPercent}%)`}
                    </td>
                    <td className="py-0.5 px-2 text-right tabular-nums">
                      {formatIdr(report.contingencyAmount)}
                    </td>
                  </tr>
                )}
                {report.taxAmount > 0 && (
                  <tr>
                    <td colSpan={6} className="py-0.5 px-2 text-right text-slate-600 dark:text-slate-300">
                      PPN ({boqSettings.taxPercent}%)
                    </td>
                    <td className="py-0.5 px-2 text-right tabular-nums">
                      {formatIdr(report.taxAmount)}
                    </td>
                  </tr>
                )}
                <tr className="border-t border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-sky-950/40">
                  <td colSpan={6} className="py-1.5 px-2 text-right font-bold text-[#0B6E8C] dark:text-cyan-300">
                    {isEn ? 'GRAND TOTAL (IDR)' : 'TOTAL ESTIMASI RAB'}
                  </td>
                  <td className="py-1.5 px-2 text-right tabular-nums font-bold text-[#0B6E8C] dark:text-cyan-300">
                    {formatIdr(report.grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      )}

      {/* Sub-view: Pipe Breakdown */}
      {subView === 'pipes' && (
        <div className="border border-slate-200 dark:border-slate-800 rounded overflow-x-auto bg-white dark:bg-slate-900/50">
          <table className="w-full text-[11px] border-collapse min-w-[640px]">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-1.5 px-2 text-left font-semibold">{isEn ? 'Material' : 'Material'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">DN (mm)</th>
                <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Seg.' : 'Segmen'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Length (m)' : 'Panjang (m)'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Pipe (Rp/m)' : 'Pipa (Rp/m)'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Excav. (Rp/m)' : 'Galian (Rp/m)'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Subtotal (Rp)' : 'Subtotal (Rp)'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {report.pipeBreakdown.map((r) => (
                <tr key={r.key} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="py-1 px-2 font-medium text-slate-800 dark:text-slate-100">{r.materialFamily}</td>
                  <td className="py-1 px-2 text-right tabular-nums">Ø{r.nominalDiameterMm}</td>
                  <td className="py-1 px-2 text-right tabular-nums text-slate-500">{r.pipeCount}</td>
                  <td className="py-1 px-2 text-right tabular-nums">
                    {r.totalLengthM.toLocaleString('id-ID', { maximumFractionDigits: 1 })}
                  </td>
                  <td className="py-1 px-2 text-right tabular-nums">
                    {r.unitPricePerM.toLocaleString('id-ID')}
                  </td>
                  <td className="py-1 px-2 text-right tabular-nums text-slate-500">
                    {r.excavationRatePerM.toLocaleString('id-ID')}
                  </td>
                  <td className="py-1 px-2 text-right tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {r.combinedSubtotal.toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
              {report.pipeBreakdown.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-5 text-center text-slate-500">
                    {isEn ? 'No pipes in selected scope.' : 'Tidak ada pipa pada cakupan ini.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Sub-view: Zone Breakdown */}
      {subView === 'zones' && (
        <div className="border border-slate-200 dark:border-slate-800 rounded overflow-x-auto bg-white dark:bg-slate-900/50">
          <table className="w-full text-[11px] border-collapse min-w-[640px]">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-1.5 px-2 text-left font-semibold">{isEn ? 'DMA Zone' : 'Zona DMA'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Pipe (m)' : 'Pipa (m)'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Assets' : 'P/K/T'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">SR</th>
                <th className="py-1.5 px-2 text-left font-semibold w-44">{isEn ? 'Share' : 'Proporsi'}</th>
                <th className="py-1.5 px-2 text-right font-semibold">{isEn ? 'Est. Direct Cost' : 'Biaya Fisik (Rp)'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {report.zoneBreakdown.map((z) => {
                const pct = report.subtotalDirect > 0 ? (z.estimatedDirectCost / report.subtotalDirect) * 100 : 0;
                const barW = (z.estimatedDirectCost / maxZoneCost) * 100;
                return (
                  <tr key={z.zone} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-1.5 px-2 font-medium text-slate-800 dark:text-slate-100">{z.zone}</td>
                    <td className="py-1.5 px-2 text-right tabular-nums">
                      {z.pipeLengthM.toLocaleString('id-ID', { maximumFractionDigits: 1 })}
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums text-slate-500">
                      {z.pumpCount}/{z.valveCount}/{z.tankCount}
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums">{z.customerCount}</td>
                    <td className="py-1.5 px-2">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                          <div
                            className="h-full bg-[#0B6E8C] dark:bg-cyan-500 rounded"
                            style={{ width: `${Math.max(2, barW)}%` }}
                          />
                        </div>
                        <span className="text-[10px] tabular-nums text-slate-500 w-9 text-right">
                          {pct.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-1.5 px-2 text-right tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {formatIdr(z.estimatedDirectCost)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Sub-view: Editable Unit Price Catalog */}
      {subView === 'prices' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {isEn ? 'Price Reference Label:' : 'Label Acuan Wilayah:'}
              <input
                type="text"
                value={boqSettings.regionLabel}
                onChange={(e) => updateSettings({ regionLabel: e.target.value })}
                className="ml-1.5 px-2 py-0.5 w-60 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
            <label className="flex flex-col gap-0.5 p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
              <span className="text-slate-500">{isEn ? 'SR Connection + Meter (Rp/SR)' : 'Sambungan Rumah / SR (Rp/unit)'}</span>
              <input
                type="number"
                min={0}
                step={50000}
                value={boqSettings.customerConnectionUnitPrice}
                onChange={(e) => updateSettings({ customerConnectionUnitPrice: Math.max(0, Number(e.target.value) || 0) })}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-0.5 p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
              <span className="text-slate-500">{isEn ? 'Base Trench Excavation (Rp/m)' : 'Galian & Urugan Dasar (Rp/m)'}</span>
              <input
                type="number"
                min={0}
                step={5000}
                value={boqSettings.excavationBaseRatePerM}
                onChange={(e) => updateSettings({ excavationBaseRatePerM: Math.max(0, Number(e.target.value) || 0) })}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-0.5 p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
              <span className="text-slate-500">{isEn ? 'Concrete Tank Construction (Rp/m³)' : 'Konstruksi Tangki Beton (Rp/m³)'}</span>
              <input
                type="number"
                min={0}
                step={100000}
                value={boqSettings.tankConcreteCostPerM3}
                onChange={(e) => updateSettings({ tankConcreteCostPerM3: Math.max(0, Number(e.target.value) || 0) })}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {MATERIAL_FAMILIES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPriceMat(m)}
                    className={`px-2 py-0.5 text-[10px] font-medium rounded border transition-colors ${
                      priceMat === m
                        ? 'bg-[#0B6E8C] text-white border-[#0B6E8C]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1 text-[10px]">
                <input
                  type="number"
                  min={10}
                  max={5000}
                  step={1}
                  data-testid="boq-custom-diam-input"
                  placeholder={isEn ? 'Ø mm (e.g. 1400)' : 'Ø mm (mis. 1400)'}
                  value={customDiamInput}
                  onChange={(e) => setCustomDiamInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddCustomDiameter();
                  }}
                  className="w-28 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  step={5000}
                  data-testid="boq-custom-price-input"
                  placeholder={isEn ? 'Rp/m (optional)' : 'Rp/m (opsional)'}
                  value={customPriceInput}
                  onChange={(e) => setCustomPriceInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddCustomDiameter();
                  }}
                  className="w-28 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 tabular-nums"
                />
                <button
                  type="button"
                  data-testid="boq-add-custom-diam-btn"
                  onClick={handleAddCustomDiameter}
                  disabled={!customDiamInput.trim() || Number(customDiamInput) < 10 || Number(customDiamInput) > 5000}
                  className="inline-flex items-center gap-1 px-2 py-0.5 font-medium rounded bg-[#0B6E8C] hover:bg-[#0c627a] text-white disabled:opacity-40"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isEn ? 'Add Size' : 'Tambah Ø'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-1.5">
              {displayedDiameters.map((dn) => {
                const key = makePipePriceKey(priceMat, dn);
                const defVal = BASE_PIPE_UNIT_PRICES_IDR[priceMat][dn] ?? getDefaultPipeUnitPricePerM(priceMat, dn);
                const curVal = boqSettings.pipePriceOverrides[key] ?? defVal;
                const isCustomPrice = boqSettings.pipePriceOverrides[key] !== undefined;
                const isCustomSize = !standardDiamSet.has(dn);
                const canDelete = customDiamSet.has(dn);
                return (
                  <div
                    key={dn}
                    className={`flex flex-col gap-0.5 p-1.5 rounded border text-[10px] ${
                      isCustomPrice || isCustomSize
                        ? 'border-[#0B6E8C]/60 bg-slate-50/80 dark:bg-sky-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Ø{dn} mm
                        {isCustomSize && (
                          <span className="ml-1 font-normal text-[#0B6E8C] dark:text-cyan-300">
                            {isEn ? 'custom' : 'kustom'}
                          </span>
                        )}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomDiameter(dn)}
                          title={isEn ? `Remove custom Ø${dn} mm` : `Hapus diameter kustom Ø${dn} mm`}
                          className="text-slate-400 hover:text-red-500 p-0.5"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      aria-label={`${priceMat} Ø${dn} mm`}
                      value={curVal}
                      onChange={(e) => {
                        const v = Math.max(0, Math.round(Number(e.target.value) || 0));
                        updateSettings({
                          pipePriceOverrides: { ...boqSettings.pipePriceOverrides, [key]: v },
                        });
                      }}
                      className="px-1.5 py-0.5 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 tabular-nums"
                    />
                  </div>
                );
              })}
            </div>
            <div className="text-[10px] text-slate-400">
              {isEn
                ? `Default includes Ø50–Ø1200 mm. Add any custom diameter (10–5000 mm) above; prices auto-save and sync with Excel export. (Ref PRV Ø100: ${formatIdr(getDefaultValveUnitPrice('PRV', 100))})`
                : `Standar mencakup Ø50–Ø1200 mm. Tambahkan ukuran kustom (10–5000 mm) di atas jika diperlukan; perubahan tersimpan otomatis & ikut ke ekspor Excel.`}
            </div>
          </div>
        </div>
      )}

      {subView === 'age' && pipeAgeReport && (
        <div data-testid="boq-age-replacement-panel" className="space-y-2">
          {/* Pipe Age KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 text-[11px] tabular-nums">
            <div className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Recorded Install Year' : 'Tahun Pasang Terdata'}
              </div>
              <div className="font-bold text-slate-900 dark:text-slate-100">
                {pipeAgeReport.recordedYearCount}/{pipeAgeReport.totalPipes}{' '}
                {pipeAgeReport.avgAgeYears !== null && (
                  <span className="text-[10px] font-normal text-slate-500">
                    (Ø {pipeAgeReport.avgAgeYears.toFixed(0)} {isEn ? 'yr' : 'thn'})
                  </span>
                )}
              </div>
            </div>
            <div className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Critical / Aging Pipes' : 'Pipa Kritis / Tua'}
              </div>
              <div className="font-bold text-rose-700 dark:text-rose-400">
                {pipeAgeReport.kritisCount} / {pipeAgeReport.tuaCount}{' '}
                <span className="text-[10px] font-normal text-slate-500">
                  ({Math.round(pipeAgeReport.kritisLengthM + pipeAgeReport.tuaLengthM)} m)
                </span>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Roughness Calibration Due' : 'Perlu Kalibrasi C'}
              </div>
              <div
                data-testid="age-calibration-due-count"
                className="font-bold text-[#0B6E8C] dark:text-cyan-400"
              >
                {pipeAgeReport.needsRoughnessUpdateCount} {isEn ? 'pipes' : 'pipa'}
              </div>
            </div>
            <div className="px-2.5 py-1 rounded border border-rose-200/80 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30">
              <div className="text-[10px] text-rose-700 dark:text-rose-300">
                {isEn ? 'Replacement BoQ (Crit+Aging)' : 'RAB Penggantian (Kritis+Tua)'}
              </div>
              <div
                data-testid="age-replacement-total"
                className="font-bold text-rose-800 dark:text-rose-200"
              >
                {formatIdr(pipeAgeReport.priorityReplacementTotalIdr, true)}
              </div>
            </div>
          </div>

          {ageNotice && (
            <div className="px-2.5 py-1 rounded border border-cyan-300 dark:border-cyan-800 bg-cyan-50 dark:bg-cyan-950/40 text-[11px] text-cyan-900 dark:text-cyan-200 flex items-center justify-between gap-2">
              <span>{ageNotice}</span>
              <button
                type="button"
                onClick={() => setAgeNotice(null)}
                className="text-[10px] underline cursor-pointer"
              >
                {isEn ? 'Dismiss' : 'Tutup'}
              </button>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'all', label: isEn ? 'All' : 'Semua' },
                  { id: 'kritis', label: `${isEn ? 'Critical' : 'Kritis'} (${pipeAgeReport.kritisCount})` },
                  { id: 'tua', label: `${isEn ? 'Aging' : 'Tua'} (${pipeAgeReport.tuaCount})` },
                  { id: 'calibrate', label: `${isEn ? 'Calibrate C' : 'Kalibrasi C'} (${pipeAgeReport.needsRoughnessUpdateCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAgeFilter(f.id)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    ageFilter === f.id
                      ? 'border-[#0B6E8C] dark:border-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 text-[#0B6E8C] dark:text-cyan-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onUpdateNetwork && (
                <>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1920}
                      max={new Date().getFullYear()}
                      data-testid="age-batch-year-input"
                      value={batchInstallYearInput}
                      onChange={(e) => setBatchInstallYearInput(e.target.value)}
                      className="w-16 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      data-testid="age-batch-assign-btn"
                      onClick={() => {
                        const yr = Math.round(Number(batchInstallYearInput));
                        if (!Number.isFinite(yr) || yr < 1920) return;
                        const targetIds =
                          selectedSets.linkIds.size > 0
                            ? Array.from(selectedSets.linkIds)
                            : pipeAgeReport.rows
                                .filter((r) => r.installYear === null)
                                .map((r) => r.pipeId);
                        if (targetIds.length === 0) {
                          setAgeNotice(
                            isEn
                              ? 'Select pipes on map first, or all pipes already have install years.'
                              : 'Pilih pipa di peta terlebih dahulu, atau semua pipa sudah memiliki tahun pasang.'
                          );
                          return;
                        }
                        let count = 0;
                        onUpdateNetwork((prev) => {
                          const res = batchSetPipeInstallYear(prev, targetIds, yr, true);
                          count = res.updatedCount;
                          return res.network;
                        });
                        setAgeNotice(
                          isEn
                            ? `Assigned install year ${yr} & updated roughness on ${count} pipe(s).`
                            : `Tahun pasang ${yr} & saran C diterapkan ke ${count} pipa.`
                        );
                      }}
                      className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-400 font-medium cursor-pointer"
                    >
                      {selectedSets.linkIds.size > 0
                        ? isEn ? `Set Year (${selectedSets.linkIds.size})` : `Set Thn (${selectedSets.linkIds.size} terpilih)`
                        : isEn ? 'Fill Empty Years' : 'Isi Thn Kosong'}
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="age-apply-roughness-btn"
                    disabled={pipeAgeReport.needsRoughnessUpdateCount === 0}
                    onClick={() => {
                      let updated = 0;
                      onUpdateNetwork((prev) => {
                        const res = applyAgedRoughnessSuggestions(prev);
                        updated = res.updatedCount;
                        return res.network;
                      });
                      setAgeNotice(
                        isEn
                          ? `Applied aged roughness suggestion to ${updated} pipe(s).`
                          : `Saran koefisien C umur pipa diterapkan ke ${updated} pipa.`
                      );
                    }}
                    className="px-2.5 py-0.5 rounded bg-[#0B6E8C] hover:bg-[#0c627a] disabled:opacity-40 text-white font-semibold cursor-pointer"
                  >
                    {isEn ? 'Apply Suggested C' : 'Terapkan Saran C'}
                  </button>
                </>
              )}
              <button
                type="button"
                data-testid="age-export-csv-btn"
                onClick={() => {
                  const csv = exportPipeAgeReplacementCsv(pipeAgeReport, network.name, lang);
                  const slug = (network.name || 'indopanet').toLowerCase().replace(/[^a-z0-9]+/g, '_');
                  downloadTextFile(`${slug}_umur_pipa_rab.csv`, csv, 'text/csv;charset=utf-8');
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-400 font-medium cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Pipe Age & Replacement Table */}
          <div className="overflow-x-auto max-h-48 overflow-y-auto rounded border border-slate-200 dark:border-slate-800">
            <table className="w-full text-[11px] font-mono tabular-nums">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-sans text-[10px] border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-2 py-1 text-left font-semibold">{isEn ? 'Pipe' : 'Pipa'}</th>
                  <th className="px-2 py-1 text-left font-semibold">{isEn ? 'Mat / DN' : 'Mat / DN'}</th>
                  <th className="px-2 py-1 text-right font-semibold">{isEn ? 'Year' : 'Tahun'}</th>
                  <th className="px-2 py-1 text-right font-semibold">{isEn ? 'Age' : 'Umur'}</th>
                  <th className="px-2 py-1 text-right font-semibold">
                    {pipeAgeReport.formula === 'H-W' ? 'C → Saran' : 'K → Saran'}
                  </th>
                  <th className="px-2 py-1 text-left font-semibold">{isEn ? 'Tier' : 'Kondisi'}</th>
                  <th className="px-2 py-1 text-right font-semibold">{isEn ? 'Repl. BoQ' : 'RAB Ganti'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 bg-white dark:bg-slate-950/50">
                {pipeAgeReport.rows
                  .filter((r) => {
                    if (ageFilter === 'kritis') return r.condition === 'kritis';
                    if (ageFilter === 'tua') return r.condition === 'tua';
                    if (ageFilter === 'calibrate') return r.needsRoughnessCalibration;
                    return true;
                  })
                  .map((r) => {
                    const tierLabel = (c: PipeAgeCondition) =>
                      c === 'kritis'
                        ? isEn ? 'Critical' : 'Kritis'
                        : c === 'tua'
                          ? isEn ? 'Aging' : 'Tua'
                          : c === 'menengah'
                            ? isEn ? 'Mid' : 'Sedang'
                            : c === 'baru'
                              ? isEn ? 'New' : 'Baru'
                              : isEn ? 'Unset' : 'Kosong';
                    const tierColor =
                      r.condition === 'kritis'
                        ? 'text-rose-700 dark:text-rose-400 font-semibold'
                        : r.condition === 'tua'
                          ? 'text-amber-700 dark:text-amber-400 font-semibold'
                          : r.condition === 'menengah'
                            ? 'text-sky-700 dark:text-cyan-300'
                            : r.condition === 'baru'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400';

                    return (
                      <tr key={r.pipeId} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                        <td className="px-2 py-1 font-bold text-slate-900 dark:text-slate-100">
                          {onSelectPipe ? (
                            <button
                              type="button"
                              onClick={() => onSelectPipe(r.pipeId)}
                              className="text-[#0B6E8C] dark:text-cyan-400 underline hover:opacity-80 cursor-pointer"
                            >
                              {r.pipeId}
                            </button>
                          ) : (
                            r.pipeId
                          )}
                        </td>
                        <td className="px-2 py-1 font-sans text-slate-600 dark:text-slate-300">
                          {r.materialFamily} Ø{r.nominalDiameterMm} ({Math.round(r.lengthM)}m)
                        </td>
                        <td className="px-2 py-1 text-right">
                          {onUpdateNetwork ? (
                            <input
                              type="number"
                              min={1920}
                              max={new Date().getFullYear()}
                              aria-label={`${r.pipeId} install year`}
                              value={r.installYear ?? ''}
                              placeholder="—"
                              onChange={(e) => {
                                const raw = e.target.value.trim();
                                const yr = raw === '' ? null : Math.round(Number(raw));
                                if (yr !== null && (!Number.isFinite(yr) || yr < 1920)) return;
                                onUpdateNetwork((prev) => batchSetPipeInstallYear(prev, [r.pipeId], yr, false).network);
                              }}
                              className="w-14 px-1 py-0.5 text-right rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                            />
                          ) : (
                            r.installYear ?? '—'
                          )}
                        </td>
                        <td className="px-2 py-1 text-right">
                          {r.ageYears !== null ? `${r.ageYears}/${r.designLifeYears}t` : '—'}
                        </td>
                        <td className="px-2 py-1 text-right">
                          <span>{r.currentRoughness}</span>
                          {r.needsRoughnessCalibration && (
                            <span className="text-[#0B6E8C] dark:text-cyan-400 font-semibold">
                              {' '}→ {r.suggestedRoughness}
                            </span>
                          )}
                        </td>
                        <td className={`px-2 py-1 font-sans ${tierColor}`}>{tierLabel(r.condition)}</td>
                        <td className="px-2 py-1 text-right">
                          {formatIdr(r.replacementTotalWithTaxIdr, true)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'optimizer' && (
        <PipeOptimizerPanel
          lang={lang}
          network={network}
          boqSettings={boqSettings}
          selectedPipeIds={Array.from(selectedSets.linkIds)}
          onUpdateNetwork={onUpdateNetwork}
          onSelectPipe={onSelectPipe}
        />
      )}
    </div>
  );
};
