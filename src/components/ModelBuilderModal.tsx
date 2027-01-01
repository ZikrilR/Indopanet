import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  FileUp,
  Filter,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ElevationSourceId,
  FlowUnits,
  HeadlossFormula,
  UserDemLayerConfig,
} from '../engine/types';
import {
  buildAttributePreviewRows,
  buildNetworkFromGisBuilder,
  BuildNetworkOutput,
  createInitialMappingForTarget,
  CustomAttrMapping,
  filterGisFeatures,
  getAttributeSchemaForTarget,
  GisAssignTarget,
  GisFilterOperator,
  GisFilterRule,
  GisGeometryKind,
  GisLayerItem,
  GisRawFeature,
  GisSourceFile,
  LayerAttributeMapping,
  ModelBuilderProjectSettings,
  parseGisSourceFiles,
  reprojectGisSource,
} from '../engine/gisModelBuilder';
import {
  GisCrsSpec,
  INDONESIAN_TM3_ZONES,
  INDONESIAN_UTM_ZONES,
  makeCrsSpec,
} from '../engine/utmProjection';
import { IndopanetLogo } from './IndopanetLogo';

export interface ModelBuilderModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  darkMode: boolean;
  defaultUtmZone?: string;
  demOpts?: {
    elevationSource: ElevationSourceId;
    datumOffsetM: number;
    userDem?: UserDemLayerConfig | null;
  };
  onClose: () => void;
  onBuildComplete: (output: BuildNetworkOutput) => void;
}

type BuilderStep = 1 | 2 | 3 | 4;

const TARGET_OPTIONS: Array<{
  value: GisAssignTarget;
  labelId: string;
  labelEn: string;
  color: string;
}> = [
  { value: 'pipe', labelId: 'Pipa', labelEn: 'Pipe', color: '#2563eb' },
  { value: 'pump', labelId: 'Pompa', labelEn: 'Pump', color: '#db2777' },
  { value: 'valve', labelId: 'Katup', labelEn: 'Valve', color: '#7c3aed' },
  { value: 'junction', labelId: 'Sambungan', labelEn: 'Junction', color: '#0284c7' },
  { value: 'reservoir', labelId: 'Reservoir', labelEn: 'Reservoir', color: '#dc2626' },
  { value: 'tank', labelId: 'Tangki', labelEn: 'Tank', color: '#059669' },
  { value: 'customer-point', labelId: 'Titik Pelanggan', labelEn: 'Customer Points', color: '#d97706' },
  { value: 'zone', labelId: 'Zona / DMA', labelEn: 'Zone / DMA', color: '#0ea5e9' },
  { value: 'ignore', labelId: 'Jangan impor', labelEn: 'Do not import', color: '#94a3b8' },
];

const FLOW_UNIT_OPTIONS: Record<'US' | 'SI', Array<{ value: FlowUnits; label: string }>> = {
  SI: [
    { value: 'LPS', label: 'LPS (Liter/detik)' },
    { value: 'LPM', label: 'LPM (Liter/menit)' },
    { value: 'MLD', label: 'MLD (Juta liter/hari)' },
    { value: 'CMH', label: 'CMH (m³/jam)' },
  ],
  US: [
    { value: 'GPM', label: 'GPM (Galon/menit)' },
    { value: 'CFS', label: 'CFS (Kaki³/detik)' },
    { value: 'MGD', label: 'MGD (Juta galon/hari)' },
  ],
};

const FILTER_OPERATORS: Array<{ value: GisFilterOperator; labelId: string; labelEn: string }> = [
  { value: 'equals', labelId: 'Sama dengan (=)', labelEn: 'Equals (=)' },
  { value: 'not_equals', labelId: 'Tidak sama (≠)', labelEn: 'Not equals (≠)' },
  { value: 'contains', labelId: 'Mengandung teks', labelEn: 'Contains' },
  { value: 'gt', labelId: 'Lebih besar (>)', labelEn: 'Greater than (>)' },
  { value: 'gte', labelId: 'Minimal (≥)', labelEn: 'At least (≥)' },
  { value: 'lt', labelId: 'Kurang dari (<)', labelEn: 'Less than (<)' },
  { value: 'lte', labelId: 'Maksimal (≤)', labelEn: 'At most (≤)' },
  { value: 'not_empty', labelId: 'Tidak kosong', labelEn: 'Not empty' },
  { value: 'is_empty', labelId: 'Kosong / Null', labelEn: 'Is empty' },
];

function kindLabel(kind: GisGeometryKind, lang: 'id' | 'en'): string {
  if (kind === 'line') return lang === 'id' ? 'Garis' : 'Line';
  if (kind === 'polygon') return lang === 'id' ? 'Poligon' : 'Polygon';
  return lang === 'id' ? 'Titik' : 'Point';
}

function targetMeta(target: GisAssignTarget) {
  return TARGET_OPTIONS.find((t) => t.value === target) ?? TARGET_OPTIONS[TARGET_OPTIONS.length - 1];
}

interface GisPreviewMapProps {
  darkMode: boolean;
  features: GisRawFeature[];
  strokeColor: string;
  badgeText: string;
  badgeColor: string;
  emptyText: string;
}

