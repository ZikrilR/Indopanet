import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSyncSpin } from '../hooks/useSyncSpin';
import { usePanelResize } from '../hooks/usePanelResize';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Layers,
  Mountain,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { HydraulicAssetIcon, type HydraulicSymbolType } from './HydraulicSymbols';
import {
  HeatmapConfig,
  HeatmapMetric,
  ScenarioDeltaReport,
  getDefaultRampForMetric,
  getHeatmapMetricUnit,
} from '../engine/pressureHeatmap';
import {
  AssetSelectionItem,
  BasemapStyle,
  ColorRampId,
  CustomMapLayer,
  CustomerPoint,
  ElevationSourceId,
  ElevationUnit,
  HydraulicNetwork,
  LinkColorBy,
  LinkLabelBy,
  NetworkLink,
  NetworkNode,
  NodeColorBy,
  NodeLabelBy,
  NodeSizeMode,
  PipeStatus,
  SymbologyPaletteMode,
  SymbologyRangeMode,
  SymbologyScaleScope,
  SymbologyTheme,
  TimestepResult,
  UserDemLayerConfig,
  ZoneColorBy,
  ZoneLabelBy,
  ZonePaletteId,
} from '../engine/types';
import { ELEVATION_SOURCES, validateIndonesiaCoordinates } from '../services/elevationService';
import {
  INDONESIAN_UTM_ZONES,
  detectNaturalUtmZone,
  getUtmZoneInfo,
} from '../engine/utmProjection';
import { convertLengthValue, getUnitConversion } from '../engine/units';
import {
  COLOR_RAMPS,
  computeClassifiedScale,
  resampleRampColors,
} from '../utils/colorScales';
import { getZoneAttributeKeys, ZONE_PALETTES } from '../engine/zoneImporters';
import { AssetInspectorPanel } from './AssetInspectorPanel';
import { MapQuerySection } from './MapQuerySection';
import { MapLabelsSection } from './MapLabelsSection';
import { AddMapLabelInput, UpdateMapLabelPatch } from '../engine/mapLabels';

export interface RightSidePanelProps {
  lang: 'id' | 'en';
  isOpen: boolean;
  activeTab: 'asset' | 'map';
  onChangeTab: (tab: 'asset' | 'map') => void;
  onClose?: () => void;
  network: HydraulicNetwork;
  timestep?: TimestepResult;
  allTimesteps?: TimestepResult[];
  selectedAssets: AssetSelectionItem[];
  onSelectAssets: (items: AssetSelectionItem[], opts?: { keepTab?: boolean }) => void;
  onUpdateNode: (nodeId: string, patch: Partial<NetworkNode>) => void;
  onUpdateLink: (linkId: string, patch: Partial<NetworkLink>) => void;
  onUpdateCustomer: (cpId: string, patch: Partial<CustomerPoint>) => void;
  onDeleteSelected: () => void;
  onBatchUpdateSelected: (patch: {
    enabled?: boolean;
    elevation?: number;
    diameter?: number;
    roughness?: number;
    status?: PipeStatus;
    tag?: string;
    customAttribute?: { name: string; value: string | number | null };
  }) => void;
  onZoomToAsset: (kind: 'node' | 'link' | 'customer', id: string) => void;
  onOpenGraphForAsset: (kind: 'node' | 'link', id: string) => void;
  onReverseLink: (linkId: string) => void;
  onSplitPipe: (pipeId: string) => void;
  onMergeTwoJunctions: (aId: string, bId: string) => void;
  onConnectCustomerPoint: (cpId: string, pipeId: string) => void;
  onDisconnectCustomerPoint: (cpId: string) => void;
  connectingCustomerId?: string | null;
  onStartCustomerConnect?: (cpId: string) => void;
  onCancelCustomerConnect?: () => void;
  onRedrawPipe?: (pipeId: string) => void;
  onReconnectLink?: (linkId: string) => void;
  // Map Tab props
  basemap: BasemapStyle;
  basemapVisible: boolean;
  onToggleBasemapVisible: () => void;
  onChangeBasemap: (bm: BasemapStyle) => void;
  nodeColorBy: NodeColorBy;
  onChangeNodeColorBy: (v: NodeColorBy) => void;
  nodeRangeMode: SymbologyRangeMode;
  onChangeNodeRangeMode: (m: SymbologyRangeMode) => void;
  nodeRamp: ColorRampId;
  onChangeNodeRamp: (r: ColorRampId) => void;
  nodeClasses: number;
  onChangeNodeClasses: (c: number) => void;
  nodePaletteMode: SymbologyPaletteMode;
  onChangeNodePaletteMode: (m: SymbologyPaletteMode) => void;
  nodeReversed: boolean;
  onToggleNodeReversed: () => void;
  nodeManualBreaks: number[];
  onChangeNodeManualBreaks: (b: number[]) => void;
  nodeManualColors: string[];
  onChangeNodeManualColors: (c: string[]) => void;
  nodeSizeMode: NodeSizeMode;
  onChangeNodeSizeMode: (s: NodeSizeMode) => void;
  linkColorBy: LinkColorBy;
  onChangeLinkColorBy: (v: LinkColorBy) => void;
  linkRangeMode: SymbologyRangeMode;
  onChangeLinkRangeMode: (m: SymbologyRangeMode) => void;
  linkRamp: ColorRampId;
  onChangeLinkRamp: (r: ColorRampId) => void;
  linkClasses: number;
  onChangeLinkClasses: (c: number) => void;
  linkPaletteMode: SymbologyPaletteMode;
  onChangeLinkPaletteMode: (m: SymbologyPaletteMode) => void;
  linkReversed: boolean;
  onToggleLinkReversed: () => void;
  linkManualBreaks: number[];
  onChangeLinkManualBreaks: (b: number[]) => void;
  linkManualColors: string[];
  onChangeLinkManualColors: (c: string[]) => void;
  nodeLabelBy: NodeLabelBy;
  onChangeNodeLabelBy: (v: NodeLabelBy) => void;
  linkLabelBy: LinkLabelBy;
  onChangeLinkLabelBy: (v: LinkLabelBy) => void;
  defaultNodeColor: string;
  onChangeDefaultNodeColor: (c: string) => void;
  defaultLinkColor: string;
  onChangeDefaultLinkColor: (c: string) => void;
  symScaleScope: SymbologyScaleScope;
  onChangeSymScaleScope: (s: SymbologyScaleScope) => void;
  savedThemes: SymbologyTheme[];
  activeThemeId: string;
  onSelectTheme: (themeId: string) => void;
  onSaveTheme: (name: string) => void;
  onDeleteTheme: (themeId: string) => void;
  onClearTheme: () => void;
  showZones: boolean;
  onToggleShowZones: () => void;
  zoneColorBy: ZoneColorBy;
  onChangeZoneColorBy: (v: ZoneColorBy) => void;
  zonePalette: ZonePaletteId;
  onChangeZonePalette: (p: ZonePaletteId) => void;
  zoneLabelBy: ZoneLabelBy;
  onChangeZoneLabelBy: (v: ZoneLabelBy) => void;
  defaultZoneColor: string;
  onChangeDefaultZoneColor: (c: string) => void;
  showCustomerPoints: boolean;
  onToggleShowCustomerPoints: () => void;
  showFlowArrows: boolean;
  onToggleShowFlowArrows: () => void;
  showMapLegends: boolean;
  onToggleShowMapLegends: () => void;
  onFetchDemSingle: (nodeId: string) => void;
  onFetchDemAll: () => void;
  isFetchingDem: boolean;
  elevationSource: ElevationSourceId;
  visibleDemSourceIds?: ElevationSourceId[];
  onChangeElevationSource: (src: ElevationSourceId) => void;
  onDeleteDemSource?: (src: ElevationSourceId) => void;
  onRestoreDemSources?: () => void;
  autoSrtmElevation: boolean;
  onToggleAutoSrtmElevation: () => void;
  datumOffsetM: number;
  onChangeDatumOffsetM: (offset: number) => void;
  userDem: UserDemLayerConfig | null;
  onUploadUserDemFile: (file: File) => void;
  onUpdateUserDem: (patch: Partial<UserDemLayerConfig>) => void;
  onClearUserDem: () => void;
  onImportGeoJsonFile: (file: File) => void;
  hasGeoOverlay: boolean;
  onClearGeoOverlay: () => void;
  customMapLayers: CustomMapLayer[];
  onAddCustomXyzLayer: (name: string, url: string) => void;
  onToggleCustomLayer: (layerId: string) => void;
  onRemoveCustomLayer: (layerId: string) => void;
  currentViewport?: { lat: number; lng: number; zoom: number };
  onChangeCoordinateSettings?: (patch: {
    preferredUtmZone?: string;
    displayCrs?: 'WGS84' | 'UTM';
  }) => void;
  onConvertRawProjectedToUtm?: (utmZoneId: string) => void;
  onSyncProjectionUtm?: () => void;
  onSyncDisplayCrs?: () => void;
  onSyncUtmZone?: () => void;
  displayLengthUnit?: ElevationUnit;
  onToggleDisplayLengthUnit?: () => void;
  onFetchDemNodes?: (nodeIds: string[]) => void;
  onShowElevationProfile?: (linkId: string) => void;
  heatmapConfig?: HeatmapConfig;
  onChangeHeatmapConfig?: (next: HeatmapConfig) => void;
  heatmapDeltaReport?: ScenarioDeltaReport | null;
  onClearHeatmapDelta?: () => void;
  showMapLabels?: boolean;
  onToggleShowMapLabels?: () => void;
  onAddMapLabel?: (input: AddMapLabelInput) => void;
  onUpdateMapLabel?: (id: string, patch: UpdateMapLabelPatch) => void;
  onRemoveMapLabel?: (id: string) => void;
  onZoomToCoords?: (lat: number, lng: number, zoom?: number) => void;
  panelMode?: 'tabs' | 'asset-only' | 'map-only';
}

