import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Layers,
  Upload,
  X,
} from 'lucide-react';
import { ZonePaletteId, ZonePolygon } from '../engine/types';
import { INDONESIAN_UTM_ZONES, getUtmZoneInfo } from '../engine/utmProjection';
import {
  AUTO_ZONE_LABEL_FIELD,
  buildZonesFromParsedFeatures,
  formatZonePropValue,
  ParsedZoneDataset,
  parseZoneSourceFiles,
} from '../engine/zoneImporters';

export interface ZoneImportSummary {
  zoneCount: number;
  taggedNodes: number;
  taggedLinks: number;
  taggedCustomers: number;
}

export interface ZoneImportWizardModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  defaultUtmZone?: string;
  activePaletteId?: ZonePaletteId;
  onClose: () => void;
  onImportComplete: (zones: ZonePolygon[]) => ZoneImportSummary;
}

interface RawUploadedZoneFile {
  id: string;
  name: string;
  buffer: ArrayBuffer;
  text?: string;
}

export const ZoneImportWizardModal: React.FC<ZoneImportWizardModalProps> = ({
  isOpen,
  lang,
  defaultUtmZone = '48S',
  activePaletteId = 'spectrum-10',
  onClose,
  onImportComplete,
}) => {
  const isId = lang === 'id';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const customDropdownRef = useRef<HTMLDivElement | null>(null);

  const resolvedDefaultUtm =
    defaultUtmZone && defaultUtmZone !== 'auto' && getUtmZoneInfo(defaultUtmZone)
      ? defaultUtmZone
      : '48S';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [uploadedFiles, setUploadedFiles] = useState<RawUploadedZoneFile[]>([]);
  const [dataset, setDataset] = useState<ParsedZoneDataset | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [selectedDefaultUtm, setSelectedDefaultUtm] = useState<string>(resolvedDefaultUtm);
  const [utmZoneOverrides, setUtmZoneOverrides] = useState<Record<string, string>>({});

  const [labelField, setLabelField] = useState<string>(AUTO_ZONE_LABEL_FIELD);
  const [customAttrFields, setCustomAttrFields] = useState<string[]>([]);
  const [customAttrDropdownOpen, setCustomAttrDropdownOpen] = useState(false);
  const [importSummary, setImportSummary] = useState<ZoneImportSummary | null>(null);

  useEffect(() => {
    if (!isOpen && uploadedFiles.length === 0) {
      setSelectedDefaultUtm(resolvedDefaultUtm);
    }
  }, [isOpen, resolvedDefaultUtm, uploadedFiles.length]);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (
        customDropdownRef.current &&
        !customDropdownRef.current.contains(e.target as Node)
      ) {
        setCustomAttrDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  const resetAndClose = () => {
    setStep(1);
    setUploadedFiles([]);
    setDataset(null);
    setParseError(null);
    setIsDragging(false);
    setSelectedDefaultUtm(resolvedDefaultUtm);
    setUtmZoneOverrides({});
    setLabelField(AUTO_ZONE_LABEL_FIELD);
    setCustomAttrFields([]);
    setCustomAttrDropdownOpen(false);
    setImportSummary(null);
    onClose();
  };

  const reparseUploaded = async (
    nextFiles: RawUploadedZoneFile[],
    overridesArg: Record<string, string> = utmZoneOverrides,
    defaultUtmArg: string = selectedDefaultUtm
  ) => {
    if (nextFiles.length === 0) {
      setDataset(null);
      setParseError(null);
      return;
    }
    setIsParsing(true);
    setParseError(null);
    try {
      const parsed = await parseZoneSourceFiles(nextFiles, defaultUtmArg, overridesArg);
      setDataset(parsed);
      setLabelField((prev) =>
        prev !== AUTO_ZONE_LABEL_FIELD && parsed.fields.includes(prev)
          ? prev
          : parsed.suggestedLabelField
      );
      setCustomAttrFields((prev) => prev.filter((f) => parsed.fields.includes(f)));
    } catch (err) {
      setDataset(null);
      setParseError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsParsing(false);
    }
  };

  const handleFilesAdded = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setParseError(null);
    try {
      const incoming = await Promise.all(
        Array.from(fileList).map(async (f) => {
          const buffer = await f.arrayBuffer();
          return {
            id: `${f.name}_${f.size}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: f.name,
            buffer,
          };
        })
      );

      const merged = [...uploadedFiles];
      for (const item of incoming) {
        const existingIdx = merged.findIndex(
          (m) => m.name.toLowerCase() === item.name.toLowerCase()
        );
        if (existingIdx >= 0) merged[existingIdx] = item;
        else merged.push(item);
      }
      setUploadedFiles(merged);
      await reparseUploaded(merged, utmZoneOverrides, selectedDefaultUtm);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleRemoveFile = async (fileName: string) => {
    const next = uploadedFiles.filter(
      (f) => f.name.toLowerCase() !== fileName.toLowerCase()
    );
    const nextOverrides = { ...utmZoneOverrides };
    delete nextOverrides[fileName.toLowerCase()];
    setUploadedFiles(next);
    setUtmZoneOverrides(nextOverrides);
    await reparseUploaded(next, nextOverrides, selectedDefaultUtm);
  };

  const handleChangeFileUtm = async (summaryFileName: string, nextUtmZoneId: string) => {
    const nextOverrides = {
      ...utmZoneOverrides,
      [summaryFileName.toLowerCase()]: nextUtmZoneId,
    };
    setUtmZoneOverrides(nextOverrides);
    await reparseUploaded(uploadedFiles, nextOverrides, selectedDefaultUtm);
  };

  const handleChangeDefaultUtm = async (nextUtmZoneId: string) => {
    setSelectedDefaultUtm(nextUtmZoneId);
    if (uploadedFiles.length > 0) {
      await reparseUploaded(uploadedFiles, utmZoneOverrides, nextUtmZoneId);
    }
  };

  const previewZones = useMemo(() => {
    if (!dataset) return [];
    return buildZonesFromParsedFeatures(dataset.features.slice(0, 7), {
      labelField,
      customAttributeFields: customAttrFields,
      paletteId: activePaletteId,
    });
  }, [dataset, labelField, customAttrFields, activePaletteId]);

  const handleConfirmImport = () => {
    if (!dataset) return;
    setParseError(null);
    try {
      const zones = buildZonesFromParsedFeatures(dataset.features, {
        labelField,
        customAttributeFields: customAttrFields,
        paletteId: activePaletteId,
      });
      const summary = onImportComplete(zones);
      setImportSummary(summary);
      setStep(3);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : String(err));
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Impor zona' : 'Import zones'}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[920] bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {isId ? 'Impor zona' : 'Import zones'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Step Indicator */}
        <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5 sm:gap-2 bg-slate-50/40 dark:bg-slate-950/30 overflow-x-auto shrink-0">
          {[
            { num: 1 as const, label: isId ? 'Input data' : 'Input data' },
            { num: 2 as const, label: isId ? 'Pemetaan data' : 'Data mapping' },
            { num: 3 as const, label: isId ? 'Selesai' : 'Done' },
          ].map((s, idx) => {
            const active = step === s.num;
            const completed = step > s.num;
            const canClick =
              (s.num === 1 && step !== 3) ||
              (s.num === 2 && Boolean(dataset) && step !== 3);
            return (
              <React.Fragment key={s.num}>
                <button
                  type="button"
                  disabled={!canClick}
                  onClick={() => canClick && setStep(s.num)}
                  className="flex items-center gap-1.5 sm:gap-2 text-left disabled:cursor-default shrink-0"
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 transition-colors ${
                      active || completed
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-300 dark:bg-slate-700 text-white dark:text-slate-300'
                    }`}
                  >
                    {completed ? <Check className="w-3.5 h-3.5" /> : s.num}
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-medium whitespace-nowrap ${
                      active
                        ? 'text-slate-900 dark:text-slate-100 font-semibold'
                        : completed
                          ? 'text-sky-700 dark:text-cyan-300'
                          : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
                {idx < 2 && (
                  <div className="flex-1 min-w-[12px] h-px bg-slate-200 dark:bg-slate-700 mx-1 sm:mx-2" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".geojson,.json,.zip,.shp,.dbf,.prj,.cpg,.dxf"
            className="hidden"
            onChange={(e) => {
              handleFilesAdded(e.target.files);
              e.target.value = '';
            }}
          />

          {step === 1 && (
            <div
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
                handleFilesAdded(e.dataTransfer.files);
              }}
              className="space-y-4"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {isId ? 'Tambahkan dari file' : 'Add from files'}
              </h3>

              {uploadedFiles.length === 0 ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`w-full py-8 sm:py-12 px-4 sm:px-6 border-2 border-dashed rounded-[8px] flex flex-col items-center justify-center gap-2 text-center transition-colors ${
                      isDragging
                        ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/40'
                        : 'border-slate-300 dark:border-slate-700 hover:border-sky-500 bg-slate-50/50 dark:bg-slate-900/50'
                    }`}
                  >
                    <FileUp className="w-8 h-8 text-slate-400 dark:text-slate-500" />
                    <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {isParsing
                        ? isId
                          ? 'Membaca berkas zona...'
                          : 'Reading zone files...'
                        : isId
                          ? 'Jatuhkan file di sini atau klik untuk menjelajah'
                          : 'Drop files here or click to browse'}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500">
                      {isId
                        ? 'Format yang didukung: GeoJSON, Shapefile, DXF'
                        : 'Supported formats: GeoJSON, Shapefile, DXF'}
                    </div>
                  </button>

                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-1">
                    <label
                      htmlFor="zone-default-utm-select"
                      className="block text-[11px] font-semibold text-sky-800 dark:text-cyan-300"
                    >
                      {isId
                        ? 'Zona UTM Bawaan (jika berkas berkoordinat meter/UTM)'
                        : 'Default UTM Zone (if files use projected meter coords)'}
                    </label>
                    <select
                      id="zone-default-utm-select"
                      aria-label={isId ? 'Zona UTM Bawaan Impor Zona' : 'Default Zone Import UTM Zone'}
                      value={selectedDefaultUtm}
                      onChange={(e) => handleChangeDefaultUtm(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                    >
                      {INDONESIAN_UTM_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {isId ? z.labelId : z.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2 px-4 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    <span>
                      {isId
                        ? 'Tambahkan lebih banyak file (GeoJSON, Shapefile, DXF)'
                        : 'Add more files (GeoJSON, Shapefile, DXF)'}
                    </span>
                  </button>

                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900/70">
                    {uploadedFiles.map((f) => {
                      const ext = f.name.split('.').pop()?.toUpperCase() || 'FILE';
                      const matchedSummary = dataset?.fileSummaries.find(
                        (s) => s.fileName.toLowerCase() === f.name.toLowerCase()
                      );
                      const badge = matchedSummary?.formatLabel || (ext === 'JSON' ? 'GEOJSON' : ext);
                      return (
                        <div key={f.id} className="px-3.5 py-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                                {f.name}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                <span className="inline-block px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                  {badge}
                                </span>
                                {matchedSummary && (
                                  <span className="text-[11px] text-slate-500">
                                    {matchedSummary.featureCount}{' '}
                                    {isId ? 'poligon' : 'polygons'}
                                    {matchedSummary.isProjected
                                      ? ` · UTM ${matchedSummary.utmZoneId} → WGS84`
                                      : ''}
                                  </span>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveFile(f.name)}
                              aria-label={isId ? `Hapus ${f.name}` : `Remove ${f.name}`}
                              className="p-1 text-slate-400 hover:text-red-600 rounded"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {matchedSummary?.isProjected && (
                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                              <label
                                htmlFor={`zone-utm-select-${f.id}`}
                                className="block text-[10px] font-semibold text-sky-700 dark:text-cyan-400"
                              >
                                {isId
                                  ? 'Koordinat meter (UTM) terdeteksi · Pilih Zona UTM:'
                                  : 'Projected meters (UTM) detected · Select UTM Zone:'}
                              </label>
                              <select
                                id={`zone-utm-select-${f.id}`}
                                aria-label={
                                  isId
                                    ? `Pilih Zona UTM untuk ${f.name}`
                                    : `Select UTM Zone for ${f.name}`
                                }
                                value={matchedSummary.utmZoneId}
                                onChange={(e) =>
                                  handleChangeFileUtm(matchedSummary.fileName, e.target.value)
                                }
                                className="w-full px-2 py-1.5 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                              >
                                {INDONESIAN_UTM_ZONES.map((z) => (
                                  <option key={z.id} value={z.id}>
                                    {isId ? z.labelId : z.labelEn}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {dataset?.fileSummaries
                      .filter(
                        (s) =>
                          s.isProjected &&
                          !uploadedFiles.some(
                            (f) => f.name.toLowerCase() === s.fileName.toLowerCase()
                          )
                      )
                      .map((s) => (
                        <div key={s.id} className="px-3.5 py-2.5 space-y-1.5 bg-sky-50/30 dark:bg-slate-900/50">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                              {s.fileName}
                            </span>
                            <span className="text-slate-500 shrink-0">
                              {s.featureCount} {isId ? 'poligon' : 'polygons'} · UTM {s.utmZoneId} → WGS84
                            </span>
                          </div>
                          <select
                            aria-label={
                              isId
                                ? `Pilih Zona UTM untuk ${s.fileName}`
                                : `Select UTM Zone for ${s.fileName}`
                            }
                            value={s.utmZoneId}
                            onChange={(e) => handleChangeFileUtm(s.fileName, e.target.value)}
                            className="w-full px-2 py-1.5 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                          >
                            {INDONESIAN_UTM_ZONES.map((z) => (
                              <option key={z.id} value={z.id}>
                                {isId ? z.labelId : z.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {parseError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}
            </div>
          )}

          {step === 2 && dataset && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Label Field */}
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    {isId ? 'Kolom Label' : 'Label Field'}
                  </label>
                  <select
                    aria-label={isId ? 'Kolom Label Zona' : 'Zone Label Field'}
                    value={labelField}
                    onChange={(e) => setLabelField(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs text-slate-800 dark:text-slate-100"
                  >
                    {dataset.fields.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                    <option value={AUTO_ZONE_LABEL_FIELD}>
                      {isId ? 'Tidak ada (buat label otomatis)' : 'None (auto-generate labels)'}
                    </option>
                  </select>
                </div>

                {/* Custom Attributes (100% Free & Unlocked) */}
                <div ref={customDropdownRef} className="relative">
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    {isId ? 'Atribut kustom' : 'Custom attributes'}
                  </label>
                  <button
                    type="button"
                    aria-label={isId ? 'Atribut kustom' : 'Custom attributes'}
                    onClick={() => setCustomAttrDropdownOpen((v) => !v)}
                    className="w-full px-2.5 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-xs flex items-center justify-between gap-2 text-left"
                  >
                    <span
                      className={
                        customAttrFields.length === 0
                          ? 'italic text-slate-400'
                          : 'text-slate-800 dark:text-slate-100 truncate'
                      }
                    >
                      {customAttrFields.length === 0
                        ? isId
                          ? 'Tidak ada atribut kustom'
                          : 'No custom attributes'
                        : customAttrFields.join(', ')}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>

                  {customAttrDropdownOpen && (
                    <div className="ipn-popover-enter absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md shadow-xl py-1 max-h-48 overflow-y-auto z-20">
                      {dataset.fields.length === 0 ? (
                        <div className="px-3 py-2 text-slate-400 italic">
                          {isId ? 'Tidak ada atribut tersedia' : 'No attributes available'}
                        </div>
                      ) : (
                        dataset.fields.map((field) => {
                          const checked = customAttrFields.includes(field);
                          return (
                            <label
                              key={field}
                              className="px-3 py-1.5 flex items-center gap-2 hover:bg-slate-100/80 dark:hover:bg-slate-800 cursor-pointer text-slate-700 dark:text-slate-200"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setCustomAttrFields((prev) =>
                                    prev.includes(field)
                                      ? prev.filter((x) => x !== field)
                                      : [...prev, field]
                                  )
                                }
                                className="accent-sky-600 rounded"
                              />
                              <span className="truncate">{field}</span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Preview Table */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-900">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 font-semibold">{isId ? 'Label Zona' : 'Label'}</th>
                        {customAttrFields.map((col) => (
                          <th key={col} className="px-3 py-2 font-semibold whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {previewZones.map((pz, idx) => {
                        const rawFeat = dataset.features[idx];
                        return (
                          <tr
                            key={pz.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200"
                          >
                            <td className="px-3 py-2 font-medium">{pz.name}</td>
                            {customAttrFields.map((col) => (
                              <td key={col} className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                {formatZonePropValue(rawFeat?.properties[col]) || '—'}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                      {dataset.features.length > 7 && (
                        <tr>
                          <td
                            colSpan={1 + customAttrFields.length}
                            className="px-3 py-2 text-slate-400 italic"
                          >
                            {isId
                              ? `... dan ${dataset.features.length - 7} lainnya`
                              : `... and ${dataset.features.length - 7} more`}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {step === 3 && importSummary && (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500" />
              <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isId
                  ? `Diimpor ${importSummary.zoneCount} zona`
                  : `Imported ${importSummary.zoneCount} zones`}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 max-w-md">
                {isId
                  ? `${importSummary.taggedNodes} node, ${importSummary.taggedLinks} tautan/pipa, dan ${importSummary.taggedCustomers} titik pelanggan ditandai otomatis ke dalam poligon zona.`
                  : `${importSummary.taggedNodes} nodes, ${importSummary.taggedLinks} links, and ${importSummary.taggedCustomers} customer points automatically tagged inside zone polygons.`}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{isId ? 'Kembali' : 'Back'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === 1 && (
              <button
                type="button"
                disabled={!dataset || dataset.features.length === 0 || isParsing}
                onClick={() => setStep(2)}
                className="px-4 py-1.5 rounded-md bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-semibold flex items-center gap-1"
              >
                <span>{isId ? 'Berikutnya' : 'Next'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                disabled={!dataset || dataset.features.length === 0}
                onClick={handleConfirmImport}
                className="px-4 py-1.5 rounded-md bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-semibold flex items-center gap-1"
              >
                <span>{isId ? 'Berikutnya' : 'Next'}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
            {step === 3 && (
              <button
                type="button"
                onClick={resetAndClose}
                className="px-5 py-1.5 rounded-md bg-sky-600 hover:bg-sky-700 text-white font-semibold"
              >
                {isId ? 'Selesai' : 'Done'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