const GisPreviewMap: React.FC<GisPreviewMapProps> = ({
  darkMode,
  features,
  strokeColor,
  badgeText,
  badgeColor,
  emptyText,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const vectorGroupRef = useRef<L.FeatureGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      center: [-2.5, 118.0],
      zoom: 5,
      minZoom: 3,
      maxZoom: 24,
      zoomSnap: 0.25,
      zoomControl: false,
      attributionControl: true,
    });
    L.control.zoom({ position: 'topright' }).addTo(map);
    const tileUrl = darkMode
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'
      : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
    L.tileLayer(tileUrl, {
      maxNativeZoom: 16,
      maxZoom: 24,
      attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
    }).addTo(map);
    const group = L.featureGroup().addTo(map);

    mapRef.current = map;
    vectorGroupRef.current = group;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 80);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      vectorGroupRef.current = null;
    };
  }, [darkMode]);

  useEffect(() => {
    const map = mapRef.current;
    const group = vectorGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const maxPreview = features.slice(0, 1500);

    for (const feat of maxPreview) {
      if (feat.kind === 'point') {
        const pt = feat.latLngRings[0]?.[0];
        if (!pt || !Number.isFinite(pt.lat) || !Number.isFinite(pt.lng)) continue;
        L.circleMarker([pt.lat, pt.lng], {
          radius: 5,
          color: '#ffffff',
          weight: 1.5,
          fillColor: strokeColor,
          fillOpacity: 0.9,
        }).addTo(group);
      } else if (feat.kind === 'line') {
        const ring = feat.latLngRings[0];
        if (!ring || ring.length < 2) continue;
        L.polyline(
          ring.map((p) => [p.lat, p.lng] as [number, number]),
          {
            color: strokeColor,
            weight: 2.5,
            opacity: 0.92,
          }
        ).addTo(group);
      } else if (feat.kind === 'polygon') {
        const rings = feat.latLngRings.filter((r) => r.length >= 3);
        if (rings.length === 0) continue;
        L.polygon(
          rings.map((r) => r.map((p) => [p.lat, p.lng] as [number, number])),
          {
            color: strokeColor,
            weight: 2,
            fillColor: strokeColor,
            fillOpacity: 0.16,
          }
        ).addTo(group);
      }
    }

    if (group.getLayers().length > 0) {
      const bounds = group.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 17 });
      }
    }
  }, [features, strokeColor]);

  return (
    <div
      data-testid="model-builder-preview-map"
      className="relative w-full h-full bg-slate-100 dark:bg-slate-900 overflow-hidden"
    >
      <div ref={containerRef} className="w-full h-full" />

      <div className="pointer-events-none absolute top-3 left-3 z-[450] bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-md shadow-sm px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2">
        <span
          className="inline-block w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: badgeColor }}
        />
        <span>{badgeText}</span>
      </div>

      {features.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-[440] flex items-center justify-center p-6">
          <div className="bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-md px-5 py-3 text-xs text-slate-600 dark:text-slate-300 text-center max-w-sm">
            {emptyText}
          </div>
        </div>
      )}
    </div>
  );
};