export const RightSidePanel: React.FC<RightSidePanelProps> = React.memo(({
  lang,
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
  network,
  timestep,
  allTimesteps,
  selectedAssets,
  onSelectAssets,
  onUpdateNode,
  onUpdateLink,
  onUpdateCustomer,
  onDeleteSelected,
  onBatchUpdateSelected,
  onZoomToAsset,
  onOpenGraphForAsset,
  onReverseLink,
  onSplitPipe,
  onMergeTwoJunctions,
  onConnectCustomerPoint,
  onDisconnectCustomerPoint,
  connectingCustomerId = null,
  onStartCustomerConnect,
  onCancelCustomerConnect,
  onRedrawPipe,
  onReconnectLink,
  basemap,
  basemapVisible,
  onToggleBasemapVisible,
  onChangeBasemap,
  nodeColorBy,
  onChangeNodeColorBy,
  nodeRangeMode,
  onChangeNodeRangeMode,
  nodeRamp,
  onChangeNodeRamp,
  nodeClasses,
  onChangeNodeClasses,
  nodePaletteMode,
  onChangeNodePaletteMode,
  nodeReversed,
  onToggleNodeReversed,
  nodeManualBreaks,
  onChangeNodeManualBreaks,
  nodeManualColors,
  onChangeNodeManualColors,
  nodeSizeMode,
  onChangeNodeSizeMode,
  linkColorBy,
  onChangeLinkColorBy,
  linkRangeMode,
  onChangeLinkRangeMode,
  linkRamp,
  onChangeLinkRamp,
  linkClasses,
  onChangeLinkClasses,
  linkPaletteMode,
  onChangeLinkPaletteMode,
  linkReversed,
  onToggleLinkReversed,
  linkManualBreaks,
  onChangeLinkManualBreaks,
  linkManualColors,
  onChangeLinkManualColors,
  nodeLabelBy,
  onChangeNodeLabelBy,
  linkLabelBy,
  onChangeLinkLabelBy,
  defaultNodeColor,
  onChangeDefaultNodeColor,
  defaultLinkColor,
  onChangeDefaultLinkColor,
  symScaleScope,
  onChangeSymScaleScope,
  savedThemes,
  activeThemeId,
  onSelectTheme,
  onSaveTheme,
  onDeleteTheme,
  onClearTheme,
  showZones,
  onToggleShowZones,
  zoneColorBy,
  onChangeZoneColorBy,
  zonePalette,
  onChangeZonePalette,
  zoneLabelBy,
  onChangeZoneLabelBy,
  defaultZoneColor,
  onChangeDefaultZoneColor,
  showCustomerPoints,
  onToggleShowCustomerPoints,
  showFlowArrows,
  onToggleShowFlowArrows,
  showMapLegends,
  onToggleShowMapLegends,
  onFetchDemSingle,
  onFetchDemAll,
  isFetchingDem,
  elevationSource,
  visibleDemSourceIds,
  onChangeElevationSource,
  onDeleteDemSource,
  onRestoreDemSources,
  autoSrtmElevation,
  onToggleAutoSrtmElevation,
  datumOffsetM,
  onChangeDatumOffsetM,
  userDem,
  onUploadUserDemFile,
  onUpdateUserDem,
  onClearUserDem,
  onImportGeoJsonFile,
  hasGeoOverlay,
  onClearGeoOverlay,
  customMapLayers,
  onAddCustomXyzLayer,
  onToggleCustomLayer,
  onRemoveCustomLayer,
  currentViewport,
  onChangeCoordinateSettings,
  onConvertRawProjectedToUtm,
  onSyncProjectionUtm,
  onSyncDisplayCrs,
  onSyncUtmZone,
  displayLengthUnit,
  onToggleDisplayLengthUnit,
  onFetchDemNodes,
  onShowElevationProfile,
  heatmapConfig,
  onChangeHeatmapConfig,
  heatmapDeltaReport = null,
  onClearHeatmapDelta,
  showMapLabels = true,
  onToggleShowMapLabels,
  onAddMapLabel,
  onUpdateMapLabel,
  onRemoveMapLabel,
  onZoomToCoords,
  panelMode = 'tabs',
}) => {
  const isMapOnly = panelMode === 'map-only';
  const isAssetOnly = panelMode === 'asset-only';
  const effectiveTab: 'asset' | 'map' = isMapOnly
    ? 'map'
    : isAssetOnly
      ? 'asset'
      : activeTab;
  const [symNodeOpen, setSymNodeOpen] = useState(true);
  const rightResize = usePanelResize({
    storageKey: 'indopanet_right_panel_width',
    defaultSize: 320,
    minSize: 268,
    maxSize: 480,
    direction: 'right-to-left',
  });
  const [symLinkOpen, setSymLinkOpen] = useState(true);
  const [symZoneOpen, setSymZoneOpen] = useState(true);
  const [symCustomerOpen, setSymCustomerOpen] = useState(true);
  const [symHeatmapOpen, setSymHeatmapOpen] = useState(true);
  const [elevOpen, setElevOpen] = useState(true);
  const [layersOpen, setLayersOpen] = useState(true);
  const [demDropdownOpen, setDemDropdownOpen] = useState(false);
  const [openRampPicker, setOpenRampPicker] = useState<'node' | 'link' | 'zone' | null>(null);
  const [saveThemePrompt, setSaveThemePrompt] = useState(false);
  const [themeDraftName, setThemeDraftName] = useState(
    lang === 'id' ? 'Tekanan & Aliran' : 'Pressure & Flow'
  );
  const [newXyzName, setNewXyzName] = useState(
    lang === 'id' ? 'OpenTopo / Peta Kustom' : 'OpenTopo / Custom Map'
  );
  const [newXyzUrl, setNewXyzUrl] = useState('');

  const geoInputRef = useRef<HTMLInputElement | null>(null);
  const demInputRef = useRef<HTMLInputElement | null>(null);
  const demDropdownRef = useRef<HTMLDivElement | null>(null);
  const { triggerSpin, isSpinning } = useSyncSpin(700);

  useEffect(() => {
    if (!demDropdownOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (demDropdownRef.current && !demDropdownRef.current.contains(e.target as Node)) {
        setDemDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDemDropdownOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [demDropdownOpen]);

  const visibleDemSources = useMemo(() => {
    if (!visibleDemSourceIds || visibleDemSourceIds.length === 0) return ELEVATION_SOURCES;
    const filtered = ELEVATION_SOURCES.filter((s) => visibleDemSourceIds.includes(s.id));
    return filtered.length > 0 ? filtered : ELEVATION_SOURCES;
  }, [visibleDemSourceIds]);

  const activeDemSource =
    visibleDemSources.find((s) => s.id === elevationSource) ??
    ELEVATION_SOURCES.find((s) => s.id === elevationSource) ??
    visibleDemSources[0];

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const modelLenUnit: 'm' | 'ft' = conv.isSI ? 'm' : 'ft';
  const activeLenUnit: 'm' | 'ft' = displayLengthUnit ?? modelLenUnit;
  const zoneAttrKeys = useMemo(() => getZoneAttributeKeys(network.zones), [network.zones]);
  const activeZonePaletteColors =
    (ZONE_PALETTES[zonePalette] ?? ZONE_PALETTES['spectrum-10']).colors;

  const nodePreviewColors = useMemo(
    () =>
      !isOpen || effectiveTab !== 'map'
        ? []
        : nodeRangeMode === 'manual' && nodeManualColors.length > 0
          ? Array.from({ length: nodeClasses }, (_, i) => nodeManualColors[i] || '#38bdf8')
          : resampleRampColors(nodeRamp, nodeClasses, nodeReversed, nodePaletteMode),
    [isOpen, effectiveTab, nodeRangeMode, nodeManualColors, nodeRamp, nodeClasses, nodeReversed, nodePaletteMode]
  );

  const linkPreviewColors = useMemo(
    () =>
      !isOpen || effectiveTab !== 'map'
        ? []
        : linkRangeMode === 'manual' && linkManualColors.length > 0
          ? Array.from({ length: linkClasses }, (_, i) => linkManualColors[i] || '#0284c7')
          : resampleRampColors(linkRamp, linkClasses, linkReversed, linkPaletteMode),
    [isOpen, effectiveTab, linkRangeMode, linkManualColors, linkRamp, linkClasses, linkReversed, linkPaletteMode]
  );

  const activeNodeVals = useMemo(() => {
    if (!isOpen || effectiveTab !== 'map' || nodeColorBy === 'none') return [];
    const vals: number[] = [];
    for (const node of Object.values(network.nodes)) {
      if (nodeColorBy === 'elevation') {
        vals.push(convertLengthValue(node.elevation, modelLenUnit, activeLenUnit));
      } else if (timestep?.nodes[node.id]) {
        const nr = timestep.nodes[node.id];
        if (nodeColorBy === 'pressure' && node.type === 'junction') vals.push(nr.pressure);
        else if (nodeColorBy === 'head') {
          vals.push(convertLengthValue(nr.head, modelLenUnit, activeLenUnit));
        } else if (nodeColorBy === 'demand' || nodeColorBy === 'actualDemand') {
          vals.push(Math.abs(nr.demand));
        } else if (nodeColorBy === 'waterAge') vals.push(nr.waterAge);
        else if (nodeColorBy === 'quality') vals.push(nr.quality);
      }
    }
    return vals;
  }, [isOpen, effectiveTab, network.nodes, timestep, nodeColorBy, modelLenUnit, activeLenUnit]);

  const activeLinkVals = useMemo(() => {
    if (!isOpen || effectiveTab !== 'map' || linkColorBy === 'none' || linkColorBy === 'status') return [];
    const vals: number[] = [];
    for (const link of Object.values(network.links)) {
      if (linkColorBy === 'diameter' && link.type !== 'pump') vals.push(link.diameter);
      else if (linkColorBy === 'roughness' && link.type === 'pipe') vals.push(link.roughness);
      else if (timestep?.links[link.id]) {
        const lr = timestep.links[link.id];
        if (linkColorBy === 'flow') vals.push(Math.abs(lr.flow));
        else if (linkColorBy === 'velocity') vals.push(lr.velocity);
        else if (linkColorBy === 'unitHeadloss') vals.push(lr.unitHeadloss);
      }
    }
    return vals;
  }, [isOpen, effectiveTab, network.links, timestep, linkColorBy]);

  if (!isOpen) return null;

  const ShellTag = isMapOnly ? 'div' : 'aside';

  return (
    <ShellTag
      aria-label={
        isMapOnly
          ? lang === 'id'
            ? 'Peta & Layer'
            : 'Map & Layers'
          : isAssetOnly
            ? lang === 'id'
              ? 'Inspector Aset'
              : 'Asset Inspector'
            : lang === 'id'
              ? 'Panel Properti dan Peta'
              : 'Asset and Map Panel'
      }
      style={
        isMapOnly
          ? undefined
          : ({ '--right-panel-w': `${rightResize.size}px` } as React.CSSProperties)
      }
      className={
        isMapOnly
          ? 'flex flex-col h-full w-full overflow-hidden'
          : 'absolute lg:relative inset-y-0 right-0 w-[min(20rem,calc(100vw-2.75rem))] lg:w-[var(--right-panel-w)] max-w-full shrink-0 bg-white dark:bg-[#0D1524] border-l lg:border border-slate-200 dark:border-slate-800 lg:rounded-[8px] flex flex-col h-full z-[540] lg:z-[500] overflow-hidden shadow-lg lg:shadow-none'
      }
    >
      {!isMapOnly && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={lang === 'id' ? 'Ubah lebar panel kanan' : 'Resize right panel'}
          title={lang === 'id' ? 'Geser untuk ubah lebar (klik ganda reset)' : 'Drag to resize (double-click to reset)'}
          onPointerDown={rightResize.onPointerDown}
          onDoubleClick={rightResize.resetSize}
          className={`hidden lg:block absolute top-0 left-0 bottom-0 w-1.5 cursor-col-resize z-30 transition-colors ${
            rightResize.isDragging
              ? 'bg-[#0B6E8C]/60 dark:bg-cyan-400/60'
              : 'hover:bg-[#0B6E8C]/35 dark:hover:bg-cyan-400/35'
          }`}
        />
      )}

      {/* Panel Header */}
      {isMapOnly ? (
        <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-[#F3F6FA] dark:bg-[#0B1422] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Layers className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
            <h2 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {lang === 'id' ? 'Peta & Layer' : 'Map & Layers'}
            </h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'id' ? 'Tutup panel peta' : 'Close map panel'}
              className="ipn-icon-btn p-1 -mr-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : isAssetOnly ? (
        <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-[#F3F6FA] dark:bg-[#0B1422] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {lang === 'id' ? 'Inspector Aset' : 'Asset Inspector'}
            </h2>
            {selectedAssets.length > 0 && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold tabular-nums bg-[#0B6E8C]/10 dark:bg-cyan-500/15 text-[#0B6E8C] dark:text-cyan-300 border border-[#0B6E8C]/20 dark:border-cyan-400/30">
                {selectedAssets.length}
              </span>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'id' ? 'Tutup inspector' : 'Close inspector'}
              className="ipn-icon-btn lg:hidden p-1 -mr-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <div
          role="tablist"
          aria-label={lang === 'id' ? 'Tab Panel Kanan' : 'Right Panel Tabs'}
          className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-3 shrink-0 bg-[#F3F6FA] dark:bg-[#0B1422]"
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'asset'}
              onClick={() => onChangeTab('asset')}
              className={`ipn-tab-btn px-3 py-2.5 font-display text-xs font-semibold border-b-2 border-transparent ${
                effectiveTab === 'asset'
                  ? 'text-[#0B6E8C] dark:text-cyan-300'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {lang === 'id' ? 'Aset' : 'Asset'}
              {effectiveTab === 'asset' && (
                <span
                  aria-hidden="true"
                  className="ipn-tab-indicator pointer-events-none absolute -bottom-[2px] left-0 right-0 h-[2px] bg-[#0B6E8C] dark:bg-cyan-400"
                />
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'map'}
              onClick={() => onChangeTab('map')}
              className={`ipn-tab-btn px-3 py-2.5 font-display text-xs font-semibold border-b-2 border-transparent ${
                effectiveTab === 'map'
                  ? 'text-[#0B6E8C] dark:text-cyan-300'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {lang === 'id' ? 'Peta' : 'Map'}
              {effectiveTab === 'map' && (
                <span
                  aria-hidden="true"
                  className="ipn-tab-indicator pointer-events-none absolute -bottom-[2px] left-0 right-0 h-[2px] bg-[#0B6E8C] dark:bg-cyan-400"
                />
              )}
            </button>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'id' ? 'Tutup panel kanan' : 'Close right panel'}
              className="ipn-icon-btn lg:hidden p-1.5 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 text-xs">
        {effectiveTab === 'asset' && (
          <AssetInspectorPanel
            network={network}
            timestep={timestep}
            allTimesteps={allTimesteps}
            selectedAssets={selectedAssets}
            onSelectAssets={onSelectAssets}
            onUpdateNode={onUpdateNode}
            onUpdateLink={onUpdateLink}
            onUpdateCustomer={onUpdateCustomer}
            onDeleteSelected={onDeleteSelected}
            onBatchUpdateSelected={onBatchUpdateSelected}
            onFetchDemSingle={onFetchDemSingle}
            isFetchingDem={isFetchingDem}
            onZoomToAsset={onZoomToAsset}
            onOpenGraphForAsset={onOpenGraphForAsset}
            onReverseLink={onReverseLink}
            onSplitPipe={onSplitPipe}
            onMergeTwoJunctions={onMergeTwoJunctions}
            onConnectCustomerPoint={onConnectCustomerPoint}
            onDisconnectCustomerPoint={onDisconnectCustomerPoint}
            connectingCustomerId={connectingCustomerId}
            onStartCustomerConnect={onStartCustomerConnect}
            onCancelCustomerConnect={onCancelCustomerConnect}
            onRedrawPipe={onRedrawPipe}
            onReconnectLink={onReconnectLink}
            displayLengthUnit={displayLengthUnit}
            onToggleDisplayLengthUnit={onToggleDisplayLengthUnit}
            elevationSource={elevationSource}
            datumOffsetM={datumOffsetM}
            userDem={userDem}
            onFetchDemNodes={onFetchDemNodes}
            onShowElevationProfile={onShowElevationProfile}
          />
        )}

        {/* Indopanet Map Tab: Simbologi + Map data */}
        {effectiveTab === 'map' && (
          <div className="space-y-4">
            <section className="space-y-3">
              <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {lang === 'id' ? 'Simbologi' : 'Symbology'}
              </h2>

              {/* Ice-Cyan Theme & Symbology Range Scope Bar */}
              <div className="bg-slate-50/80 dark:bg-sky-950/35 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-2 space-y-2">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="sym-theme"
                    className="text-slate-700 dark:text-slate-300 font-medium shrink-0"
                  >
                    {lang === 'id' ? 'Tema' : 'Theme'}
                  </label>
                  <select
                    id="sym-theme"
                    value={activeThemeId}
                    onChange={(e) => onSelectTheme(e.target.value)}
                    className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100"
                  >
                    <option value="new-theme">{lang === 'id' ? 'Tema baru' : 'New theme'}</option>
                    {savedThemes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  {activeThemeId !== 'new-theme' &&
                    savedThemes.some((t) => t.id === activeThemeId) && (
                      <button
                        type="button"
                        data-testid="delete-symbology-theme-btn"
                        onClick={() => onDeleteTheme(activeThemeId)}
                        title={
                          lang === 'id'
                            ? 'Hapus tema tersimpan ini'
                            : 'Delete this saved theme'
                        }
                        aria-label={
                          lang === 'id'
                            ? 'Hapus tema tersimpan'
                            : 'Delete saved theme'
                        }
                        className="p-1 text-rose-500 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => setSaveThemePrompt((v) => !v)}
                    title={lang === 'id' ? 'Simpan tema simbologi' : 'Save theme'}
                    aria-label={lang === 'id' ? 'Simpan tema' : 'Save theme'}
                    className="p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-sky-900/50 rounded shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onClearTheme}
                    title={lang === 'id' ? 'Bersihkan tema' : 'Clear theme'}
                    aria-label={lang === 'id' ? 'Bersihkan tema' : 'Clear theme'}
                    className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300 shrink-0">
                    {lang === 'id' ? 'Skala Rentang' : 'Ramp Scope'}
                  </span>
                  <select
                    aria-label={lang === 'id' ? 'Skala Rentang Simbologi' : 'Symbology Ramp Scope'}
                    value={symScaleScope}
                    onChange={(e) => onChangeSymScaleScope(e.target.value as SymbologyScaleScope)}
                    className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100"
                  >
                    <option value="current-step">
                      {lang === 'id' ? 'Langkah waktu aktif' : 'Active timestep'}
                    </option>
                    <option value="all-steps">
                      {lang === 'id' ? 'Semua langkah waktu (EPS)' : 'All timesteps (EPS)'}
                    </option>
                  </select>
                </div>

                <label className="flex items-center justify-between gap-2 pt-0.5 text-[11px] cursor-pointer select-none">
                  <span className="text-slate-700 dark:text-slate-300">
                    {lang === 'id' ? 'Tampilkan legenda di peta' : 'Show legends on map'}
                  </span>
                  <input
                    type="checkbox"
                    data-testid="toggle-map-legends-checkbox"
                    aria-label={lang === 'id' ? 'Tampilkan legenda di peta' : 'Show legends on map'}
                    checked={showMapLegends}
                    onChange={onToggleShowMapLegends}
                    className="accent-[#0B6E8C] rounded"
                  />
                </label>

                {saveThemePrompt && (
                  <div className="flex items-center gap-1.5 pt-1">
                    <input
                      type="text"
                      value={themeDraftName}
                      onChange={(e) => setThemeDraftName(e.target.value)}
                      placeholder={lang === 'id' ? 'Nama tema...' : 'Theme name...'}
                      className="flex-1 px-2 py-1 text-xs bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (themeDraftName.trim()) {
                          onSaveTheme(themeDraftName.trim());
                          setThemeDraftName('');
                          setSaveThemePrompt(false);
                        }
                      }}
                      className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                    >
                      OK
                    </button>
                  </div>
                )}
              </div>

              {/* Simbologi node */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setSymNodeOpen((v) => !v)}
                  className="w-full flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-2.5"
                >
                  {symNodeOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'id' ? 'Simbologi node' : 'Node symbology'}</span>
                </button>
                {symNodeOpen && (
                  <div className="space-y-2.5 pl-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-24 text-slate-500 leading-tight">
                        {lang === 'id' ? 'Warna berdasarkan' : 'Color by'}
                      </span>
                      <select
                        aria-label={lang === 'id' ? 'Warna node berdasarkan' : 'Node Color by'}
                        value={nodeColorBy}
                        onChange={(e) => onChangeNodeColorBy(e.target.value as NodeColorBy)}
                        className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="pressure">{lang === 'id' ? `Tekanan (${conv.pressureLabel})` : `Pressure (${conv.pressureLabel})`}</option>
                        <option value="head">{lang === 'id' ? `Tinggi Tekan / Head (${activeLenUnit})` : `Hydraulic Head (${activeLenUnit})`}</option>
                        <option value="elevation">{lang === 'id' ? `Elevasi (${activeLenUnit})` : `Elevation (${activeLenUnit})`}</option>
                        <option value="demand">{lang === 'id' ? `Kebutuhan / Demand (${conv.flowLabel})` : `Demand (${conv.flowLabel})`}</option>
                        <option value="actualDemand">{lang === 'id' ? `Kebutuhan Aktual (${conv.flowLabel})` : `Actual Demand (${conv.flowLabel})`}</option>
                        <option value="waterAge">{lang === 'id' ? 'Umur Air (Jam)' : 'Water Age (hr)'}</option>
                        <option value="quality">
                          {lang === 'id' ? 'Kualitas' : 'Quality'} ({network.options.qualityType === 'TRACE' ? '% Trace' : network.options.chemicalName})
                        </option>
                        <option value="none">{lang === 'id' ? 'Seragam' : 'Uniform'}</option>
                      </select>
                    </div>

                    {nodeColorBy !== 'none' ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="w-24 text-slate-500 leading-tight">
                            {lang === 'id' ? 'Rentang' : 'Range'}
                          </span>
                          <select
                            aria-label={lang === 'id' ? 'Mode rentang node' : 'Node Range mode'}
                            value={nodeRangeMode}
                            onChange={(e) => {
                              const nextMode = e.target.value as SymbologyRangeMode;
                              onChangeNodeRangeMode(nextMode);
                              if (nextMode === 'manual' && nodeManualBreaks.length !== nodeClasses - 1) {
                                const seeded = computeClassifiedScale(activeNodeVals, 'equal', nodeRamp, {
                                  classes: nodeClasses,
                                  reversed: nodeReversed,
                                  paletteMode: nodePaletteMode,
                                });
                                onChangeNodeManualBreaks(seeded.breaks.map((b) => Number(b.toPrecision(4))));
                                onChangeNodeManualColors(seeded.colors);
                              }
                            }}
                            className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          >
                            <option value="pretty">{lang === 'id' ? 'Jeda cantik (Pretty)' : 'Pretty breaks'}</option>
                            <option value="quantile">{lang === 'id' ? 'Kuantil (Equal count)' : 'Equal count (Quantiles)'}</option>
                            <option value="equal">{lang === 'id' ? 'Interval sama (Equal)' : 'Equal intervals'}</option>
                            <option value="jenks">{lang === 'id' ? 'Natural Breaks (Jenks)' : 'Natural Breaks (Jenks)'}</option>
                            <option value="manual">{lang === 'id' ? 'Jeda Manual' : 'Manual breaks'}</option>
                            <option value="continuous">{lang === 'id' ? 'Gradasi Berlanjut' : 'Continuous'}</option>
                          </select>
                        </div>

                        {nodeRangeMode !== 'continuous' && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="w-24 text-slate-500 leading-tight">
                              {lang === 'id' ? 'Jumlah kelas' : 'Classes'}
                            </span>
                            <select
                              aria-label={lang === 'id' ? 'Jumlah kelas node' : 'Node Classes'}
                              value={nodeClasses}
                              onChange={(e) => {
                                const c = Number(e.target.value);
                                onChangeNodeClasses(c);
                                if (nodeRangeMode === 'manual') {
                                  const seeded = computeClassifiedScale(activeNodeVals, 'equal', nodeRamp, {
                                    classes: c,
                                    reversed: nodeReversed,
                                    paletteMode: nodePaletteMode,
                                  });
                                  onChangeNodeManualBreaks(seeded.breaks.map((b) => Number(b.toPrecision(4))));
                                  onChangeNodeManualColors(seeded.colors);
                                }
                              }}
                              className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                            >
                              {[3, 4, 5, 6, 7].map((c) => (
                                <option key={c} value={c}>
                                  {c} {lang === 'id' ? 'Kelas' : 'Classes'}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <span className="w-24 text-slate-500 leading-tight">
                            {lang === 'id' ? 'Mode palet' : 'Palette'}
                          </span>
                          <select
                            aria-label={lang === 'id' ? 'Mode palet node' : 'Node Palette Mode'}
                            value={nodePaletteMode}
                            onChange={(e) =>
                              onChangeNodePaletteMode(e.target.value as SymbologyPaletteMode)
                            }
                            className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          >
                            <option value="continuous">{lang === 'id' ? 'Berlanjut (Continuous)' : 'Continuous'}</option>
                            <option value="diverging">{lang === 'id' ? 'Menyimpang (Diverging)' : 'Diverging'}</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between gap-2 relative">
                          <span className="w-24 text-slate-500 leading-tight">
                            {lang === 'id' ? 'Skala Warna' : 'Ramp'}
                          </span>
                          <div className="flex-1 min-w-0 flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={lang === 'id' ? 'Ramp Warna Node' : 'Node Color Ramp'}
                              onClick={() =>
                                setOpenRampPicker((cur) => (cur === 'node' ? null : 'node'))
                              }
                              className={`flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 rounded flex items-center justify-between gap-2 border ${
                                openRampPicker === 'node'
                                  ? 'border-sky-600 ring-1 ring-cyan-500'
                                  : 'border-slate-200 dark:border-slate-700 hover:border-sky-400'
                              }`}
                            >
                              <div className="flex-1 h-4 flex rounded-xs overflow-hidden">
                                {nodePreviewColors.map((hex, i) => (
                                  <span key={`${hex}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
                                ))}
                              </div>
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </button>
                            <button
                              type="button"
                              onClick={onToggleNodeReversed}
                              title={lang === 'id' ? 'Balik urutan warna' : 'Reverse colors'}
                              aria-label={lang === 'id' ? 'Balik warna node' : 'Reverse node colors'}
                              className={`p-1.5 rounded border shrink-0 ${
                                nodeReversed
                                  ? 'bg-sky-100 border-sky-400 text-sky-800 dark:bg-sky-900/60 dark:text-cyan-200'
                                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                              }`}
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {openRampPicker === 'node' && (
                            <div className="absolute right-0 top-9 w-52 max-w-[calc(100vw-4rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-1.5 z-[600] space-y-1">
                              {(Object.keys(COLOR_RAMPS) as ColorRampId[])
                                .filter((rId) => COLOR_RAMPS[rId].kind === nodePaletteMode)
                                .map((rId) => {
                                  const cols = resampleRampColors(rId, nodeClasses, nodeReversed, nodePaletteMode);
                                  return (
                                    <button
                                      key={rId}
                                      type="button"
                                      onClick={() => {
                                        onChangeNodeRamp(rId);
                                        if (nodeRangeMode === 'manual') onChangeNodeManualColors(cols);
                                        setOpenRampPicker(null);
                                      }}
                                      className={`w-full p-1 rounded flex items-center gap-2 hover:bg-slate-100/80 dark:hover:bg-sky-950/40 ${
                                        nodeRamp === rId ? 'ring-1 ring-cyan-500' : ''
                                      }`}
                                    >
                                      <div className="w-full h-4 flex rounded-xs overflow-hidden">
                                        {cols.map((hex, i) => (
                                          <span key={`${hex}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
                                        ))}
                                      </div>
                                    </button>
                                  );
                                })}
                            </div>
                          )}
                        </div>

                        {nodeRangeMode === 'manual' && (
                          <div className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/40 space-y-1.5">
                            <div className="text-[10px] font-semibold text-sky-800 dark:text-cyan-300">
                              {lang === 'id' ? 'Editor Jeda & Warna Manual (Node)' : 'Manual Breaks & Colors (Node)'}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {nodePreviewColors.map((hex, idx) => (
                                <input
                                  key={idx}
                                  type="color"
                                  aria-label={lang === 'id' ? `Warna kelas node ${idx + 1}` : `Node class ${idx + 1} color`}
                                  value={hex}
                                  onChange={(e) => {
                                    const nextCols = [...nodePreviewColors];
                                    nextCols[idx] = e.target.value;
                                    onChangeNodeManualColors(nextCols);
                                  }}
                                  className="w-6 h-5 rounded border border-slate-300 cursor-pointer"
                                />
                              ))}
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              {Array.from({ length: nodeClasses - 1 }, (_, i) => (
                                <label key={i} className="flex items-center gap-1 text-[10px]">
                                  <span className="text-slate-500">B{i + 1}:</span>
                                  <input
                                    type="number"
                                    step="any"
                                    value={nodeManualBreaks[i] ?? (i + 1) * 5}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      if (!Number.isFinite(val)) return;
                                      const nextB = Array.from(
                                        { length: nodeClasses - 1 },
                                        (_, j) => nodeManualBreaks[j] ?? (j + 1) * 5
                                      );
                                      nextB[i] = val;
                                      onChangeNodeManualBreaks(nextB);
                                    }}
                                    className="w-full px-1.5 py-0.5 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="w-24 text-slate-500">
                          {lang === 'id' ? 'Warna standar' : 'Default color'}
                        </span>
                        <input
                          type="color"
                          aria-label={lang === 'id' ? 'Warna standar node' : 'Default node color'}
                          value={defaultNodeColor}
                          onChange={(e) => onChangeDefaultNodeColor(e.target.value)}
                          className="w-16 h-6 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="w-24 text-slate-500 leading-tight">
                        {lang === 'id' ? 'Ukuran' : 'Size'}
                      </span>
                      <select
                        aria-label={lang === 'id' ? 'Skala ukuran node' : 'Node Size scaling'}
                        value={nodeSizeMode}
                        onChange={(e) => onChangeNodeSizeMode(e.target.value as NodeSizeMode)}
                        className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="1-20">1px → 20px</option>
                        <option value="2-14">2px → 14px</option>
                        <option value="4-24">4px → 24px</option>
                        <option value="uniform">{lang === 'id' ? 'Seragam (Standar)' : 'Uniform'}</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="w-24 text-slate-500 leading-tight">
                        {lang === 'id' ? 'Label berdasarkan' : 'Label by'}
                      </span>
                      <select
                        aria-label={lang === 'id' ? 'Label node berdasarkan' : 'Node Label by'}
                        value={nodeLabelBy}
                        onChange={(e) => onChangeNodeLabelBy(e.target.value as NodeLabelBy)}
                        className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="none">{lang === 'id' ? 'Tidak ada' : 'None'}</option>
                        <option value="id">ID</option>
                        <option value="pressure">{lang === 'id' ? `Tekanan (${conv.pressureLabel})` : `Pressure (${conv.pressureLabel})`}</option>
                        <option value="head">Head ({activeLenUnit})</option>
                        <option value="elevation">{lang === 'id' ? `Elevasi (${activeLenUnit})` : `Elevation (${activeLenUnit})`}</option>
                        <option value="demand">{lang === 'id' ? `Kebutuhan (${conv.flowLabel})` : `Demand (${conv.flowLabel})`}</option>
                        <option value="waterAge">{lang === 'id' ? 'Umur Air (Jam)' : 'Water Age (hr)'}</option>
                        <option value="quality">
                          {lang === 'id' ? 'Kualitas' : 'Quality'} ({network.options.qualityType === 'TRACE' ? '% Trace' : network.options.chemicalName})
                        </option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Simbol tautan */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <button
                  type="button"
                  onClick={() => setSymLinkOpen((v) => !v)}
                  className="w-full flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-2.5"
                >
                  {symLinkOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'id' ? 'Simbol tautan' : 'Link symbology'}</span>
                </button>
                {symLinkOpen && (
                  <div className="space-y-2.5 pl-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-24 text-slate-500 leading-tight">
                        {lang === 'id' ? 'Warna berdasarkan' : 'Color by'}
                      </span>
                      <select
                        aria-label={lang === 'id' ? 'Warna tautan berdasarkan' : 'Link Color by'}
                        value={linkColorBy}
                        onChange={(e) => onChangeLinkColorBy(e.target.value as LinkColorBy)}
                        className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="flow">
                          {lang === 'id' ? 'Aliran (abs.)' : 'Flow (abs.)'} ({conv.flowLabel === 'LPS' ? 'l/s' : conv.flowLabel.toLowerCase()})
                        </option>
                        <option value="velocity">{lang === 'id' ? 'Kecepatan' : 'Velocity'} ({conv.velocityLabel})</option>
                        <option value="unitHeadloss">
                          {lang === 'id' ? 'Kehilangan Tekan Unit' : 'Unit Headloss'} ({conv.headlossLabel})
                        </option>
                        <option value="diameter">Diameter ({conv.diamLabel})</option>
                        <option value="roughness">{lang === 'id' ? 'Kekasaran' : 'Roughness'}</option>
                        <option value="status">{lang === 'id' ? 'Status Operasi' : 'Status'}</option>
                        <option value="none">{lang === 'id' ? 'Seragam' : 'Uniform'}</option>
                      </select>
                    </div>

                    {linkColorBy !== 'none' && linkColorBy !== 'status' ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="w-24 text-slate-500 leading-tight">
                            {lang === 'id' ? 'Rentang' : 'Range'}
                          </span>
                          <select
                            aria-label={lang === 'id' ? 'Mode rentang tautan' : 'Link Range mode'}
                            value={linkRangeMode}
                            onChange={(e) => {
                              const nextMode = e.target.value as SymbologyRangeMode;
                              onChangeLinkRangeMode(nextMode);
                              if (nextMode === 'manual' && linkManualBreaks.length !== linkClasses - 1) {
                                const seeded = computeClassifiedScale(activeLinkVals, 'equal', linkRamp, {
                                  classes: linkClasses,
                                  reversed: linkReversed,
                                  paletteMode: linkPaletteMode,
                                });
                                onChangeLinkManualBreaks(seeded.breaks.map((b) => Number(b.toPrecision(4))));
                                onChangeLinkManualColors(seeded.colors);
                              }
                            }}
                            className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          >
                            <option value="quantile">{lang === 'id' ? 'Kuantil (Equal count)' : 'Equal count (Quantiles)'}</option>
                            <option value="pretty">{lang === 'id' ? 'Jeda cantik (Pretty)' : 'Pretty breaks'}</option>
                            <option value="equal">{lang === 'id' ? 'Interval sama (Equal)' : 'Equal intervals'}</option>
                            <option value="jenks">{lang === 'id' ? 'Natural Breaks (Jenks)' : 'Natural Breaks (Jenks)'}</option>
                            <option value="manual">{lang === 'id' ? 'Jeda Manual' : 'Manual breaks'}</option>
                            <option value="continuous">{lang === 'id' ? 'Gradasi Berlanjut' : 'Continuous'}</option>
                          </select>
                        </div>

                        {linkRangeMode !== 'continuous' && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="w-24 text-slate-500 leading-tight">
                              {lang === 'id' ? 'Jumlah kelas' : 'Classes'}
                            </span>
                            <select
                              aria-label={lang === 'id' ? 'Jumlah kelas tautan' : 'Link Classes'}
                              value={linkClasses}
                              onChange={(e) => {
                                const c = Number(e.target.value);
                                onChangeLinkClasses(c);
                                if (linkRangeMode === 'manual') {
                                  const seeded = computeClassifiedScale(activeLinkVals, 'equal', linkRamp, {
                                    classes: c,
                                    reversed: linkReversed,
                                    paletteMode: linkPaletteMode,
                                  });
                                  onChangeLinkManualBreaks(seeded.breaks.map((b) => Number(b.toPrecision(4))));
                                  onChangeLinkManualColors(seeded.colors);
                                }
                              }}
                              className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                            >
                              {[3, 4, 5, 6, 7].map((c) => (
                                <option key={c} value={c}>
                                  {c} {lang === 'id' ? 'Kelas' : 'Classes'}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <span className="w-24 text-slate-500 leading-tight">
                            {lang === 'id' ? 'Mode palet' : 'Palette'}
                          </span>
                          <select
                            aria-label={lang === 'id' ? 'Mode palet tautan' : 'Link Palette Mode'}
                            value={linkPaletteMode}
                            onChange={(e) =>
                              onChangeLinkPaletteMode(e.target.value as SymbologyPaletteMode)
                            }
                            className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          >
                            <option value="continuous">{lang === 'id' ? 'Berlanjut (Continuous)' : 'Continuous'}</option>
                            <option value="diverging">{lang === 'id' ? 'Menyimpang (Diverging)' : 'Diverging'}</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between gap-2 relative">
                          <span className="w-24 text-slate-500 leading-tight">
                            {lang === 'id' ? 'Skala Warna' : 'Ramp'}
                          </span>
                          <div className="flex-1 min-w-0 flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={lang === 'id' ? 'Ramp Warna Link' : 'Link Color Ramp'}
                              onClick={() =>
                                setOpenRampPicker((cur) => (cur === 'link' ? null : 'link'))
                              }
                              className={`flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 rounded flex items-center justify-between gap-2 border ${
                                openRampPicker === 'link'
                                  ? 'border-sky-600 ring-1 ring-cyan-500'
                                  : 'border-slate-200 dark:border-slate-700 hover:border-sky-400'
                              }`}
                            >
                              <div className="flex-1 h-4 flex rounded-xs overflow-hidden">
                                {linkPreviewColors.map((hex, i) => (
                                  <span key={`${hex}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
                                ))}
                              </div>
                              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            </button>
                            <button
                              type="button"
                              onClick={onToggleLinkReversed}
                              title={lang === 'id' ? 'Balik urutan warna' : 'Reverse colors'}
                              aria-label={lang === 'id' ? 'Balik warna link' : 'Reverse link colors'}
                              className={`p-1.5 rounded border shrink-0 ${
                                linkReversed
                                  ? 'bg-sky-100 border-sky-400 text-sky-800 dark:bg-sky-900/60 dark:text-cyan-200'
                                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                              }`}
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {openRampPicker === 'link' && (
                            <div className="absolute right-0 top-9 w-52 max-w-[calc(100vw-4rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-1.5 z-[600] space-y-1">
                              {(Object.keys(COLOR_RAMPS) as ColorRampId[])
                                .filter((rId) => COLOR_RAMPS[rId].kind === linkPaletteMode)
                                .map((rId) => {
                                  const cols = resampleRampColors(rId, linkClasses, linkReversed, linkPaletteMode);
                                  return (
                                    <button
                                      key={rId}
                                      type="button"
                                      onClick={() => {
                                        onChangeLinkRamp(rId);
                                        if (linkRangeMode === 'manual') onChangeLinkManualColors(cols);
                                        setOpenRampPicker(null);
                                      }}
                                      className={`w-full p-1 rounded flex items-center gap-2 hover:bg-slate-100/80 dark:hover:bg-sky-950/40 ${
                                        linkRamp === rId ? 'ring-1 ring-cyan-500' : ''
                                      }`}
                                    >
                                      <div className="w-full h-4 flex rounded-xs overflow-hidden">
                                        {cols.map((hex, i) => (
                                          <span key={`${hex}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
                                        ))}
                                      </div>
                                    </button>
                                  );
                                })}
                            </div>
                          )}
                        </div>

                        {linkRangeMode === 'manual' && (
                          <div className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/40 space-y-1.5">
                            <div className="text-[10px] font-semibold text-sky-800 dark:text-cyan-300">
                              {lang === 'id' ? 'Editor Jeda & Warna Manual (Link)' : 'Manual Breaks & Colors (Link)'}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {linkPreviewColors.map((hex, idx) => (
                                <input
                                  key={idx}
                                  type="color"
                                  aria-label={lang === 'id' ? `Warna kelas tautan ${idx + 1}` : `Link class ${idx + 1} color`}
                                  value={hex}
                                  onChange={(e) => {
                                    const nextCols = [...linkPreviewColors];
                                    nextCols[idx] = e.target.value;
                                    onChangeLinkManualColors(nextCols);
                                  }}
                                  className="w-6 h-5 rounded border border-slate-300 cursor-pointer"
                                />
                              ))}
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              {Array.from({ length: linkClasses - 1 }, (_, i) => (
                                <label key={i} className="flex items-center gap-1 text-[10px]">
                                  <span className="text-slate-500">B{i + 1}:</span>
                                  <input
                                    type="number"
                                    step="any"
                                    value={linkManualBreaks[i] ?? (i + 1) * 2}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      if (!Number.isFinite(val)) return;
                                      const nextB = Array.from(
                                        { length: linkClasses - 1 },
                                        (_, j) => linkManualBreaks[j] ?? (j + 1) * 2
                                      );
                                      nextB[i] = val;
                                      onChangeLinkManualBreaks(nextB);
                                    }}
                                    className="w-full px-1.5 py-0.5 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : linkColorBy === 'none' ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="w-24 text-slate-500">
                          {lang === 'id' ? 'Warna standar' : 'Default color'}
                        </span>
                        <input
                          type="color"
                          aria-label={lang === 'id' ? 'Warna standar link' : 'Default link color'}
                          value={defaultLinkColor}
                          onChange={(e) => onChangeDefaultLinkColor(e.target.value)}
                          className="w-16 h-6 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                        />
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2">
                      <span className="w-24 text-slate-500 leading-tight">
                        {lang === 'id' ? 'Label berdasarkan' : 'Label by'}
                      </span>
                      <select
                        aria-label={lang === 'id' ? 'Label tautan berdasarkan' : 'Link Label by'}
                        value={linkLabelBy}
                        onChange={(e) => onChangeLinkLabelBy(e.target.value as LinkLabelBy)}
                        className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="none">{lang === 'id' ? 'Tidak ada' : 'None'}</option>
                        <option value="id">ID</option>
                        <option value="flow">{lang === 'id' ? 'Aliran' : 'Flow'} ({conv.flowLabel === 'LPS' ? 'l/s' : conv.flowLabel.toLowerCase()})</option>
                        <option value="velocity">{lang === 'id' ? 'Kecepatan' : 'Velocity'} ({conv.velocityLabel})</option>
                        <option value="unitHeadloss">
                          {lang === 'id' ? 'Kehilangan Tekan Unit' : 'Unit Headloss'} ({conv.headlossLabel})
                        </option>
                        <option value="diameter">Diameter ({conv.diamLabel})</option>
                        <option value="length">{lang === 'id' ? 'Panjang' : 'Length'} ({activeLenUnit})</option>
                        <option value="roughness">{lang === 'id' ? 'Kekasaran' : 'Roughness'}</option>
                        <option value="status">Status</option>
                      </select>
                    </div>

                    <label className="flex items-center justify-between pt-0.5 cursor-pointer">
                      <span className="text-slate-500">
                        {lang === 'id' ? 'Panah aliran (Flow arrows)' : 'Flow arrows'}
                      </span>
                      <input
                        type="checkbox"
                        checked={showFlowArrows}
                        onChange={onToggleShowFlowArrows}
                        className="accent-sky-600 rounded"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Simbologi zona */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <button
                  type="button"
                  onClick={() => setSymZoneOpen((v) => !v)}
                  className="w-full flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-2"
                >
                  {symZoneOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'id' ? 'Simbologi zona' : 'Zone symbology'}</span>
                </button>
                {symZoneOpen && (
                  <div className="space-y-2 pl-2">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="w-24 text-slate-500">
                        {lang === 'id' ? 'Terlihat' : 'Visible'}
                      </span>
                      <div className="flex-1 flex items-center">
                        <input
                          type="checkbox"
                          aria-label={lang === 'id' ? 'Zona terlihat' : 'Zones visible'}
                          checked={showZones}
                          onChange={onToggleShowZones}
                          className="accent-sky-600 rounded"
                        />
                      </div>
                    </label>

                    <div className="flex items-center justify-between gap-2">
                      <span className="w-24 text-slate-500 leading-tight">
                        {lang === 'id' ? 'Warna berdasarkan' : 'Color by'}
                      </span>
                      <select
                        aria-label={lang === 'id' ? 'Warna zona berdasarkan' : 'Zone Color by'}
                        value={zoneColorBy}
                        onChange={(e) => onChangeZoneColorBy(e.target.value)}
                        className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="label">Label</option>
                        <option value="none">{lang === 'id' ? 'Tidak ada' : 'None'}</option>
                        {zoneAttrKeys.map((attr) => (
                          <option key={attr} value={attr}>
                            {attr}
                          </option>
                        ))}
                      </select>
                    </div>

                    {zoneColorBy !== 'none' ? (
                      <div className="flex items-center justify-between gap-2 relative">
                        <span className="w-24 text-slate-500 leading-tight">
                          {lang === 'id' ? 'Palet' : 'Palette'}
                        </span>
                        <button
                          type="button"
                          aria-label={lang === 'id' ? 'Palet warna zona' : 'Zone palette'}
                          onClick={() =>
                            setOpenRampPicker((cur) => (cur === 'zone' ? null : 'zone'))
                          }
                          className={`flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 rounded flex items-center justify-between gap-2 border ${
                            openRampPicker === 'zone'
                              ? 'border-sky-600 ring-1 ring-cyan-500'
                              : 'border-slate-200 dark:border-slate-700 hover:border-sky-400'
                          }`}
                        >
                          <div className="flex-1 h-4 flex rounded-xs overflow-hidden">
                            {activeZonePaletteColors.map((hex, i) => (
                              <span key={`${hex}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
                            ))}
                          </div>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </button>

                        {openRampPicker === 'zone' && (
                          <div className="absolute right-0 top-9 w-52 max-w-[calc(100vw-4rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl p-1.5 z-[600] space-y-1">
                            {(Object.keys(ZONE_PALETTES) as ZonePaletteId[]).map((pId) => {
                              const def = ZONE_PALETTES[pId];
                              return (
                                <button
                                  key={pId}
                                  type="button"
                                  title={lang === 'id' ? def.nameId : def.nameEn}
                                  onClick={() => {
                                    onChangeZonePalette(pId);
                                    setOpenRampPicker(null);
                                  }}
                                  className={`w-full p-1 rounded flex flex-col gap-0.5 hover:bg-slate-100/80 dark:hover:bg-sky-950/40 ${
                                    zonePalette === pId ? 'ring-1 ring-cyan-500' : ''
                                  }`}
                                >
                                  <div className="w-full h-4 flex rounded-xs overflow-hidden">
                                    {def.colors.map((hex, i) => (
                                      <span
                                        key={`${hex}-${i}`}
                                        className="flex-1"
                                        style={{ backgroundColor: hex }}
                                      />
                                    ))}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="w-24 text-slate-500">
                          {lang === 'id' ? 'Warna standar' : 'Default color'}
                        </span>
                        <input
                          type="color"
                          aria-label={lang === 'id' ? 'Warna standar zona' : 'Default zone color'}
                          value={defaultZoneColor}
                          onChange={(e) => onChangeDefaultZoneColor(e.target.value)}
                          className="w-16 h-6 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="w-24 text-slate-500 leading-tight">
                        {lang === 'id' ? 'Label berdasarkan' : 'Label by'}
                      </span>
                      <select
                        aria-label={lang === 'id' ? 'Label zona berdasarkan' : 'Zone Label by'}
                        value={zoneLabelBy}
                        onChange={(e) => onChangeZoneLabelBy(e.target.value)}
                        className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="none">{lang === 'id' ? 'Tidak ada' : 'None'}</option>
                        <option value="label">Label</option>
                        {zoneAttrKeys.map((attr) => (
                          <option key={attr} value={attr}>
                            {attr}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Titik pelanggan */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <button
                  type="button"
                  onClick={() => setSymCustomerOpen((v) => !v)}
                  className="w-full flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-2"
                >
                  {symCustomerOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'id' ? 'Titik pelanggan' : 'Customer points'}</span>
                </button>
                {symCustomerOpen && (
                  <div className="space-y-2 pl-2">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="w-24 text-slate-500">
                        {lang === 'id' ? 'Terlihat' : 'Visible'}
                      </span>
                      <div className="flex-1 flex items-center">
                        <input
                          type="checkbox"
                          aria-label={lang === 'id' ? 'Titik pelanggan terlihat' : 'Customer points visible'}
                          checked={showCustomerPoints}
                          onChange={onToggleShowCustomerPoints}
                          className="accent-sky-600 rounded"
                        />
                      </div>
                    </label>
                  </div>
                )}
              </div>
              {/* Heatmap & Kontur (IDW) */}
              {heatmapConfig && onChangeHeatmapConfig && (
                <div
                  data-testid="symbology-heatmap-section"
                  className="border-t border-slate-100 dark:border-slate-800 pt-2.5"
                >
                  <button
                    type="button"
                    data-testid="heatmap-section-toggle"
                    onClick={() => setSymHeatmapOpen((v) => !v)}
                    className="w-full flex items-center justify-between gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-2"
                  >
                    <span className="flex items-center gap-1.5">
                      {symHeatmapOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      <span>{lang === 'id' ? 'Heatmap & Kontur (IDW)' : 'Heatmap & Contours (IDW)'}</span>
                    </span>
                    {heatmapConfig.enabled && (
                      <span className="text-[10px] font-mono font-normal text-sky-700 dark:text-cyan-300">
                        {lang === 'id' ? 'Aktif' : 'On'}
                      </span>
                    )}
                  </button>
                  {symHeatmapOpen && (
                    <div className="space-y-2 pl-2">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="w-24 text-slate-500">
                          {lang === 'id' ? 'Aktifkan' : 'Enabled'}
                        </span>
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="checkbox"
                            data-testid="heatmap-toggle-checkbox"
                            aria-label={lang === 'id' ? 'Aktifkan heatmap kontur IDW' : 'Enable IDW contour heatmap'}
                            checked={heatmapConfig.enabled}
                            onChange={(e) =>
                              onChangeHeatmapConfig({
                                ...heatmapConfig,
                                enabled: e.target.checked,
                              })
                            }
                            className="accent-sky-600 rounded"
                          />
                          <span className="text-[11px] text-slate-600 dark:text-slate-400">
                            {lang === 'id' ? 'Raster interpolasi' : 'Interpolated raster'}
                          </span>
                        </div>
                      </label>

                      <div className="flex items-center justify-between gap-2">
                        <span className="w-24 text-slate-500">
                          {lang === 'id' ? 'Metrik' : 'Metric'}
                        </span>
                        <select
                          data-testid="heatmap-metric-select"
                          aria-label={lang === 'id' ? 'Metrik heatmap' : 'Heatmap metric'}
                          value={heatmapConfig.metric}
                          onChange={(e) => {
                            const nextMetric = e.target.value as HeatmapMetric;
                            onChangeHeatmapConfig({
                              ...heatmapConfig,
                              metric: nextMetric,
                              rampId: getDefaultRampForMetric(nextMetric),
                            });
                          }}
                          className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[11px]"
                        >
                          <option value="pressure">{lang === 'id' ? 'Tekanan' : 'Pressure'}</option>
                          <option value="head">{lang === 'id' ? 'Head Hidrolik' : 'Hydraulic Head'}</option>
                          <option value="elevation">{lang === 'id' ? 'Elevasi' : 'Elevation'}</option>
                          <option value="waterAge">{lang === 'id' ? 'Umur Air' : 'Water Age'}</option>
                          <option value="deltaPressure" disabled={!heatmapDeltaReport}>
                            {lang === 'id'
                              ? heatmapDeltaReport
                                ? 'Δ Tekanan (Skenario)'
                                : 'Δ Tekanan (pilih di Skenario)'
                              : heatmapDeltaReport
                                ? 'Δ Pressure (Scenario)'
                                : 'Δ Pressure (pick in Scenarios)'}
                          </option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="w-24 text-slate-500">
                          {lang === 'id' ? 'Palet warna' : 'Color ramp'}
                        </span>
                        <select
                          aria-label={lang === 'id' ? 'Palet warna heatmap' : 'Heatmap color ramp'}
                          value={heatmapConfig.rampId}
                          onChange={(e) =>
                            onChangeHeatmapConfig({
                              ...heatmapConfig,
                              rampId: e.target.value as ColorRampId,
                            })
                          }
                          className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[11px]"
                        >
                          <option value="epanet-jet">EPANET Classic</option>
                          <option value="viridis">Viridis</option>
                          <option value="plasma">Plasma</option>
                          <option value="yl-gn-bu">Yellow – Navy</option>
                          <option value="amber-crimson">Amber – Crimson</option>
                          <option value="diverging-rd-bu">Red – Blue (Δ)</option>
                        </select>
                      </div>

                      <div
                        className="h-2.5 w-full rounded border border-slate-200 dark:border-slate-700"
                        style={{
                          background: `linear-gradient(90deg, ${(
                            COLOR_RAMPS[heatmapConfig.rampId]?.colors ?? COLOR_RAMPS['epanet-jet'].colors
                          ).join(', ')})`,
                        }}
                      />

                      <div className="flex items-center justify-between gap-2">
                        <span className="w-24 text-slate-500">
                          {lang === 'id' ? 'Transparansi' : 'Opacity'}
                        </span>
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="range"
                            min={0.15}
                            max={0.9}
                            step={0.05}
                            value={heatmapConfig.opacity}
                            onChange={(e) =>
                              onChangeHeatmapConfig({
                                ...heatmapConfig,
                                opacity: Number(e.target.value),
                              })
                            }
                            className="flex-1 accent-sky-600"
                          />
                          <span className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-300 w-8 text-right">
                            {Math.round(heatmapConfig.opacity * 100)}%
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="w-24 text-slate-500 leading-tight">
                          {lang === 'id' ? 'Radius IDW' : 'IDW Radius'}
                        </span>
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="range"
                            min={0.2}
                            max={0.95}
                            step={0.05}
                            value={heatmapConfig.influenceRadiusFactor}
                            onChange={(e) =>
                              onChangeHeatmapConfig({
                                ...heatmapConfig,
                                influenceRadiusFactor: Number(e.target.value),
                              })
                            }
                            className="flex-1 accent-sky-600"
                          />
                          <span className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-300 w-8 text-right">
                            {Math.round(heatmapConfig.influenceRadiusFactor * 100)}%
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 dark:text-slate-300">
                          <input
                            type="checkbox"
                            data-testid="heatmap-contours-checkbox"
                            checked={heatmapConfig.showContours}
                            onChange={(e) =>
                              onChangeHeatmapConfig({
                                ...heatmapConfig,
                                showContours: e.target.checked,
                              })
                            }
                            className="accent-sky-600 rounded"
                          />
                          <span className="text-[11px]">
                            {lang === 'id' ? 'Garis kontur' : 'Contour lines'}
                          </span>
                        </label>
                        <select
                          aria-label={lang === 'id' ? 'Jumlah interval kontur' : 'Contour interval count'}
                          value={heatmapConfig.contourBands}
                          disabled={!heatmapConfig.showContours}
                          onChange={(e) =>
                            onChangeHeatmapConfig({
                              ...heatmapConfig,
                              contourBands: Number(e.target.value),
                            })
                          }
                          className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[10.5px] font-mono disabled:opacity-50"
                        >
                          {[5, 8, 10, 12].map((b) => (
                            <option key={b} value={b}>
                              {b} {lang === 'id' ? 'band' : 'bands'}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {lang === 'id' ? 'Satuan' : 'Unit'}:{' '}
                        <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                          {getHeatmapMetricUnit(heatmapConfig.metric, network)}
                        </span>
                        {heatmapConfig.metric === 'pressure' &&
                          (lang === 'id' ? ' · hanya junction' : ' · junctions only')}
                      </div>

                      {heatmapDeltaReport && (
                        <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-sky-950/40 text-[10.5px]">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              ΔP: {heatmapDeltaReport.scenarioName}
                            </div>
                            <div className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                              {heatmapDeltaReport.minDelta.toFixed(1)} ..{' '}
                              {heatmapDeltaReport.maxDelta > 0
                                ? `+${heatmapDeltaReport.maxDelta.toFixed(1)}`
                                : heatmapDeltaReport.maxDelta.toFixed(1)}{' '}
                              {heatmapDeltaReport.pressureUnit}
                            </div>
                          </div>
                          {onClearHeatmapDelta && (
                            <button
                              type="button"
                              onClick={onClearHeatmapDelta}
                              className="text-[10px] text-sky-700 dark:text-cyan-300 hover:underline shrink-0"
                            >
                              {lang === 'id' ? 'Tutup' : 'Clear'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Compact Hydraulic Asset Symbol Legend */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  {lang === 'id' ? 'Legenda Simbol Aset' : 'Asset Symbol Legend'}
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {(
                    [
                      { key: 'junction' as HydraulicSymbolType, label: 'Junction' },
                      { key: 'reservoir' as HydraulicSymbolType, label: 'Reservoir' },
                      { key: 'tank' as HydraulicSymbolType, label: lang === 'id' ? 'Tangki' : 'Tank' },
                      { key: 'pipe' as HydraulicSymbolType, label: lang === 'id' ? 'Pipa' : 'Pipe' },
                      { key: 'pump' as HydraulicSymbolType, label: lang === 'id' ? 'Pompa' : 'Pump' },
                      { key: 'valve' as HydraulicSymbolType, label: lang === 'id' ? 'Katup' : 'Valve' },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center gap-1.5 px-2 py-1 rounded border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300"
                    >
                      <HydraulicAssetIcon
                        assetType={item.key}
                        className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0"
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Map Data Section */}
            <section className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4">
              <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {lang === 'id' ? 'Data Peta & Topografi' : 'Map data'}
              </h2>

              {/* Elevations (Global DTM + Sync) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setElevOpen((v) => !v)}
                    className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 hover:text-[#0B6E8C] dark:hover:text-cyan-300"
                  >
                    {elevOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    <span>{lang === 'id' ? 'Elevasi (DEM)' : 'Elevations'}</span>
                  </button>
                </div>
                {elevOpen && (
                  <div className="pl-2 space-y-2">
                    <div ref={demDropdownRef} className="relative">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[11px] text-slate-500">
                          {lang === 'id' ? 'Sumber DEM Elevasi' : 'DEM Elevation Source'}
                        </label>
                        <button
                          type="button"
                          disabled={isFetchingDem}
                          onClick={() => {
                            triggerSpin('dem');
                            onFetchDemAll();
                          }}
                          title={
                            lang === 'id'
                              ? 'Sinkronkan elevasi node dengan DEM terpilih'
                              : 'Sync node elevations with selected DEM'
                          }
                          aria-label={lang === 'id' ? 'Sinkronkan Elevasi (DEM)' : 'Sync Elevations (DEM)'}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border border-[#0B6E8C]/35 dark:border-cyan-500/45 bg-[#0B6E8C]/8 hover:bg-[#0B6E8C]/15 dark:bg-cyan-500/12 dark:hover:bg-cyan-500/20 text-[10px] font-semibold text-[#0B6E8C] dark:text-cyan-300 disabled:opacity-50 shrink-0 transition-colors"
                        >
                          <RefreshCw className={`w-3 h-3 ${isFetchingDem || isSpinning('dem') ? 'animate-spin' : ''}`} />
                          <span>
                            {isFetchingDem
                              ? lang === 'id'
                                ? 'Menyinkron...'
                                : 'Syncing...'
                              : lang === 'id'
                                ? 'Sinkron'
                                : 'Sync'}
                          </span>
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={demDropdownOpen}
                        aria-label={lang === 'id' ? 'Sumber DEM Elevasi' : 'DEM Elevation Source'}
                        onClick={() => setDemDropdownOpen((v) => !v)}
                        className={`w-full px-2 py-1.5 bg-slate-50/80 dark:bg-slate-800 border rounded text-[11px] flex items-center justify-between gap-1.5 text-left transition-colors ${
                          demDropdownOpen
                            ? 'border-sky-500 ring-1 ring-sky-400/50'
                            : 'border-slate-200 dark:border-slate-700 hover:border-sky-400'
                        }`}
                      >
                        <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                          {activeDemSource?.label}
                          {activeDemSource?.id === 'user-dem' && userDem?.fileName
                            ? ` (${userDem.fileName})`
                            : ''}
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform ${
                            demDropdownOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {demDropdownOpen && (
                        <div
                          role="listbox"
                          aria-label={
                            lang === 'id' ? 'Daftar Sumber DEM Elevasi' : 'DEM Elevation Source List'
                          }
                          className="ipn-popover-enter absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md shadow-xl z-[620] overflow-hidden"
                        >
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {visibleDemSources.map((src) => {
                              const isSelected = src.id === elevationSource;
                              const isLastRemaining = visibleDemSources.length <= 1;
                              return (
                                <div
                                  key={src.id}
                                  className={`flex items-center justify-between gap-1 pr-1 transition-colors ${
                                    isSelected
                                      ? 'bg-sky-600 text-white'
                                      : 'hover:bg-slate-100/80 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onClick={() => {
                                      onChangeElevationSource(src.id);
                                      setDemDropdownOpen(false);
                                    }}
                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-left text-[11px] leading-snug"
                                  >
                                    <div className="truncate font-medium">{src.label}</div>
                                    {src.id === 'user-dem' && userDem?.fileName && (
                                      <div
                                        className={`text-[10px] truncate ${
                                          isSelected ? 'text-sky-100' : 'text-sky-700 dark:text-cyan-300'
                                        }`}
                                      >
                                        {userDem.fileName}
                                      </div>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isLastRemaining}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeleteDemSource?.(src.id);
                                    }}
                                    title={
                                      isLastRemaining
                                        ? lang === 'id'
                                          ? 'Minimal 1 sumber DEM harus tersisa'
                                          : 'At least 1 DEM source must remain'
                                        : lang === 'id'
                                          ? 'Hapus DEM dari daftar'
                                          : 'Delete DEM from list'
                                    }
                                    aria-label={
                                      lang === 'id'
                                        ? `Hapus DEM ${src.label}`
                                        : `Delete DEM ${src.label}`
                                    }
                                    className={`p-1 rounded shrink-0 transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
                                      isSelected
                                        ? 'text-white/90 hover:text-white hover:bg-red-500/80'
                                        : 'text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/60'
                                    }`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                          {visibleDemSources.length < ELEVATION_SOURCES.length &&
                            onRestoreDemSources && (
                              <button
                                type="button"
                                onClick={() => {
                                  onRestoreDemSources();
                                }}
                                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[10px] font-medium text-sky-700 dark:text-cyan-300 bg-slate-50/80 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-800 border-t border-slate-200 dark:border-slate-700"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>
                                  {lang === 'id'
                                    ? 'Pulihkan semua sumber DEM'
                                    : 'Restore all DEM sources'}
                                </span>
                              </button>
                            )}
                        </div>
                      )}

                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {activeDemSource?.description}
                      </div>
                    </div>

                    <input
                      ref={demInputRef}
                      type="file"
                      accept=".asc,.grd,.xyz,.csv,.tif,.tiff"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onUploadUserDemFile(f);
                        e.target.value = '';
                      }}
                    />

                    <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold text-sky-800 dark:text-cyan-300">
                          {lang === 'id' ? 'DEM Pengguna (.asc/.xyz/.csv/.tif)' : 'User DEM (.asc/.xyz/.csv/.tif)'}
                        </span>
                        {userDem && (
                          <button
                            type="button"
                            onClick={onClearUserDem}
                            className="text-[10px] text-red-600 hover:underline"
                          >
                            {lang === 'id' ? 'Hapus' : 'Clear'}
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => demInputRef.current?.click()}
                        className="w-full flex items-center justify-center gap-1 py-1.5 border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-900 hover:bg-slate-100/80 rounded text-[11px] font-medium text-sky-800 dark:text-cyan-300"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {userDem?.fileName
                            ? userDem.fileName
                            : lang === 'id'
                              ? 'Unggah Berkas DEM Lokal'
                              : 'Upload Local DEM File'}
                        </span>
                      </button>
                      {userDem && (
                        <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px]">
                          <label className="flex items-center justify-between gap-1">
                            <span className="text-slate-500">{lang === 'id' ? 'Satuan' : 'Unit'}</span>
                            <select
                              value={userDem.unit}
                              onChange={(e) =>
                                onUpdateUserDem({ unit: e.target.value as ElevationUnit })
                              }
                              className="px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                            >
                              <option value="m">m</option>
                              <option value="ft">ft</option>
                            </select>
                          </label>
                          <label className="flex items-center justify-between gap-1">
                            <span className="text-slate-500">Offset (m)</span>
                            <input
                              type="number"
                              step="0.5"
                              value={userDem.offsetM}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val)) onUpdateUserDem({ offsetM: val });
                              }}
                              className="w-14 px-1 py-0.5 text-right font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500">
                        {lang === 'id' ? 'Satuan Elevasi / Panjang' : 'Elevation / Length Unit'}
                      </span>
                      <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-800">
                        {(['m', 'ft'] as const).map((u) => {
                          const activeUnit = displayLengthUnit ?? (conv.isSI ? 'm' : 'ft');
                          return (
                            <button
                              key={u}
                              type="button"
                              onClick={() => {
                                if (activeUnit !== u) onToggleDisplayLengthUnit?.();
                              }}
                              className={`px-2 py-0.5 text-[10px] font-mono font-semibold transition-colors ${
                                activeUnit === u
                                  ? 'bg-sky-600 text-white'
                                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                              }`}
                            >
                              {u}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500">Offset Datum (m)</span>
                      <input
                        type="number"
                        step="0.5"
                        value={datumOffsetM}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val)) onChangeDatumOffsetM(val);
                        }}
                        className="w-20 px-2 py-1 text-right font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                    </div>
                    <label className="flex items-center justify-between gap-2 text-[11px] cursor-pointer">
                      <span className="text-slate-600 dark:text-slate-300">
                        {lang === 'id' ? 'Auto-elevasi DEM saat tambah node' : 'Auto-DEM elevation on new node'}
                      </span>
                      <input
                        type="checkbox"
                        checked={autoSrtmElevation}
                        onChange={onToggleAutoSrtmElevation}
                        className="accent-sky-600 rounded"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={isFetchingDem}
                      onClick={onFetchDemAll}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-medium rounded disabled:opacity-50"
                    >
                      <Mountain className="w-3.5 h-3.5" />
                      <span>
                        {isFetchingDem
                          ? lang === 'id'
                            ? 'Mengambil DEM...'
                            : 'Syncing DEM...'
                          : lang === 'id'
                            ? 'Sinkronkan Elevasi DEM Semua Node'
                            : 'Sync DEM Elevation for All Nodes'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Layers */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
                <button
                  type="button"
                  onClick={() => setLayersOpen((v) => !v)}
                  className="w-full flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-2"
                >
                  {layersOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>{lang === 'id' ? 'Lapisan Peta (Layers)' : 'Layers'}</span>
                </button>
                {layersOpen && (
                  <div className="pl-2 space-y-2.5">
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <select
                        aria-label={lang === 'id' ? 'Lapisan peta dasar' : 'Basemap layer'}
                        value={basemap}
                        onChange={(e) => onChangeBasemap(e.target.value as BasemapStyle)}
                        className="flex-1 min-w-0 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="carto-light">{lang === 'id' ? 'Monokrom (Terang)' : 'Monochrome (Light)'}</option>
                        <option value="osm">OpenStreetMap</option>
                        <option value="carto-dark">{lang === 'id' ? 'Kanvas Gelap' : 'Dark Canvas'}</option>
                        <option value="satellite">{lang === 'id' ? 'Citra Satelit' : 'Satellite Imagery'}</option>
                        <option value="satellite-hybrid">{lang === 'id' ? 'Satelit Hibrida' : 'Satellite Hybrid'}</option>
                        <option value="topo">{lang === 'id' ? 'Topografi' : 'Topography'}</option>
                        <option value="cad-grid">{lang === 'id' ? 'Grid CAD Kosong' : 'CAD Blank Grid'}</option>
                      </select>
                      <button
                        type="button"
                        onClick={onToggleBasemapVisible}
                        aria-label={lang === 'id' ? 'Tampilkan/sembunyikan peta dasar' : 'Toggle visibility'}
                        className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded border border-slate-200 dark:border-slate-700"
                      >
                        {basemapVisible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <input
                      ref={geoInputRef}
                      type="file"
                      accept=".geojson,.json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onImportGeoJsonFile(f);
                        e.target.value = '';
                      }}
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => geoInputRef.current?.click()}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800 rounded font-medium text-sky-800 dark:text-cyan-300"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === 'id' ? 'Tambah GeoJSON Kustom' : 'Add custom GeoJSON'}</span>
                      </button>
                      {hasGeoOverlay && (
                        <button
                          type="button"
                          onClick={onClearGeoOverlay}
                          className="px-2 py-1.5 text-red-600 border border-red-200 rounded hover:bg-red-50"
                        >
                          {lang === 'id' ? 'Hapus' : 'Clear'}
                        </button>
                      )}
                    </div>

                    {/* Custom XYZ Tile Layer Form */}
                    <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-1.5">
                      <div className="text-[10px] font-semibold text-sky-800 dark:text-cyan-300">
                        {lang === 'id' ? 'Tambah Layer XYZ Tile Kustom' : 'Add Custom XYZ Tile Layer'}
                      </div>
                      <input
                        type="text"
                        value={newXyzName}
                        onChange={(e) => setNewXyzName(e.target.value)}
                        placeholder={lang === 'id' ? 'Nama layer' : 'Layer name'}
                        className="w-full px-2 py-1 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                      />
                      <div className="flex gap-1">
                        <input
                          type="text"
                          value={newXyzUrl}
                          onChange={(e) => setNewXyzUrl(e.target.value)}
                          placeholder="https://tile.opentopomap.org/{z}/{x}/{y}.png"
                          className="flex-1 min-w-0 px-2 py-1 text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newXyzUrl.trim()) return;
                            onAddCustomXyzLayer(newXyzName.trim() || 'Layer XYZ', newXyzUrl.trim());
                            setNewXyzUrl('');
                          }}
                          aria-label={lang === 'id' ? 'Tambah XYZ Layer' : 'Add XYZ Layer'}
                          className="px-2 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {customMapLayers.length > 0 && (
                      <div className="space-y-1">
                        {customMapLayers.map((lyr) => (
                          <div
                            key={lyr.id}
                            className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0">
                              <div className="font-medium truncate">{lyr.name}</div>
                              <div className="text-[10px] text-slate-500 font-mono uppercase">{lyr.kind}</div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onToggleCustomLayer(lyr.id)}
                                aria-label={
                                  lang === 'id'
                                    ? `Tampilkan/sembunyikan layer ${lyr.name}`
                                    : `Toggle layer ${lyr.name}`
                                }
                                className="p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 rounded"
                              >
                                {lyr.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveCustomLayer(lyr.id)}
                                aria-label={
                                  lang === 'id' ? `Hapus layer ${lyr.name}` : `Remove layer ${lyr.name}`
                                }
                                className="p-1 text-red-600 hover:bg-red-50 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Projection & Regional Indonesian UTM Coordinate Reference */}
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 space-y-2 text-[11px] text-slate-600 dark:text-slate-300">
                {(() => {
                  const nodeList = Object.values(network.nodes);
                  const first = nodeList[0];
                  const preferredZone = network.coordinateBounds?.preferredUtmZone || 'auto';
                  const displayCrs = network.coordinateBounds?.displayCrs || 'WGS84';
                  const effectiveZone =
                    preferredZone !== 'auto'
                      ? getUtmZoneInfo(preferredZone)
                      : first
                        ? detectNaturalUtmZone(first.lat, first.lng)
                        : currentViewport
                          ? detectNaturalUtmZone(currentViewport.lat, currentViewport.lng)
                          : getUtmZoneInfo('48S');
                  const idCheck = validateIndonesiaCoordinates(nodeList, preferredZone);
                  const hasRawProjected = Boolean(network.coordinateBounds?.rawProjectedCoords);

                  return (
                    <>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {lang === 'id' ? 'Proyeksi & Zona UTM' : 'Projection & UTM Zone'}
                        </span>
                      </div>

                      <div className="space-y-1.5 pl-1">
                        <div>
                          <div className="flex items-center justify-between gap-1.5 mb-0.5">
                            <label
                              htmlFor="display-crs-select"
                              className="block text-[10px] text-slate-500 truncate"
                            >
                              {lang === 'id' ? 'Sistem Tampilan Koordinat' : 'Coordinate Display System'}
                            </label>
                            <button
                              type="button"
                              data-testid="sync-display-crs-btn"
                              onClick={() => {
                                triggerSpin('crs');
                                onSyncDisplayCrs?.();
                              }}
                              title={
                                lang === 'id'
                                  ? 'Sinkronkan sistem tampilan koordinat dengan proyeksi jaringan/peta'
                                  : 'Sync coordinate display system with network/map projection'
                              }
                              aria-label={
                                lang === 'id'
                                  ? 'Sinkronkan Sistem Tampilan Koordinat'
                                  : 'Sync Coordinate Display System'
                              }
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-sky-300 dark:border-sky-700 bg-sky-50 hover:bg-slate-200/70 dark:bg-sky-950/60 dark:hover:bg-sky-900/70 text-[10px] font-semibold text-sky-700 dark:text-cyan-300 shrink-0 transition-colors"
                            >
                              <RefreshCw className={`w-2.5 h-2.5 ${isSpinning('crs') ? 'animate-spin' : ''}`} />
                              <span>{lang === 'id' ? 'Sinkron' : 'Sync'}</span>
                            </button>
                          </div>
                          <select
                            id="display-crs-select"
                            aria-label={lang === 'id' ? 'Sistem Tampilan Koordinat' : 'Coordinate Display System'}
                            value={displayCrs}
                            onChange={(e) =>
                              onChangeCoordinateSettings?.({
                                displayCrs: e.target.value as 'WGS84' | 'UTM',
                              })
                            }
                            className="w-full px-2 py-1.5 bg-slate-50/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[11px]"
                          >
                            <option value="WGS84">
                              {lang === 'id'
                                ? 'WGS84 Geografis (EPSG:4326 — Lat/Lng)'
                                : 'WGS84 Geographic (EPSG:4326 — Lat/Lng)'}
                            </option>
                            <option value="UTM">
                              {lang === 'id'
                                ? 'UTM Terproyeksi (Meter — Easting/Northing)'
                                : 'UTM Projected (Meters — Easting/Northing)'}
                            </option>
                          </select>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-1.5 mb-0.5">
                            <label
                              htmlFor="utm-region-select"
                              className="block text-[10px] text-slate-500 truncate"
                            >
                              {lang === 'id' ? 'Zona UTM Wilayah NKRI' : 'Indonesian Regional UTM Zone'}
                            </label>
                            <button
                              type="button"
                              data-testid="sync-utm-zone-btn"
                              onClick={() => {
                                triggerSpin('utm');
                                onSyncUtmZone?.();
                              }}
                              title={
                                lang === 'id'
                                  ? 'Sinkronkan zona UTM wilayah NKRI dengan posisi jaringan/peta'
                                  : 'Sync Indonesian regional UTM zone with network/map position'
                              }
                              aria-label={
                                lang === 'id'
                                  ? 'Sinkronkan Zona UTM Wilayah NKRI'
                                  : 'Sync Indonesian Regional UTM Zone'
                              }
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-sky-300 dark:border-sky-700 bg-sky-50 hover:bg-slate-200/70 dark:bg-sky-950/60 dark:hover:bg-sky-900/70 text-[10px] font-semibold text-sky-700 dark:text-cyan-300 shrink-0 transition-colors"
                            >
                              <RefreshCw className={`w-2.5 h-2.5 ${isSpinning('utm') ? 'animate-spin' : ''}`} />
                              <span>{lang === 'id' ? 'Sinkron' : 'Sync'}</span>
                            </button>
                          </div>
                          <select
                            id="utm-region-select"
                            aria-label={lang === 'id' ? 'Zona UTM Wilayah NKRI' : 'Indonesian Regional UTM Zone'}
                            value={preferredZone}
                            onChange={(e) => {
                              const nextZone = e.target.value;
                              onChangeCoordinateSettings?.({
                                preferredUtmZone: nextZone,
                                ...(nextZone !== 'auto' ? { displayCrs: 'UTM' } : {}),
                              });
                            }}
                            className="w-full px-2 py-1.5 bg-slate-50/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[11px]"
                          >
                            <option value="auto">
                              {lang === 'id'
                                ? 'Otomatis (Sesuai Lokasi Peta / Node)'
                                : 'Auto (Detect from Map / Node Location)'}
                            </option>
                            {INDONESIAN_UTM_ZONES.map((z) => (
                              <option key={z.id} value={z.id}>
                                {lang === 'id' ? z.labelId : z.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>

                        {currentViewport && (
                          <button
                            type="button"
                            onClick={() => {
                              const centerPt = first
                                ? { lat: first.lat, lng: first.lng }
                                : { lat: currentViewport.lat, lng: currentViewport.lng };
                              const detected = detectNaturalUtmZone(centerPt.lat, centerPt.lng);
                              onChangeCoordinateSettings?.({
                                preferredUtmZone: detected.id,
                                displayCrs: 'UTM',
                              });
                            }}
                            className="w-full flex items-center justify-center gap-1.5 py-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100/80 dark:hover:bg-slate-800 rounded text-[11px] font-medium text-sky-800 dark:text-cyan-300"
                          >
                            <Compass className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'id'
                                ? first
                                  ? 'Pilih UTM Sesuai Lokasi Node'
                                  : 'Pilih UTM Sesuai Posisi Peta'
                                : 'Detect UTM from Current Region'}
                            </span>
                          </button>
                        )}

                        {hasRawProjected && effectiveZone && onConvertRawProjectedToUtm && (
                          <button
                            type="button"
                            onClick={() => onConvertRawProjectedToUtm(effectiveZone.id)}
                            className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded text-[11px]"
                          >
                            <Compass className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'id'
                                ? `Konversi Koordinat .INP dari UTM ${effectiveZone.id}`
                                : `Convert .INP Coords from UTM ${effectiveZone.id}`}
                            </span>
                          </button>
                        )}

                        {effectiveZone && (
                          <div className="text-[10px] text-slate-500 flex items-center justify-between">
                            <span>
                              {lang === 'id' ? 'Meridian Tengah' : 'Central Meridian'}:{' '}
                              {effectiveZone.centralMeridianLng}° {lang === 'id' ? 'BT' : 'E'}
                            </span>
                            <span>{effectiveZone.regionShort}</span>
                          </div>
                        )}

                        <div
                          data-testid="projection-status-note"
                          className={`text-[10px] px-2 py-1.5 rounded border ${
                            idCheck.withinIndonesia
                              ? 'text-sky-700 dark:text-cyan-300 bg-slate-50/80 dark:bg-sky-950/30 border-slate-200 dark:border-slate-700'
                              : 'text-amber-700 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/70 dark:border-amber-800/50'
                          }`}
                        >
                          {preferredZone === 'auto' && network.coordinateBounds?.projectionNote
                            ? network.coordinateBounds.projectionNote
                            : idCheck.note}
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </section>

            <MapQuerySection
              lang={lang}
              network={network}
              timestep={timestep}
              onSelectAssets={onSelectAssets}
              onZoomToAsset={onZoomToAsset}
            />

            {onToggleShowMapLabels && onAddMapLabel && onUpdateMapLabel && onRemoveMapLabel && (
              <MapLabelsSection
                lang={lang}
                network={network}
                showMapLabels={showMapLabels}
                onToggleShowMapLabels={onToggleShowMapLabels}
                currentViewport={currentViewport}
                onAddMapLabel={onAddMapLabel}
                onUpdateMapLabel={onUpdateMapLabel}
                onRemoveMapLabel={onRemoveMapLabel}
                onZoomToCoords={onZoomToCoords}
              />
            )}
          </div>
        )}
      </div>
    </ShellTag>
  );
});
