import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Home,
  X,
} from 'lucide-react';
import { CustomerPoint, HydraulicNetwork } from '../engine/types';
import {
  buildCustomerPointsFromDataset,
  convertDemandToFlowUnits,
  convertFlowUnitsToLpd,
  CustomerDemandInputUnit,
  CustomerImportDemandConfig,
  CustomerImportFieldMapping,
  ParsedCustomerDataset,
  parseCsvCustomerPoints,
  parseDxfCustomerPoints,
  parseGeoJsonCustomerPoints,
  parseShapefileCustomerPoints,
} from '../engine/customerImporters';
import { getUnitConversion } from '../engine/units';
import { useI18n } from '../i18n/I18nContext';

export interface CustomerPointWizardModalProps {
  isOpen: boolean;
  network: HydraulicNetwork;
  onClose: () => void;
  onImportComplete: (imported: Record<string, CustomerPoint>, autoOpenAllocation: boolean) => void;
}

function autoPickField(fields: string[], candidates: string[]): string {
  const lowerMap = new Map(fields.map((f) => [f.toLowerCase(), f]));
  for (const c of candidates) {
    if (lowerMap.has(c)) return lowerMap.get(c)!;
  }
  for (const f of fields) {
    const tokens = f.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    if (candidates.some((c) => tokens.includes(c))) return f;
  }
  for (const f of fields) {
    const fl = f.toLowerCase();
    if (candidates.some((c) => c.length >= 3 && fl.includes(c))) return f;
  }
  return '';
}