export const ModelBuilderModal: React.FC<ModelBuilderModalProps> = ({
  isOpen,
  lang,
  darkMode,
  defaultUtmZone = '48S',
  demOpts,
  onClose,
  onBuildComplete,
}) => {
  const [step, setStep] = useState<BuilderStep>(1);
  const [settings, setSettings] = useState<ModelBuilderProjectSettings>({
    name: lang === 'id' ? 'Pembangunan tanpa judul' : 'Untitled build',
    unitSystem: 'SI',
    flowUnits: 'LPS',
    headlossFormula: 'H-W',
  });
  const [sources, setSources] = useState<GisSourceFile[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [layerMappings, setLayerMappings] = useState<Record<string, LayerAttributeMapping>>({});
  const [customMappingsByTarget, setCustomMappingsByTarget] = useState<
    Partial<Record<GisAssignTarget, CustomAttrMapping[]>>
  >({});
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [newCustomField, setNewCustomField] = useState<string>('');
  const [newCustomName, setNewCustomName] = useState<string>('');
  const [newCustomType, setNewCustomType] = useState<'text' | 'number'>('text');

  // Tahap 2: Topology cleaning controls
  const [snapToleranceM, setSnapToleranceM] = useState<number>(1.5);
  const [splitIntersections, setSplitIntersections] = useState<boolean>(true);
  const [snapToSegments, setSnapToSegments] = useState<boolean>(true);
  const [deduplicateSegments, setDeduplicateSegments] = useState<boolean>(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setParseError(null);
  }, [isOpen]);

  const allLayers = useMemo(() => sources.flatMap((s) => s.layers), [sources]);

  useEffect(() => {
    if (allLayers.length === 0) {
      setSelectedLayerId(null);
      return;
    }
    if (!selectedLayerId || !allLayers.some((l) => l.id === selectedLayerId)) {
      setSelectedLayerId(allLayers[0].id);
    }
  }, [allLayers, selectedLayerId]);

  const activeLayer: GisLayerItem | null = useMemo(
    () => allLayers.find((l) => l.id === selectedLayerId) ?? allLayers[0] ?? null,
    [allLayers, selectedLayerId]
  );

  useEffect(() => {
    setLayerMappings((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const layer of allLayers) {
        if (layer.assignTo === 'ignore') continue;
        const existing = next[layer.id];
        const schema = getAttributeSchemaForTarget(layer.assignTo, settings.unitSystem);
        const missingKey = existing
          ? schema.some((s) => existing[s.key] === undefined)
          : true;
        if (!existing || missingKey) {
          next[layer.id] = createInitialMappingForTarget(
            layer.assignTo,
            settings.unitSystem,
            layer.fields
          );
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [allLayers, settings.unitSystem]);

  useEffect(() => {
    if (!activeLayer) {
      setNewCustomField('');
      setNewCustomName('');
      return;
    }
    const firstField = activeLayer.fields[0] ?? '';
    setNewCustomField(firstField);
    setNewCustomName(firstField);
  }, [activeLayer?.id]);

  const handleIngestFiles = async (fileList: FileList | File[]) => {
    const arr = Array.from(fileList);
    if (arr.length === 0) return;
    setParseError(null);
    try {
      const prepared = await Promise.all(
        arr.map(async (file) => ({
          name: file.name,
          buffer: await file.arrayBuffer(),
        }))
      );
      const parsedSources = await parseGisSourceFiles(prepared, defaultUtmZone);
      setSources((prev) => [...prev, ...parsedSources]);

      setSettings((prev) => {
        const isDefaultTitle =
          prev.name === 'Pembangunan tanpa judul' || prev.name === 'Untitled build';
        if (isDefaultTitle && parsedSources[0]?.name) {
          return { ...prev, name: parsedSources[0].name };
        }
        return prev;
      });
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : lang === 'id'
            ? 'Gagal membaca berkas GIS.'
            : 'Failed to parse GIS file.'
      );
    }
  };

  const handleRemoveSource = (sourceId: string) => {
    setSources((prev) => prev.filter((s) => s.id !== sourceId));
  };

  const handleChangeSourceCrs = (sourceId: string, encodedCrs: string) => {
    let nextSpec: GisCrsSpec;
    if (encodedCrs === 'wgs84' || encodedCrs === '4326') {
      nextSpec = makeCrsSpec('wgs84', '4326');
    } else if (encodedCrs === '3857' || encodedCrs === 'web_mercator') {
      nextSpec = makeCrsSpec('web_mercator', '3857');
    } else if (encodedCrs.startsWith('tm3:')) {
      nextSpec = makeCrsSpec('tm3', encodedCrs.slice(4));
    } else {
      nextSpec = makeCrsSpec('utm', encodedCrs.replace(/^utm:/, ''));
    }
    setSources((prev) =>
      prev.map((src) => (src.id === sourceId ? reprojectGisSource(src, nextSpec) : src))
    );
  };

  const handleAssignTargetChange = (layer: GisLayerItem, nextTarget: GisAssignTarget) => {
    setSources((prev) =>
      prev.map((src) =>
        src.id !== layer.sourceId
          ? src
          : {
              ...src,
              layers: src.layers.map((l) =>
                l.id === layer.id ? { ...l, assignTo: nextTarget } : l
              ),
            }
      )
    );
    if (nextTarget !== 'ignore') {
      setLayerMappings((prev) => ({
        ...prev,
        [layer.id]: createInitialMappingForTarget(nextTarget, settings.unitSystem, layer.fields),
      }));
    }
  };

  const handleAddFilterRule = (layer: GisLayerItem) => {
    const defaultField = layer.fields[0] ?? '';
    const newRule: GisFilterRule = {
      id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      field: defaultField,
      operator: 'equals',
      value: '',
    };
    setSources((prev) =>
      prev.map((src) =>
        src.id !== layer.sourceId
          ? src
          : {
              ...src,
              layers: src.layers.map((l) =>
                l.id === layer.id ? { ...l, filters: [...l.filters, newRule] } : l
              ),
            }
      )
    );
  };

  const handleUpdateFilterRule = (
    layer: GisLayerItem,
    ruleId: string,
    patch: Partial<GisFilterRule>
  ) => {
    setSources((prev) =>
      prev.map((src) =>
        src.id !== layer.sourceId
          ? src
          : {
              ...src,
              layers: src.layers.map((l) =>
                l.id === layer.id
                  ? {
                      ...l,
                      filters: l.filters.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)),
                    }
                  : l
              ),
            }
      )
    );
  };

  const handleDeleteFilterRule = (layer: GisLayerItem, ruleId: string) => {
    setSources((prev) =>
      prev.map((src) =>
        src.id !== layer.sourceId
          ? src
          : {
              ...src,
              layers: src.layers.map((l) =>
                l.id === layer.id
                  ? { ...l, filters: l.filters.filter((r) => r.id !== ruleId) }
                  : l
              ),
            }
      )
    );
  };

  const handleChangeMapping = (
    layerId: string,
    fieldKey: string,
    modeSelectValue: string,
    defaultVal?: string | number
  ) => {
    setLayerMappings((prev) => {
      const cur = prev[layerId] ?? {};
      const existingEntry = cur[fieldKey];
      if (modeSelectValue.startsWith('field:')) {
        const fieldName = modeSelectValue.slice(6);
        return {
          ...prev,
          [layerId]: {
            ...cur,
            [fieldKey]: {
              mode: 'field',
              fieldName,
              defaultValue: existingEntry?.defaultValue,
            },
          },
        };
      }
      const mode = modeSelectValue as LayerAttributeMapping[string]['mode'];
      return {
        ...prev,
        [layerId]: {
          ...cur,
          [fieldKey]: {
            mode,
            defaultValue: defaultVal ?? existingEntry?.defaultValue,
          },
        },
      };
    });
  };

  const handleChangeMappingDefault = (
    layerId: string,
    fieldKey: string,
    nextVal: string | number
  ) => {
    setLayerMappings((prev) => {
      const cur = prev[layerId] ?? {};
      const entry = cur[fieldKey] ?? { mode: 'default' };
      return {
        ...prev,
        [layerId]: {
          ...cur,
          [fieldKey]: { ...entry, defaultValue: nextVal },
        },
      };
    });
  };

  const handleAddCustomAttrMapping = (target: GisAssignTarget) => {
    if (!newCustomField || !newCustomName.trim()) return;
    const item: CustomAttrMapping = {
      id: `cm_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      attrName: newCustomName.trim(),
      fieldName: newCustomField,
      type: newCustomType,
    };
    setCustomMappingsByTarget((prev) => ({
      ...prev,
      [target]: [...(prev[target] ?? []), item],
    }));
    setNewCustomName('');
  };

  const handleRemoveCustomAttrMapping = (target: GisAssignTarget, id: string) => {
    setCustomMappingsByTarget((prev) => ({
      ...prev,
      [target]: (prev[target] ?? []).filter((c) => c.id !== id),
    }));
  };

  const allSourceFeatures = useMemo(
    () => allLayers.flatMap((l) => l.features),
    [allLayers]
  );

  const activeLayerFilteredFeatures = useMemo(
    () => (activeLayer ? filterGisFeatures(activeLayer.features, activeLayer.filters) : []),
    [activeLayer]
  );

  const step4Groups = useMemo(() => {
    const groups = new Map<
      GisAssignTarget,
      { target: GisAssignTarget; totalCount: number; layers: Array<{ layer: GisLayerItem; count: number }> }
    >();
    for (const layer of allLayers) {
      if (layer.assignTo === 'ignore') continue;
      const count = filterGisFeatures(layer.features, layer.filters).length;
      if (count === 0) continue;
      const existing = groups.get(layer.assignTo) ?? {
        target: layer.assignTo,
        totalCount: 0,
        layers: [],
      };
      existing.totalCount += count;
      existing.layers.push({ layer, count });
      groups.set(layer.assignTo, existing);
    }
    return Array.from(groups.values());
  }, [allLayers]);

  const step4ActiveLayer = useMemo(() => {
    if (activeLayer && activeLayer.assignTo !== 'ignore') return activeLayer;
    return step4Groups[0]?.layers[0]?.layer ?? null;
  }, [activeLayer, step4Groups]);

  const step4Preview = useMemo(() => {
    if (!step4ActiveLayer) return null;
    const mapping =
      layerMappings[step4ActiveLayer.id] ??
      createInitialMappingForTarget(
        step4ActiveLayer.assignTo,
        settings.unitSystem,
        step4ActiveLayer.fields
      );
    const customList = customMappingsByTarget[step4ActiveLayer.assignTo] ?? [];
    return buildAttributePreviewRows(
      step4ActiveLayer,
      mapping,
      customList,
      settings,
      lang,
      100,
      demOpts
    );
  }, [step4ActiveLayer, layerMappings, customMappingsByTarget, settings, lang, demOpts]);

  const handleBuildModel = () => {
    setParseError(null);
    try {
      const output = buildNetworkFromGisBuilder({
        settings,
        sources,
        layerMappings,
        customMappingsByTarget,
        snapToleranceMeters: snapToleranceM,
        topologyClean: {
          snapToleranceMeters: snapToleranceM,
          splitIntersections,
          snapToSegments,
          deduplicateSegments,
        },
        demOpts,
      });
      onBuildComplete(output);
      onClose();
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : lang === 'id'
            ? 'Gagal membangun model hidrolika.'
            : 'Failed to build hydraulic model.'
      );
    }
  };

  if (!isOpen) return null;

  const totalAssignedCount = step4Groups.reduce((acc, g) => acc + g.totalCount, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'id' ? 'Pembangunan model dari data GIS' : 'GIS Model Builder'}
      data-testid="model-builder-modal"
      className="ipn-modal-backdrop-enter fixed inset-0 z-[880] bg-white dark:bg-slate-950 flex flex-col text-slate-800 dark:text-slate-100 select-none"
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".geojson,.json,.kml,.kmz,.dxf,.csv,.tsv,.shp,.dbf,.prj,.cpg,.zip"
        className="hidden"
        data-testid="model-builder-file-input"
        onChange={(e) => {
          if (e.target.files) handleIngestFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Header Bar */}
      <header className="min-h-12 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1524] px-3 sm:px-4 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'id' ? 'Tutup Pembangunan Model' : 'Close Model Builder'}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <IndopanetLogo className="w-5 h-6" />
            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {lang === 'id' ? 'Pembangunan model' : 'Model builder'}
            </span>
          </div>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
          <span className="hidden sm:inline text-sm text-slate-500 dark:text-slate-400 truncate">
            {settings.name || (lang === 'id' ? 'Pembangunan tanpa judul' : 'Untitled build')}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-[11px]">
            {[
              { id: 1, label: lang === 'id' ? '1. Pengaturan' : '1. Settings' },
              { id: 2, label: lang === 'id' ? '2. Sumber data' : '2. Sources' },
              { id: 3, label: lang === 'id' ? '3. Lapisan' : '3. Layers' },
              { id: 4, label: lang === 'id' ? '4. Atribut' : '4. Attributes' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={s.id > 1 && sources.length === 0}
                onClick={() => {
                  if (s.id === 1 || sources.length > 0) setStep(s.id as BuilderStep);
                }}
                className={`px-2 py-0.5 rounded font-medium transition-colors whitespace-nowrap ${
                  step === s.id
                    ? 'bg-sky-600 text-white'
                    : s.id < step
                      ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'
                      : 'text-slate-400 dark:text-slate-500 disabled:opacity-40'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
            <Sparkles className="w-3 h-3" />
            {lang === 'id' ? '100% Gratis & Open Source' : '100% Free & Open Source'}
          </span>
        </div>
      </header>

      {/* Mobile & Compact Tablet Step Strip */}
      <div className="md:hidden shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 flex items-center gap-1 overflow-x-auto text-[11px]">
        {[
          { id: 1, label: lang === 'id' ? '1. Pengaturan' : '1. Settings' },
          { id: 2, label: lang === 'id' ? '2. Sumber' : '2. Sources' },
          { id: 3, label: lang === 'id' ? '3. Lapisan' : '3. Layers' },
          { id: 4, label: lang === 'id' ? '4. Atribut' : '4. Attrs' },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            disabled={s.id > 1 && sources.length === 0}
            onClick={() => {
              if (s.id === 1 || sources.length > 0) setStep(s.id as BuilderStep);
            }}
            className={`px-2 py-1 rounded font-medium whitespace-nowrap shrink-0 transition-colors ${
              step === s.id
                ? 'bg-sky-600 text-white'
                : s.id < step
                  ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'
                  : 'text-slate-400 dark:text-slate-500 disabled:opacity-40'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* STEP 1 */}
        {step === 1 && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[210px_420px_1fr] min-h-0 overflow-y-auto">
            <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-3">
                {lang === 'id' ? 'Buat' : 'Create'}
              </div>
              <div className="px-3 py-2 rounded-md bg-sky-100/90 dark:bg-sky-950/70 text-sky-900 dark:text-sky-200 text-xs font-semibold border border-slate-200 dark:border-slate-700">
                {lang === 'id' ? 'Pembangunan baru' : 'New build'}
              </div>
            </aside>

            <section className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 sm:p-6 space-y-5 bg-white dark:bg-slate-950">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'id' ? 'Pengaturan model' : 'Model settings'}
              </h2>

              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-start sm:items-center gap-1.5 sm:gap-3">
                  <label className="text-slate-600 dark:text-slate-300 font-medium">
                    {lang === 'id' ? 'Nama' : 'Name'}
                  </label>
                  <input
                    type="text"
                    value={settings.name}
                    onChange={(e) => setSettings((p) => ({ ...p, name: e.target.value }))}
                    placeholder={lang === 'id' ? 'Pembangunan tanpa judul' : 'Untitled build'}
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-start sm:items-center gap-1.5 sm:gap-3">
                  <label className="text-slate-600 dark:text-slate-300 font-medium">
                    {lang === 'id' ? 'Sistem satuan' : 'Unit system'}
                  </label>
                  <div className="grid grid-cols-2 rounded-md border border-slate-300 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-900">
                    {(['US', 'SI'] as const).map((sys) => {
                      const active = settings.unitSystem === sys;
                      return (
                        <button
                          key={sys}
                          type="button"
                          onClick={() =>
                            setSettings((p) => ({
                              ...p,
                              unitSystem: sys,
                              flowUnits: sys === 'SI' ? 'LPS' : 'GPM',
                            }))
                          }
                          className={`py-1.5 px-2 rounded text-xs font-medium transition-colors ${
                            active
                              ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-cyan-300 shadow-xs'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                          }`}
                        >
                          {sys === 'US'
                            ? lang === 'id'
                              ? 'Adat AS'
                              : 'US Customary'
                            : lang === 'id'
                              ? 'Metrik SI'
                              : 'SI Metric'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-start sm:items-center gap-1.5 sm:gap-3">
                  <label className="text-slate-600 dark:text-slate-300 font-medium">
                    {lang === 'id' ? 'Satuan aliran' : 'Flow units'}
                  </label>
                  <select
                    value={settings.flowUnits}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, flowUnits: e.target.value as FlowUnits }))
                    }
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                  >
                    {FLOW_UNIT_OPTIONS[settings.unitSystem].map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-start sm:items-center gap-1.5 sm:gap-3">
                  <label className="text-slate-600 dark:text-slate-300 font-medium">
                    {lang === 'id' ? 'Rumus kehilangan head' : 'Headloss formula'}
                  </label>
                  <select
                    value={settings.headlossFormula}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        headlossFormula: e.target.value as HeadlossFormula,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="H-W">Hazen-Williams</option>
                    <option value="D-W">Darcy-Weisbach</option>
                    <option value="C-M">Chezy-Manning</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="flex flex-col items-center justify-center p-5 sm:p-8 bg-sky-50/35 dark:bg-slate-900/30 text-center">
              <div className="max-w-md space-y-5">
                <svg viewBox="0 0 360 150" className="w-full max-w-sm mx-auto" aria-hidden="true">
                  <polygon points="35,95 95,70 155,95 95,120" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.5" />
                  <polygon points="35,75 95,50 155,75 95,100" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.5" />
                  <polygon points="35,55 95,30 155,55 95,80" fill="#7dd3fc" stroke="#0369a1" strokeWidth="1.5" />
                  <path
                    d="M170,75 L210,75 M202,68 L210,75 L202,82"
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <line x1="230" y1="75" x2="275" y2="45" stroke="#0369a1" strokeWidth="2.5" />
                  <line x1="275" y1="45" x2="325" y2="65" stroke="#0369a1" strokeWidth="2.5" />
                  <line x1="275" y1="45" x2="285" y2="105" stroke="#0369a1" strokeWidth="2.5" />
                  <line x1="285" y1="105" x2="325" y2="65" stroke="#0284c7" strokeWidth="2" />
                  <rect x="223" y="68" width="14" height="14" rx="2" fill="#dc2626" stroke="#fff" strokeWidth="1.5" />
                  <circle cx="275" cy="45" r="6" fill="#0ea5e9" stroke="#fff" strokeWidth="1.5" />
                  <circle cx="325" cy="65" r="6" fill="#0ea5e9" stroke="#fff" strokeWidth="1.5" />
                  <circle cx="285" cy="105" r="6" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
                </svg>

                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'id'
                    ? 'Bangun model EPANET dari data GIS Anda'
                    : 'Build an EPANET model from your GIS data'}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {lang === 'id'
                    ? 'Unggah berkas GeoJSON, DXF, CSV, Shapefile, atau arsip ZIP untuk membangun jaringan topologi pipa & sambungan secara otomatis lengkap dengan pengambilan elevasi DEM dan pemetaan atribut kustom.'
                    : 'Upload GeoJSON, DXF, CSV, Shapefile, or ZIP archives to build a connected pipe-and-junction topology automatically with DEM elevation sampling and custom attribute mapping.'}
                </p>
              </div>
            </section>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[340px_1fr] min-h-0 overflow-y-auto lg:overflow-hidden">
            <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 sm:p-4 flex flex-col gap-3 lg:overflow-y-auto">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'id' ? 'Sumber data' : 'Data sources'}
                </h2>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'id' ? 'Tambah' : 'Add'}</span>
                </button>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files) handleIngestFiles(e.dataTransfer.files);
                }}
                className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${
                  isDragging
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50'
                }`}
              >
                <FileUp className="w-5 h-5 text-sky-600 dark:text-cyan-400 mx-auto mb-1.5" />
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mb-2">
                  {lang === 'id'
                    ? 'Seret berkas GeoJSON, KML/KMZ, DXF, CSV, Shapefile (.shp+.dbf), atau ZIP ke sini'
                    : 'Drop GeoJSON, KML/KMZ, DXF, CSV, Shapefile (.shp+.dbf), or ZIP files here'}
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-md bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                >
                  {lang === 'id' ? 'Pilih file' : 'Choose files'}
                </button>
              </div>

              {parseError && (
                <div className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  {parseError}
                </div>
              )}

              <div className="space-y-2.5">
                {sources.map((src) => {
                  const layerSummaries = src.layers
                    .map((l) => `${kindLabel(l.kind, lang)} – ${l.features.length} ${lang === 'id' ? 'fitur' : 'features'}`)
                    .join(', ');
                  return (
                    <div
                      key={src.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-2xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {src.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold text-[10px] border border-emerald-200 dark:border-emerald-800">
                              {src.formatLabel}
                            </span>
                            <span className="truncate">{layerSummaries}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveSource(src.id)}
                          aria-label={lang === 'id' ? `Hapus sumber ${src.name}` : `Remove ${src.name}`}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {src.isProjected && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <label className="text-[10px] font-semibold text-sky-700 dark:text-cyan-400">
                              {lang === 'id'
                                ? 'CRS Sumber (Meter):'
                                : 'Source CRS (Meters):'}
                            </label>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                                src.prjDetected
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                              }`}
                            >
                              {src.prjDetected
                                ? lang === 'id'
                                  ? 'Auto .prj'
                                  : 'Auto .prj'
                                : lang === 'id'
                                  ? 'Asumsi'
                                  : 'Inferred'}
                            </span>
                          </div>
                          <select
                            data-testid="source-crs-select"
                            aria-label={lang === 'id' ? `Sistem koordinat ${src.name}` : `CRS for ${src.name}`}
                            value={
                              src.crsSpec
                                ? src.crsSpec.kind === 'web_mercator'
                                  ? '3857'
                                  : src.crsSpec.kind === 'wgs84'
                                    ? '4326'
                                    : `${src.crsSpec.kind}:${src.crsSpec.code}`
                                : `utm:${src.utmZoneId}`
                            }
                            onChange={(e) => handleChangeSourceCrs(src.id, e.target.value)}
                            className="w-full px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                          >
                            <optgroup label={lang === 'id' ? 'UTM Indonesia (WGS84)' : 'Indonesian UTM (WGS84)'}>
                              {INDONESIAN_UTM_ZONES.map((z) => (
                                <option key={`utm:${z.id}`} value={`utm:${z.id}`}>
                                  {lang === 'id' ? z.labelId : z.labelEn}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label={lang === 'id' ? 'TM-3° DGN95 (BPN / PUPR)' : 'TM-3° DGN95 (Indonesia)'}>
                              {INDONESIAN_TM3_ZONES.map((z) => (
                                <option key={`tm3:${z.id}`} value={`tm3:${z.id}`}>
                                  {lang === 'id' ? z.labelId : z.labelEn}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label={lang === 'id' ? 'Lainnya' : 'Other'}>
                              <option value="3857">Web Mercator (EPSG:3857)</option>
                            </optgroup>
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>

            <main className="min-h-[260px] sm:min-h-[300px]">
              <GisPreviewMap
                darkMode={darkMode}
                features={allSourceFeatures}
                strokeColor="#64748b"
                badgeColor="#64748b"
                badgeText={
                  lang === 'id'
                    ? `Semua sumber ${allSourceFeatures.length}`
                    : `All sources ${allSourceFeatures.length}`
                }
                emptyText={
                  lang === 'id'
                    ? 'Unggah berkas GIS di panel kiri untuk melihat pratinjau geometri di peta.'
                    : 'Upload GIS files on the left panel to preview geometries on the map.'
                }
              />
            </main>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_340px_1fr] min-h-0 overflow-y-auto lg:overflow-hidden">
            <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 sm:p-4 lg:overflow-y-auto space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'id' ? 'Penugasan lapisan' : 'Layer assignment'}
              </h2>

              {sources.map((src) => (
                <div key={src.id} className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 truncate">
                    {src.name}
                  </div>
                  <div className="space-y-1">
                    {src.layers.map((layer) => {
                      const active = activeLayer?.id === layer.id;
                      const meta = targetMeta(layer.assignTo);
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => setSelectedLayerId(layer.id)}
                          className={`w-full px-3 py-2 rounded-md text-xs flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-sky-100 dark:bg-sky-950/70 text-sky-950 dark:text-sky-100 font-semibold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span>{kindLabel(layer.kind, lang)}</span>
                          <span className="text-[11px] font-medium" style={{ color: meta.color }}>
                            {lang === 'id' ? meta.labelId : meta.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </aside>

            <section className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 lg:overflow-y-auto">
              {activeLayer && (
                <div>
                  <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {activeLayer.sourceName} · {kindLabel(activeLayer.kind, lang)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {activeLayerFilteredFeatures.length}{' '}
                      {lang === 'id' ? 'catatan' : 'records'}
                      {activeLayerFilteredFeatures.length !== activeLayer.features.length &&
                        ` (${lang === 'id' ? 'dari' : 'of'} ${activeLayer.features.length})`}
                    </div>
                  </div>

                  <div className="p-3.5 sm:p-4 space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] items-start sm:items-center gap-1.5 sm:gap-3 text-xs">
                      <label className="font-medium text-slate-700 dark:text-slate-300">
                        {lang === 'id' ? 'Tetapkan ke' : 'Assign to'}
                      </label>
                      <select
                        data-testid="layer-assign-select"
                        value={activeLayer.assignTo}
                        onChange={(e) =>
                          handleAssignTargetChange(activeLayer, e.target.value as GisAssignTarget)
                        }
                        className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      >
                        {TARGET_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {lang === 'id' ? opt.labelId : opt.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          <Filter className="w-3.5 h-3.5 text-sky-600" />
                          <span>{lang === 'id' ? 'Filter' : 'Filter'}</span>
                        </span>
                      </div>

                      {activeLayer.filters.map((rule) => (
                        <div
                          key={rule.id}
                          className="p-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900 space-y-2 text-xs"
                        >
                          <div className="flex items-center gap-1.5">
                            <select
                              value={rule.field}
                              onChange={(e) =>
                                handleUpdateFilterRule(activeLayer, rule.id, {
                                  field: e.target.value,
                                })
                              }
                              className="flex-1 min-w-0 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            >
                              {activeLayer.fields.length === 0 && (
                                <option value="">
                                  {lang === 'id' ? '(Tidak ada kolom)' : '(No fields)'}
                                </option>
                              )}
                              {activeLayer.fields.map((f) => (
                                <option key={f} value={f}>
                                  {f}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleDeleteFilterRule(activeLayer, rule.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                              aria-label={lang === 'id' ? 'Hapus filter' : 'Delete filter'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
                            <select
                              value={rule.operator}
                              onChange={(e) =>
                                handleUpdateFilterRule(activeLayer, rule.id, {
                                  operator: e.target.value as GisFilterOperator,
                                })
                              }
                              className="w-full sm:w-36 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            >
                              {FILTER_OPERATORS.map((op) => (
                                <option key={op.value} value={op.value}>
                                  {lang === 'id' ? op.labelId : op.labelEn}
                                </option>
                              ))}
                            </select>
                            {rule.operator !== 'is_empty' && rule.operator !== 'not_empty' && (
                              <input
                                type="text"
                                value={rule.value}
                                onChange={(e) =>
                                  handleUpdateFilterRule(activeLayer, rule.id, {
                                    value: e.target.value,
                                  })
                                }
                                placeholder={lang === 'id' ? 'Nilai...' : 'Value...'}
                                className="flex-1 min-w-0 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            )}
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        data-testid="add-filter-btn"
                        onClick={() => handleAddFilterRule(activeLayer)}
                        disabled={activeLayer.fields.length === 0}
                        className="w-full py-2 px-3 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 text-sky-600" />
                        <span>{lang === 'id' ? 'Tambah filter' : 'Add filter'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <main className="min-h-[260px] sm:min-h-[300px]">
              {activeLayer && (
                <GisPreviewMap
                  darkMode={darkMode}
                  features={activeLayerFilteredFeatures}
                  strokeColor={targetMeta(activeLayer.assignTo).color}
                  badgeColor={targetMeta(activeLayer.assignTo).color}
                  badgeText={`${
                    lang === 'id'
                      ? targetMeta(activeLayer.assignTo).labelId
                      : targetMeta(activeLayer.assignTo).labelEn
                  } ${activeLayerFilteredFeatures.length}`}
                  emptyText={
                    lang === 'id'
                      ? 'Tidak ada fitur yang lolos filter pada layer ini.'
                      : 'No features match the current filters for this layer.'
                  }
                />
              )}
            </main>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-[220px_360px_1fr] min-h-0 overflow-y-auto lg:overflow-hidden">
            <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 sm:p-4 lg:overflow-y-auto space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'id' ? 'Lapisan' : 'Layers'}
              </h2>

              {step4Groups.map((grp) => {
                const meta = targetMeta(grp.target);
                return (
                  <div key={grp.target} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 px-1">
                      <span>{lang === 'id' ? meta.labelId : meta.labelEn}</span>
                      <span className="text-slate-500">{grp.totalCount}</span>
                    </div>
                    {grp.layers.map(({ layer, count }) => {
                      const active = step4ActiveLayer?.id === layer.id;
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => setSelectedLayerId(layer.id)}
                          className={`w-full px-3 py-2 rounded-md text-xs flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-sky-100 dark:bg-sky-950/70 text-sky-950 dark:text-sky-100 font-semibold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="truncate">{layer.sourceName}</span>
                          <span className="text-[11px]">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {step4Groups.length === 0 && (
                <p className="text-xs text-slate-500">
                  {lang === 'id'
                    ? 'Semua lapisan diatur ke "Jangan impor". Kembali ke langkah sebelumnya untuk memilih minimal satu lapisan.'
                    : 'All layers are set to "Do not import". Go back to assign at least one layer.'}
                </p>
              )}
            </aside>

            <section className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3.5 sm:p-4 lg:overflow-y-auto space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'id' ? 'Pemetaan atribut' : 'Attribute mapping'}
              </h2>

              {step4ActiveLayer && (
                <div className="space-y-3 text-xs">
                  {getAttributeSchemaForTarget(
                    step4ActiveLayer.assignTo,
                    settings.unitSystem
                  ).map((schema) => {
                    const mapping =
                      layerMappings[step4ActiveLayer.id] ??
                      createInitialMappingForTarget(
                        step4ActiveLayer.assignTo,
                        settings.unitSystem,
                        step4ActiveLayer.fields
                      );
                    const entry = mapping[schema.key] ?? {
                      mode: schema.initialMode,
                      defaultValue: schema.initialDefault,
                    };
                    const selectValue =
                      entry.mode === 'field' && entry.fieldName
                        ? `field:${entry.fieldName}`
                        : entry.mode;

                    return (
                      <div key={schema.key} className="space-y-1.5">
                        <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-start sm:items-center gap-1 sm:gap-2">
                          <label className="text-slate-700 dark:text-slate-300 font-medium flex items-center gap-1.5">
                            <span>{lang === 'id' ? schema.labelId : schema.labelEn}</span>
                          </label>
                          <select
                            data-testid={`attr-map-${schema.key}`}
                            value={selectValue}
                            onChange={(e) =>
                              handleChangeMapping(
                                step4ActiveLayer.id,
                                schema.key,
                                e.target.value,
                                schema.initialDefault
                              )
                            }
                            className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                          >
                            {schema.supportsAuto && (
                              <option value="auto">
                                {lang === 'id' ? 'Buat otomatis' : 'Auto-generate'}
                              </option>
                            )}
                            {schema.supportsEmpty && (
                              <option value="empty">
                                {lang === 'id' ? 'Kosong' : 'Empty'}
                              </option>
                            )}
                            {schema.supportsDefault && (
                              <option value="default">
                                {lang === 'id' ? 'Gunakan nilai default' : 'Use default value'}
                              </option>
                            )}
                            {schema.supportsDem && (
                              <option value="dem">
                                {lang === 'id' ? 'Ambil dari DEM (SRTM)' : 'Sample from DEM (SRTM)'}
                              </option>
                            )}
                            {schema.supportsSuggestRoughness && (
                              <option value="suggest-roughness">
                                {lang === 'id'
                                  ? 'Saran Material/Tahun'
                                  : 'Suggest from Material/Year'}
                              </option>
                            )}
                            {step4ActiveLayer.fields.length > 0 && (
                              <optgroup
                                label={lang === 'id' ? 'Atribut GIS sumber' : 'Source GIS fields'}
                              >
                                {step4ActiveLayer.fields.map((f) => (
                                  <option key={f} value={`field:${f}`}>
                                    {f}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        </div>

                        {entry.mode === 'default' && schema.supportsDefault && (
                          <div className="p-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 grid grid-cols-1 sm:grid-cols-[120px_1fr] items-start sm:items-center gap-1 sm:gap-2">
                            <span className="text-slate-500 dark:text-slate-400">
                              {lang === 'id' ? 'Nilai default' : 'Default value'}
                            </span>
                            {schema.defaultInputType === 'select' && schema.selectOptions ? (
                              <select
                                value={String(entry.defaultValue ?? schema.initialDefault ?? '')}
                                onChange={(e) =>
                                  handleChangeMappingDefault(
                                    step4ActiveLayer.id,
                                    schema.key,
                                    e.target.value
                                  )
                                }
                                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              >
                                {schema.selectOptions.map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {lang === 'id' ? o.labelId : o.labelEn}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type={schema.defaultInputType === 'number' ? 'number' : 'text'}
                                value={entry.defaultValue ?? ''}
                                onChange={(e) =>
                                  handleChangeMappingDefault(
                                    step4ActiveLayer.id,
                                    schema.key,
                                    schema.defaultInputType === 'number'
                                      ? e.target.value === ''
                                        ? ''
                                        : Number(e.target.value)
                                      : e.target.value
                                  )
                                }
                                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-sky-600" />
                        <span>{lang === 'id' ? 'Atribut kustom' : 'Custom attributes'}</span>
                      </span>
                    </div>

                    {(customMappingsByTarget[step4ActiveLayer.assignTo] ?? []).map((cm) => (
                      <div
                        key={cm.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {cm.attrName}
                          </span>
                          <span className="text-slate-400"> ← {cm.fieldName}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveCustomAttrMapping(step4ActiveLayer.assignTo, cm.id)
                          }
                          className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                          aria-label={lang === 'id' ? 'Hapus atribut kustom' : 'Delete custom attribute'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}

                    {step4ActiveLayer.fields.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-1.5 items-stretch sm:items-center">
                        <select
                          aria-label={lang === 'id' ? 'Pilih kolom GIS' : 'Pick GIS field'}
                          value={newCustomField}
                          onChange={(e) => {
                            setNewCustomField(e.target.value);
                            setNewCustomName(e.target.value);
                          }}
                          className="px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        >
                          {step4ActiveLayer.fields.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={newCustomName}
                          onChange={(e) => setNewCustomName(e.target.value)}
                          placeholder={lang === 'id' ? 'Nama atribut' : 'Attribute name'}
                          className="px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <button
                          type="button"
                          data-testid="add-custom-attr-btn"
                          aria-label={lang === 'id' ? 'Tambah atribut kustom' : 'Add custom attribute'}
                          onClick={() => handleAddCustomAttrMapping(step4ActiveLayer.assignTo)}
                          className="px-2.5 py-1.5 rounded bg-sky-600 hover:bg-sky-700 text-white font-semibold flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Tahap 2: Topology Cleaning Options */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {lang === 'id' ? 'Pembersihan topologi GIS' : 'GIS topology cleaning'}
                      </span>
                      <span className="text-[11px] font-mono text-sky-700 dark:text-cyan-400">
                        {snapToleranceM.toFixed(1)} m
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label htmlFor="mb-snap-tol" className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {lang === 'id' ? 'Toleransi snap' : 'Snap tolerance'}
                      </label>
                      <input
                        id="mb-snap-tol"
                        type="range"
                        min={0.5}
                        max={5}
                        step={0.5}
                        value={snapToleranceM}
                        onChange={(e) => setSnapToleranceM(Number(e.target.value))}
                        className="flex-1 accent-sky-600"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={splitIntersections}
                          onChange={(e) => setSplitIntersections(e.target.checked)}
                          className="accent-sky-600"
                        />
                        <span>{lang === 'id' ? 'Pecah pipa di persimpangan (X/T)' : 'Split pipes at intersections (X/T)'}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={snapToSegments}
                          onChange={(e) => setSnapToSegments(e.target.checked)}
                          className="accent-sky-600"
                        />
                        <span>{lang === 'id' ? 'Sambungkan ujung menggantung (T-junction)' : 'Snap dangling ends to pipe (T-junction)'}</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={deduplicateSegments}
                          onChange={(e) => setDeduplicateSegments(e.target.checked)}
                          className="accent-sky-600"
                        />
                        <span>{lang === 'id' ? 'Hapus segmen pipa duplikat' : 'Remove duplicate pipe segments'}</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </section>

            <main className="flex flex-col min-h-[240px] lg:min-h-0 bg-white dark:bg-slate-950 overflow-hidden">
              {step4Preview ? (
                <>
                  <div className="flex-1 overflow-auto">
                    <table
                      data-testid="model-builder-preview-table"
                      className="w-full text-left border-collapse text-xs"
                    >
                      <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          {step4Preview.columns.map((col) => (
                            <th
                              key={col.key}
                              className="px-3 py-2.5 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                            >
                              {col.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {step4Preview.rows.map((row) => (
                          <tr
                            key={row.featureId}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-900/60"
                          >
                            {row.cells.map((cell, ci) => (
                              <td
                                key={`${row.featureId}_${ci}`}
                                className={`px-3 py-2 whitespace-nowrap ${
                                  cell.isDefault
                                    ? 'italic text-slate-500 dark:text-slate-400'
                                    : 'font-medium text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {cell.value}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                    <div>
                      {lang === 'id'
                        ? `Menampilkan ${step4Preview.rows.length} pertama dari ${step4Preview.totalFiltered} fitur`
                        : `Showing first ${step4Preview.rows.length} of ${step4Preview.totalFiltered} features`}
                    </div>
                    <div>
                      {lang === 'id' ? (
                        <>
                          Legenda: Teks normal = data yang dipetakan,{' '}
                          <span className="italic">teks miring = nilai default</span>
                        </>
                      ) : (
                        <>
                          Legend: Normal text = mapped data,{' '}
                          <span className="italic">italic text = default value</span>
                        </>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-500">
                  {lang === 'id'
                    ? 'Pilih lapisan pada panel kiri untuk melihat pratinjau tabel atribut.'
                    : 'Select a layer on the left panel to preview the attribute table.'}
                </div>
              )}
            </main>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <footer className="min-h-14 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div>
          {step > 1 && (
            <button
              type="button"
              data-testid="wizard-prev-btn"
              onClick={() => setStep((s) => Math.max(1, s - 1) as BuilderStep)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>
                {step === 2
                  ? lang === 'id'
                    ? 'Pendahuluan'
                    : 'Introduction'
                  : step === 3
                    ? lang === 'id'
                      ? 'Sumber data'
                      : 'Data sources'
                    : lang === 'id'
                      ? 'Penugasan lapisan'
                      : 'Layer assignment'}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {step < 4 ? (
            <button
              type="button"
              data-testid="wizard-next-btn"
              disabled={step === 2 && sources.length === 0}
              onClick={() => setStep((s) => Math.min(4, s + 1) as BuilderStep)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <span>
                {step === 1
                  ? lang === 'id'
                    ? 'Sumber data'
                    : 'Data sources'
                  : step === 2
                    ? lang === 'id'
                      ? 'Penugasan lapisan'
                      : 'Layer assignment'
                    : lang === 'id'
                      ? 'Pemetaan atribut'
                      : 'Attribute mapping'}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              data-testid="wizard-build-btn"
              disabled={totalAssignedCount === 0}
              onClick={handleBuildModel}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-sky-600 hover:bg-sky-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{lang === 'id' ? 'Bangun model' : 'Build model'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