export const CustomerPointWizardModal: React.FC<CustomerPointWizardModalProps> = ({
  isOpen,
  network,
  onClose,
  onImportComplete,
}) => {
  const { lang, t } = useI18n();
  const isId = lang === 'id';
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [dataset, setDataset] = useState<ParsedCustomerDataset | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [mapping, setMapping] = useState<CustomerImportFieldMapping>({
    idField: '',
    labelField: '',
    latField: '',
    lngField: '',
    demandField: '',
    zoneField: '',
    customerNumberField: '',
    tariffField: '',
    meterStatusField: '',
  });

  const [demandConfig, setDemandConfig] = useState<CustomerImportDemandConfig>({
    inputUnit: 'l/d',
    fallbackDemand: 600,
    daysPerMonth: 30,
    patternId: Object.keys(network.patterns)[0] || '',
    defaultZone: '',
  });
  const [autoAllocateAfter, setAutoAllocateAfter] = useState(true);

  const resetAndClose = () => {
    setStep(1);
    setDataset(null);
    setParseError(null);
    onClose();
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setParseError(null);
    setIsParsing(true);
    try {
      const files = Array.from(fileList);
      const primary = files[0];
      const lower = primary.name.toLowerCase();

      let parsed: ParsedCustomerDataset;
      if (lower.endsWith('.zip') || files.some((f) => f.name.toLowerCase().endsWith('.shp'))) {
        const buffers = await Promise.all(
          files.map(async (f) => ({ name: f.name, buffer: await f.arrayBuffer() }))
        );
        parsed = await parseShapefileCustomerPoints(buffers);
      } else if (lower.endsWith('.dxf')) {
        parsed = parseDxfCustomerPoints(await primary.text(), primary.name);
      } else if (lower.endsWith('.geojson') || lower.endsWith('.json')) {
        parsed = parseGeoJsonCustomerPoints(await primary.text(), primary.name);
      } else {
        parsed = parseCsvCustomerPoints(await primary.text(), primary.name);
      }

      setDataset(parsed);
      setMapping({
        idField: autoPickField(parsed.fields, ['id', 'kode', 'fid', 'objectid']),
        labelField: autoPickField(parsed.fields, ['label', 'nama', 'name', 'pelanggan', 'alamat']),
        latField: autoPickField(parsed.fields, ['lat', 'latitude', 'lintang', 'y']),
        lngField: autoPickField(parsed.fields, ['lng', 'lon', 'long', 'longitude', 'bujur', 'x']),
        demandField: autoPickField(parsed.fields, ['demand', 'debit', 'pemakaian', 'usage', 'lpd', 'm3']),
        zoneField: autoPickField(parsed.fields, ['zone', 'zona', 'dma', 'blok']),
        customerNumberField: autoPickField(parsed.fields, ['nosr', 'no_sr', 'sambungan', 'nosamb', 'account']),
        tariffField: autoPickField(parsed.fields, ['tarif', 'tariff', 'golongan', 'kelas']),
        meterStatusField: autoPickField(parsed.fields, ['status', 'meter']),
      });
      setStep(2);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsParsing(false);
    }
  };

  const previewBuilt = useMemo(() => {
    if (!dataset) return [];
    const sampleDataset: ParsedCustomerDataset = {
      ...dataset,
      rows: dataset.rows.slice(0, 5),
    };
    const built = buildCustomerPointsFromDataset(
      sampleDataset,
      mapping,
      demandConfig,
      network.options.flowUnits
    );
    return Object.values(built);
  }, [dataset, mapping, demandConfig, network.options.flowUnits]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.customerPoints.wizardTitle}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[920] bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Home className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {t.customerPoints.wizardTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label={t.common.close}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-3 sm:px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2 bg-slate-50/60 dark:bg-slate-950/30 shrink-0">
          {[
            { num: 1 as const, label: t.customerPoints.stepFile },
            { num: 2 as const, label: t.customerPoints.stepMapping },
            { num: 3 as const, label: t.customerPoints.stepDemands },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              disabled={s.num > 1 && !dataset}
              onClick={() => dataset && setStep(s.num)}
              className={`px-2.5 py-1.5 rounded text-left font-semibold truncate border transition-colors ${
                step === s.num
                  ? 'bg-sky-600 text-white border-sky-600'
                  : dataset && s.num < step
                    ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-cyan-300 border-slate-200 dark:border-slate-700'
                    : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {parseError && step > 1 && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}
          {step === 1 && (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".geojson,.json,.csv,.txt,.dxf,.shp,.dbf,.zip"
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFilesSelected(e.dataTransfer.files);
                }}
                className={`w-full py-10 px-6 border-2 border-dashed rounded-[8px] flex flex-col items-center justify-center gap-2 text-center transition-colors ${
                  isDragging
                    ? 'border-sky-600 bg-sky-100/70 dark:bg-sky-950/50'
                    : 'border-sky-300 dark:border-sky-700 hover:border-sky-500 bg-slate-50/80 dark:bg-sky-950/20'
                }`}
              >
                <FileUp className="w-8 h-8 text-sky-600 dark:text-cyan-400" />
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isParsing
                    ? t.common.loading
                    : isId
                      ? 'Jatuhkan file di sini atau klik untuk menjelajah'
                      : 'Drop files here or click to browse'}
                </div>
                <div className="text-[11px] text-slate-500 max-w-md">
                  {isId
                    ? 'Format yang didukung: GeoJSON, GeoJSONL, Shapefile (.zip / .shp + .dbf), DXF, CSV'
                    : 'Supported formats: GeoJSON, GeoJSONL, Shapefile (.zip / .shp + .dbf), DXF, CSV'}
                </div>
              </button>

              {parseError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              {dataset && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
                  <div>
                    <div className="font-semibold">
                      {dataset.fileName} ({dataset.format.toUpperCase()})
                    </div>
                    <div className="text-[11px]">
                      {dataset.rows.length} {isId ? 'titik pelanggan terdeteksi' : 'customer rows loaded'}
                    </div>
                  </div>
                  <Check className="w-5 h-5" />
                </div>
              )}
            </div>
          )}

          {step === 2 && dataset && (
            <div className="space-y-4">
              {dataset.warnings.map((w, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 flex items-center gap-2 text-[11px]"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(
                  [
                    { key: 'idField', label: isId ? 'Kolom ID Sambungan' : 'Customer ID Field' },
                    { key: 'labelField', label: isId ? 'Kolom Nama / Label' : 'Label / Name Field' },
                    { key: 'demandField', label: isId ? 'Kolom Demand / Pemakaian' : 'Demand / Usage Field' },
                    { key: 'zoneField', label: isId ? 'Kolom Zona / DMA' : 'Zone / DMA Field' },
                    { key: 'customerNumberField', label: isId ? 'No. Sambungan (SR)' : 'Account Number' },
                    { key: 'tariffField', label: isId ? 'Golongan Tarif' : 'Tariff Class' },
                    ...(dataset.format === 'csv'
                      ? [
                          { key: 'latField', label: 'Latitude (Y)' },
                          { key: 'lngField', label: 'Longitude (X)' },
                        ]
                      : []),
                  ] as Array<{ key: keyof CustomerImportFieldMapping; label: string }>
                ).map((item) => (
                  <div key={item.key}>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {item.label}
                    </label>
                    <select
                      value={mapping[item.key] || ''}
                      onChange={(e) =>
                        setMapping((prev) => ({ ...prev, [item.key]: e.target.value }))
                      }
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      <option value="">{isId ? '-- Otomatis / Kosong --' : '-- Auto / None --'}</option>
                      {dataset.fields.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-[11px]">
                  <thead className="bg-slate-50/80 dark:bg-slate-950/60 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-2.5 py-1.5 text-left">ID</th>
                      <th className="px-2.5 py-1.5 text-left">Label</th>
                      <th className="px-2.5 py-1.5 text-right">Lat</th>
                      <th className="px-2.5 py-1.5 text-right">Lng</th>
                      <th className="px-2.5 py-1.5 text-left">{isId ? 'Zona' : 'Zone'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                    {previewBuilt.map((cp) => (
                      <tr key={cp.id}>
                        <td className="px-2.5 py-1.5">{cp.id}</td>
                        <td className="px-2.5 py-1.5 font-sans">{cp.label}</td>
                        <td className="px-2.5 py-1.5 text-right">{cp.lat.toFixed(5)}</td>
                        <td className="px-2.5 py-1.5 text-right">{cp.lng.toFixed(5)}</td>
                        <td className="px-2.5 py-1.5 font-sans">{cp.zone || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {step === 3 && dataset && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {isId ? 'Satuan Nilai Demand pada Berkas' : 'Input Demand Unit'}
                  </label>
                  <select
                    value={demandConfig.inputUnit}
                    onChange={(e) =>
                      setDemandConfig((prev) => ({
                        ...prev,
                        inputUnit: e.target.value as CustomerDemandInputUnit,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="l/d">
                      {isId ? 'l/d (Liter / Hari — standar Indopanet)' : 'l/d (Liters / Day — Indopanet standard)'}
                    </option>
                    <option value="m3/month">
                      {isId ? 'm³/bulan (Rekening Air PDAM)' : 'm³/month (Utility Billing)'}
                    </option>
                    <option value="l/s">
                      {isId ? 'l/s (Liter / Detik)' : 'l/s (Liters / Sec)'}
                    </option>
                    <option value="flowUnit">
                      {isId ? `Satuan Aktif (${conv.flowLabel})` : `Project Flow Unit (${conv.flowLabel})`}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {isId
                      ? `Nilai Default jika Kolom Kosong (${demandConfig.inputUnit})`
                      : `Fallback Demand (${demandConfig.inputUnit})`}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={demandConfig.fallbackDemand}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setDemandConfig((prev) => ({
                        ...prev,
                        fallbackDemand: Number.isFinite(val) ? Math.max(0, val) : 0,
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>

                {demandConfig.inputUnit === 'm3/month' && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {isId ? 'Jumlah Hari per Bulan' : 'Days per Month'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={demandConfig.daysPerMonth}
                      onChange={(e) =>
                        setDemandConfig((prev) => ({
                          ...prev,
                          daysPerMonth: Math.max(1, Number(e.target.value) || 30),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {isId ? 'Pola Kebutuhan (Pattern)' : 'Demand Pattern'}
                  </label>
                  <select
                    value={demandConfig.patternId || ''}
                    onChange={(e) =>
                      setDemandConfig((prev) => ({ ...prev, patternId: e.target.value || undefined }))
                    }
                    className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                    {Object.keys(network.patterns).map((pid) => (
                      <option key={pid} value={pid}>
                        {pid}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {isId ? 'Zona DMA Default (Opsional)' : 'Default Zone (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={demandConfig.defaultZone || ''}
                    onChange={(e) =>
                      setDemandConfig((prev) => ({ ...prev, defaultZone: e.target.value }))
                    }
                    placeholder={isId ? 'cth. DMA Pusat' : 'e.g. Central DMA'}
                    className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>

              {/* Conversion Sample Preview */}
              <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-900/60 space-y-2">
                <div className="text-[11px] font-semibold text-sky-900 dark:text-cyan-200">
                  {isId ? 'Pratinjau Konversi Demand (5 Sampel Pertama)' : 'Converted Demand Preview'}
                </div>
                <div className="space-y-1 font-mono text-[11px]">
                  {previewBuilt.map((cp) => (
                    <div key={cp.id} className="flex flex-wrap items-center justify-between gap-1">
                      <span>
                        {cp.id} · {cp.label}
                      </span>
                      <span className="text-sky-700 dark:text-cyan-300">
                        {cp.baseDemand.toFixed(4)} {conv.flowLabel} (
                        {convertFlowUnitsToLpd(cp.baseDemand, network.options.flowUnits).toFixed(1)} l/d)
                      </span>
                    </div>
                  ))}
                  {previewBuilt.length === 0 && (
                    <div className="text-slate-500">
                      {isId ? 'Nilai Default:' : 'Fallback:'}{' '}
                      {convertDemandToFlowUnits(
                        demandConfig.fallbackDemand,
                        demandConfig.inputUnit,
                        network.options.flowUnits,
                        demandConfig.daysPerMonth
                      ).toFixed(4)}{' '}
                      {conv.flowLabel}
                    </div>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-[11px] font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={autoAllocateAfter}
                  onChange={(e) => setAutoAllocateAfter(e.target.checked)}
                  className="accent-sky-600"
                />
                <span>
                  {isId
                    ? 'Langsung buka dialog Alokasi Titik Pelanggan setelah impor selesai'
                    : 'Open Customer Allocation dialog immediately after import'}
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={step === 1 ? resetAndClose : () => setStep((s) => (s === 3 ? 2 : 1))}
            className="flex items-center gap-1 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {step > 1 && <ChevronLeft className="w-3.5 h-3.5" />}
            <span>{step === 1 ? t.common.cancel : t.common.back}</span>
          </button>

          {step < 3 ? (
            <button
              type="button"
              disabled={!dataset}
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="flex items-center gap-1 px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded disabled:opacity-40"
            >
              <span>{t.common.next}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!dataset}
              onClick={() => {
                if (!dataset) return;
                try {
                  setParseError(null);
                  const built = buildCustomerPointsFromDataset(
                    dataset,
                    mapping,
                    demandConfig,
                    network.options.flowUnits,
                    network.customerPoints ?? {}
                  );
                  onImportComplete(built, autoAllocateAfter);
                  resetAndClose();
                } catch (err) {
                  setParseError(err instanceof Error ? err.message : String(err));
                }
              }}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {isId
                  ? `Impor ${dataset?.rows.length ?? 0} Titik Pelanggan`
                  : `Import ${dataset?.rows.length ?? 0} Customer Points`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
