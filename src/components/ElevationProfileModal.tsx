import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useSyncSpin } from '../hooks/useSyncSpin';
import { Activity, Compass, MapPin, Mountain, PlusCircle, RefreshCw, X } from 'lucide-react';
import {
  ElevationSourceId,
  ElevationUnit,
  HydraulicNetwork,
  LatLngPoint,
  MapTool,
  UserDemLayerConfig,
} from '../engine/types';
import {
  buildPipeElevationProfile,
  ProfileSamplePoint,
} from '../engine/elevationProfile';
import { detectAppurtenanceRecommendations } from '../engine/appurtenanceRecommendations';
import { calculatePolylineLengthMeters, convertLengthValue, metersToFeet } from '../engine/units';
import { detectNaturalUtmZone, getUtmZoneInfo, latLngToUtm } from '../engine/utmProjection';
import {
  getDemCacheVersion,
  prefetchCopernicusElevations,
  sampleActiveDemElevationMeters,
  subscribeDemCache,
} from '../services/elevationService';

export interface ElevationProfileModalProps {
  isOpen: boolean;
  linkIds: string[];
  network: HydraulicNetwork;
  lang: 'id' | 'en';
  activeTool: MapTool;
  displayLengthUnit: ElevationUnit;
  elevationSource: ElevationSourceId;
  datumOffsetM: number;
  userDem: UserDemLayerConfig | null;
  preferredUtmZone?: string;
  displayCrs?: 'WGS84' | 'UTM';
  isSyncingDem?: boolean;
  onClose: () => void;
  onFocusPoint?: (point: ProfileSamplePoint | null) => void;
  onPeakChange?: (peak: ProfileSamplePoint | null) => void;
  onActivateNodeTool?: () => void;
  onSelectProfileTool?: (tool: 'select' | 'junction' | 'reservoir' | 'tank') => void;
  onSnapNode?: (linkId: string, latLng: LatLngPoint, elevMeters: number) => void;
  onSyncNodesDem?: (nodeIds: string[]) => void;
  onSyncUtmZone?: (zoneId: string) => void;
  onToggleDisplayCrs?: () => void;
}

function formatDistLabel(distM: number, unit: ElevationUnit): string {
  if (unit === 'ft') {
    const ft = metersToFeet(distM);
    if (ft >= 5280) return `${(ft / 5280).toFixed(2)} mi`;
    return `${ft.toFixed(1)} ft`;
  }
  if (distM >= 1000) return `${(distM / 1000).toFixed(2)} km`;
  return `${distM.toFixed(1)} m`;
}

function formatElevPair(elevM: number, primary: ElevationUnit): { main: string; alt: string } {
  const ft = metersToFeet(elevM);
  if (primary === 'ft') {
    return { main: `${ft.toFixed(1)} ft`, alt: `${elevM.toFixed(1)} m` };
  }
  return { main: `${elevM.toFixed(1)} m`, alt: `${ft.toFixed(1)} ft` };
}

export const ElevationProfileModal: React.FC<ElevationProfileModalProps> = React.memo(({
  isOpen,
  linkIds,
  network,
  lang,
  activeTool,
  displayLengthUnit,
  elevationSource,
  datumOffsetM,
  userDem,
  preferredUtmZone,
  displayCrs = 'WGS84',
  isSyncingDem = false,
  onClose,
  onFocusPoint,
  onPeakChange,
  onActivateNodeTool,
  onSelectProfileTool,
  onSnapNode,
  onSyncNodesDem,
  onSyncUtmZone,
  onToggleDisplayCrs,
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const { triggerSpin, isSpinning } = useSyncSpin(700);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const demCacheVersion = useSyncExternalStore(
    subscribeDemCache,
    getDemCacheVersion,
    getDemCacheVersion
  );

  const profileData = useMemo(() => {
    void demCacheVersion;
    if (!isOpen || linkIds.length === 0) return null;
    return buildPipeElevationProfile(network, linkIds, (pt) => {
      const res = sampleActiveDemElevationMeters(pt, elevationSource, datumOffsetM, userDem);
      return res.elevationM;
    });
  }, [isOpen, linkIds, network, elevationSource, datumOffsetM, userDem, demCacheVersion]);

  const appurtenanceReport = useMemo(() => {
    if (!profileData || profileData.samples.length < 3) return null;
    return detectAppurtenanceRecommendations(profileData.samples);
  }, [profileData]);

  const linkIdsKey = linkIds.join(',');
  const profileSamplesRef = useRef<LatLngPoint[]>([]);
  profileSamplesRef.current = profileData ? profileData.samples.map((s) => s.latLng) : [];

  useEffect(() => {
    if (!isOpen || elevationSource !== 'copernicus-open-meteo') return;
    const pts = profileSamplesRef.current;
    if (pts.length > 0) void prefetchCopernicusElevations(pts);
  }, [isOpen, linkIdsKey, elevationSource]);

  const lastPeakKeyRef = useRef<string | null>(null);
  const currentPeakKey = profileData
    ? `${profileData.peakPoint.linkId}:${profileData.peakPoint.distM.toFixed(2)}:${profileData.peakPoint.elevM.toFixed(2)}`
    : null;

  React.useEffect(() => {
    if (!onPeakChange) return;
    if (lastPeakKeyRef.current === currentPeakKey) return;
    lastPeakKeyRef.current = currentPeakKey;
    onPeakChange(profileData ? profileData.peakPoint : null);
  }, [currentPeakKey, profileData, onPeakChange]);

  React.useEffect(() => {
    return () => {
      lastPeakKeyRef.current = null;
      onPeakChange?.(null);
    };
  }, [onPeakChange]);

  React.useEffect(() => {
    if (!isOpen && onFocusPoint) {
      onFocusPoint(null);
    }
  }, [isOpen, onFocusPoint]);

  if (!isOpen || !profileData) return null;

  const isId = lang === 'id';
  const isNodeToolActive =
    activeTool === 'junction' || activeTool === 'reservoir' || activeTool === 'tank';

  const safeHoverIdx =
    hoverIndex !== null && hoverIndex >= 0 && hoverIndex < profileData.samples.length
      ? hoverIndex
      : null;
  const currentHover = safeHoverIdx !== null ? profileData.samples[safeHoverIdx] : null;

  const midSample =
    profileData.samples[Math.floor(profileData.samples.length / 2)] ?? profileData.samples[0];
  const detectedUtm = detectNaturalUtmZone(midSample.latLng.lat, midSample.latLng.lng);
  const effectiveUtmZone =
    (preferredUtmZone && preferredUtmZone !== 'auto'
      ? getUtmZoneInfo(preferredUtmZone)
      : null) ?? detectedUtm;
  const isUtmSynced = displayCrs === 'UTM' && preferredUtmZone === detectedUtm.id;

  const startSample = profileData.samples[0];
  const endSample = profileData.samples[profileData.samples.length - 1];
  const startUtm = latLngToUtm(startSample.latLng.lat, startSample.latLng.lng, effectiveUtmZone.id);
  const endUtm = latLngToUtm(endSample.latLng.lat, endSample.latLng.lng, effectiveUtmZone.id);
  const startPair = formatElevPair(profileData.startElevM, displayLengthUnit);
  const endPair = formatElevPair(profileData.endElevM, displayLengthUnit);

  // Chart coordinate system (SVG viewBox 760 x 152 with generous left axis margin for m/ft labels)
  const vbW = 760;
  const vbH = 152;
  const padL = 54;
  const padR = 16;
  const padT = 16;
  const padB = 24;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;

  const minRaw = profileData.minElevM;
  const maxRaw = profileData.maxElevM;
  const padSpan = Math.max(1.5, (maxRaw - minRaw) * 0.16);
  const yMinM = minRaw - padSpan * 0.45;
  const yMaxM = maxRaw + padSpan;
  const yRangeM = Math.max(0.5, yMaxM - yMinM);
  const maxDistM = Math.max(0.1, profileData.totalDistM);

  const toX = (distM: number) => padL + (distM / maxDistM) * plotW;
  const toY = (elevM: number) => padT + (1 - (elevM - yMinM) / yRangeM) * plotH;

  const getSampleAtClientX = (clientX: number) => {
    if (!svgRef.current || profileData.samples.length === 0) return null;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((clientX - rect.left) / Math.max(1, rect.width)) * vbW;
    const ratio = Math.max(0, Math.min(1, (relX - padL) / Math.max(1, plotW)));
    const idx = Math.round(ratio * (profileData.samples.length - 1));
    const pt = profileData.samples[idx];
    return pt ? { idx, pt } : null;
  };

  const handlePointerMoveSvg = (e: React.PointerEvent<SVGSVGElement>) => {
    const resolved = getSampleAtClientX(e.clientX);
    if (!resolved) return;
    setHoverIndex(resolved.idx);
    if (onFocusPoint) {
      onFocusPoint(resolved.pt);
    }
  };

  const handlePointerDownSvg = (e: React.PointerEvent<SVGSVGElement>) => {
    const resolved = getSampleAtClientX(e.clientX);
    if (!resolved) return;
    setHoverIndex(resolved.idx);
    if (onFocusPoint) {
      onFocusPoint(resolved.pt);
    }
    if (e.pointerType === 'touch' && typeof e.currentTarget.setPointerCapture === 'function') {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    }
  };

  const handlePointerLeaveSvg = () => {
    setHoverIndex(null);
    if (onFocusPoint) onFocusPoint(null);
  };

  const handleClickSvg = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onSnapNode || !isNodeToolActive) return;
    const resolved = getSampleAtClientX(e.clientX);
    const targetPt = resolved?.pt ?? currentHover;
    if (!targetPt) return;
    setHoverIndex(resolved?.idx ?? null);
    onSnapNode(targetPt.linkId, targetPt.latLng, targetPt.elevM);
  };

  const minConv = convertLengthValue(profileData.minElevM, 'm', displayLengthUnit);
  const avgConv = convertLengthValue(profileData.avgElevM, 'm', displayLengthUnit);
  const maxConv = convertLengthValue(profileData.maxElevM, 'm', displayLengthUnit);
  const altUnit: ElevationUnit = displayLengthUnit === 'm' ? 'ft' : 'm';
  const minAlt = convertLengthValue(profileData.minElevM, 'm', altUnit);
  const avgAlt = convertLengthValue(profileData.avgElevM, 'm', altUnit);
  const maxAlt = convertLengthValue(profileData.maxElevM, 'm', altUnit);
  const gainConv = convertLengthValue(profileData.elevGainM, 'm', displayLengthUnit);
  const lossConv = convertLengthValue(profileData.elevLossM, 'm', displayLengthUnit);

  const polyPoints = profileData.samples
    .map((s) => `${toX(s.distM).toFixed(2)},${toY(s.elevM).toFixed(2)}`)
    .join(' ');
  const areaPoints = `${toX(0).toFixed(2)},${(padT + plotH).toFixed(2)} ${polyPoints} ${toX(maxDistM).toFixed(2)},${(padT + plotH).toFixed(2)}`;

  const yTicks = [0, 0.33, 0.66, 1].map((f) => {
    const valM = yMinM + f * yRangeM;
    return {
      y: toY(valM),
      label: `${convertLengthValue(valM, 'm', displayLengthUnit).toFixed(1)}${displayLengthUnit}`,
    };
  });

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => {
    const dM = f * maxDistM;
    return {
      x: toX(dM),
      label: formatDistLabel(dM, displayLengthUnit),
    };
  });

  const peak = profileData.peakPoint;
  const peakX = toX(peak.distM);
  const peakY = toY(peak.elevM);
  const peakPair = formatElevPair(peak.elevM, displayLengthUnit);
  const isPeakAtExistingNode = profileData.nodeIds.some((nid) => {
    const n = network.nodes[nid];
    if (!n) return false;
    return (
      calculatePolylineLengthMeters([
        { lat: n.lat, lng: n.lng },
        peak.latLng,
      ]) < 1.5
    );
  });

  return (
    <div
      role="region"
      data-testid="elevation-profile-panel"
      aria-label={isId ? 'Profil Ketinggian Pipa' : 'Pipe Elevation Profile'}
      className="absolute bottom-14 sm:bottom-16 left-1/2 -translate-x-1/2 z-[620] w-[calc(100%-1rem)] sm:w-[94%] max-w-3xl max-h-[calc(100dvh-5.5rem)] bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] overflow-y-auto text-xs flex flex-col pointer-events-auto"
    >
      {/* Top Bar */}
      <div className="px-3.5 py-2 bg-slate-50/80 dark:bg-slate-950/75 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Mountain className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0" />
          <h3 className="font-bold text-slate-900 dark:text-slate-100 truncate">
            {isId ? 'Profil Ketinggian' : 'Elevation Profile'}:{' '}
            <span className="font-mono text-sky-700 dark:text-cyan-400">
              {profileData.linkIds.join(' → ')}
            </span>{' '}
            <span className="text-slate-500 font-normal">
              ({profileData.fromNode} → {profileData.toNode})
            </span>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {onSyncNodesDem && (() => {
            const demDiffDisp = convertLengthValue(profileData.maxDemDiffM, 'm', displayLengthUnit);
            return (
              <button
                type="button"
                data-testid="sync-profile-dem-btn"
                disabled={isSyncingDem}
                onClick={() => {
                  triggerSpin('dem');
                  onSyncNodesDem(profileData.nodeIds);
                }}
                title={
                  profileData.demSynced
                    ? isId
                      ? 'Elevasi node start/end sudah selaras dengan DEM aktif'
                      : 'Endpoint node elevations are synced with active DEM'
                    : isId
                      ? `Selisih elevasi node vs DEM maks ${demDiffDisp.toFixed(1)} ${displayLengthUnit} — klik untuk sinkronisasi node`
                      : `Node vs DEM delta up to ${demDiffDisp.toFixed(1)} ${displayLengthUnit} — click to sync nodes`
                }
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 shadow-xs transition-colors whitespace-nowrap tabular-nums ${
                  profileData.demSynced
                    ? 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                } disabled:opacity-60`}
              >
                <RefreshCw className={`w-3 h-3 ${isSyncingDem || isSpinning('dem') ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncingDem
                    ? isId
                      ? 'Sinkron DEM...'
                      : 'Syncing DEM...'
                    : profileData.demSynced
                      ? isId
                        ? 'DEM Selaras'
                        : 'DEM Synced'
                      : isId
                        ? `Sinkron DEM (±${demDiffDisp.toFixed(1)}${displayLengthUnit})`
                        : `Sync DEM (±${demDiffDisp.toFixed(1)}${displayLengthUnit})`}
                </span>
              </button>
            );
          })()}

          {onSyncUtmZone && (
            <button
              type="button"
              data-testid="sync-profile-utm-btn"
              onClick={() => {
                if (isUtmSynced && onToggleDisplayCrs) {
                  onToggleDisplayCrs();
                } else {
                  onSyncUtmZone(detectedUtm.id);
                }
              }}
              title={
                isId
                  ? `Sinkronkan proyeksi UTM wilayah (${detectedUtm.id} · EPSG:${detectedUtm.epsg})`
                  : `Sync regional UTM zone (${detectedUtm.id} · EPSG:${detectedUtm.epsg})`
              }
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 shadow-xs transition-colors whitespace-nowrap ${
                isUtmSynced
                  ? 'bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/70 border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                  : 'bg-slate-700 hover:bg-slate-800 text-white dark:bg-slate-700 dark:hover:bg-slate-600'
              }`}
            >
              <Compass className="w-3 h-3" />
              <span>
                {isUtmSynced
                  ? isId
                    ? `UTM ${effectiveUtmZone.id} Selaras`
                    : `UTM ${effectiveUtmZone.id} Synced`
                  : isId
                    ? `Sinkron UTM ${detectedUtm.id}`
                    : `Sync UTM ${detectedUtm.id}`}
              </span>
            </button>
          )}

          {onSnapNode && (
            <button
              type="button"
              data-testid="snap-node-peak-btn"
              disabled={isPeakAtExistingNode}
              onClick={() => onSnapNode(peak.linkId, peak.latLng, peak.elevM)}
              title={
                isPeakAtExistingNode
                  ? isId
                    ? `Node sudah ada di titik tertinggi (${peakPair.main})`
                    : `Node already at peak elevation (${peakPair.main})`
                  : isId
                    ? `Pasang node di titik elevasi tertinggi (${peakPair.main})`
                    : `Snap node at highest elevation point (${peakPair.main})`
              }
              className="px-2 py-1 bg-rose-700 hover:bg-rose-800 disabled:bg-slate-400 disabled:cursor-not-allowed text-white rounded text-[11px] font-medium flex items-center gap-1 shadow-xs transition-colors whitespace-nowrap tabular-nums"
            >
              <MapPin className="w-3 h-3" />
              <span>
                {isId ? `Titik Maks (${peakPair.main})` : `Peak (${peakPair.main})`}
              </span>
            </button>
          )}

          {isNodeToolActive ? (
            <div
              data-testid="profile-node-mode-badge"
              className="inline-flex items-center rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 overflow-hidden text-[11px] font-medium whitespace-nowrap"
            >
              <span className="px-2 py-1 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <Activity className="w-3 h-3" />
                <span>{isId ? 'Mode Node:' : 'Node:'}</span>
              </span>
              {(['junction', 'reservoir', 'tank'] as const).map((nt) => (
                <button
                  key={nt}
                  type="button"
                  onClick={() => onSelectProfileTool?.(nt)}
                  title={nt}
                  className={`px-1.5 py-1 text-[10px] font-mono font-semibold uppercase transition-colors ${
                    activeTool === nt
                      ? 'bg-emerald-600 text-white'
                      : 'text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                  }`}
                >
                  {nt === 'junction' ? 'J' : nt === 'reservoir' ? 'R' : 'T'}
                </button>
              ))}
              {onSelectProfileTool && (
                <button
                  type="button"
                  onClick={() => onSelectProfileTool('select')}
                  title={isId ? 'Keluar Mode Node' : 'Exit Node Mode'}
                  aria-label={isId ? 'Keluar Mode Node' : 'Exit Node Mode'}
                  className="px-1.5 py-1 text-slate-600 dark:text-slate-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border-l border-emerald-200 dark:border-emerald-800"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ) : (
            (onSelectProfileTool || onActivateNodeTool) && (
              <button
                type="button"
                data-testid="activate-node-tool-btn"
                onClick={() => {
                  if (onSelectProfileTool) onSelectProfileTool('junction');
                  else onActivateNodeTool?.();
                }}
                className="px-2 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded text-[11px] font-medium flex items-center gap-1 shadow-xs transition-colors whitespace-nowrap"
              >
                <PlusCircle className="w-3 h-3" />
                <span>{isId ? 'Pasang Node' : 'Snap Node'}</span>
              </button>
            )
          )}

          <button
            type="button"
            data-testid="close-elevation-profile"
            onClick={onClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Google Earth Statistics Bar */}
      <div
        data-testid="elevation-profile-stats"
        className="px-3.5 py-2 bg-slate-50/90 dark:bg-slate-950/45 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] tabular-nums"
      >
        <div className="flex items-center gap-1.5 font-mono">
          <span className="text-slate-500 dark:text-slate-400 font-sans font-semibold">
            {isId ? 'Grafik: Ketinggian (Min, Rata-rata, Maks):' : 'Graph: Elev (Min, Avg, Max):'}
          </span>
          <span className="font-bold text-slate-900 dark:text-slate-100">
            {minConv.toFixed(1)}, {avgConv.toFixed(1)}, {maxConv.toFixed(1)} {displayLengthUnit}
          </span>
          <span className="text-[10px] text-slate-500">
            ({minAlt.toFixed(1)}, {avgAlt.toFixed(1)}, {maxAlt.toFixed(1)} {altUnit})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
          <span>
            <strong className="font-sans text-slate-500 dark:text-slate-400">
              {isId ? 'Total Rentang:' : 'Range Totals:'}
            </strong>{' '}
            {isId ? 'Jarak' : 'Dist'}:{' '}
            <strong className="text-slate-900 dark:text-white">
              {formatDistLabel(profileData.totalDistM, displayLengthUnit)}
            </strong>{' '}
            <span className="text-[10px] text-slate-500">
              ({formatDistLabel(profileData.totalDistM, altUnit)})
            </span>
          </span>
          <span>
            {isId ? 'Naik/Turun:' : 'Gain/Loss:'}{' '}
            <strong className="text-emerald-700 dark:text-emerald-400">
              +{gainConv.toFixed(1)}
            </strong>
            {' / '}
            <strong className="text-rose-700 dark:text-rose-400">
              -{lossConv.toFixed(1)} {displayLengthUnit}
            </strong>
          </span>
          <span>
            {isId ? 'Kelandaian Maks:' : 'Max Slope:'}{' '}
            <strong className="text-slate-900 dark:text-white">
              {profileData.maxSlopePct.toFixed(1)}%
            </strong>
          </span>
          <span>
            {isId ? 'Rata-rata:' : 'Avg:'}{' '}
            <strong className="text-slate-900 dark:text-white">
              {profileData.avgSlopePct.toFixed(1)}%
            </strong>
          </span>
        </div>
      </div>

      {/* Interactive Google Earth Style Area Chart */}
      <div className="relative px-3 pt-3 pb-2 bg-white dark:bg-slate-900 select-none">
        {/* Hover Scrubbing Badge */}
        {currentHover && (() => {
          const elevPair = formatElevPair(currentHover.elevM, displayLengthUnit);
          const hoverUtm = latLngToUtm(
            currentHover.latLng.lat,
            currentHover.latLng.lng,
            effectiveUtmZone.id
          );
          const slopeSign = currentHover.slopePct >= 0 ? '+' : '';
          const hoverXPercent = (toX(currentHover.distM) / vbW) * 100;
          const placeRight = hoverXPercent < 62;
          return (
            <div
              data-testid="elevation-profile-tooltip"
              style={{
                left: placeRight ? `calc(${hoverXPercent.toFixed(1)}% + 10px)` : undefined,
                right: !placeRight ? `calc(${(100 - hoverXPercent).toFixed(1)}% + 10px)` : undefined,
              }}
              className="ipn-tooltip-enter absolute top-3 z-20 px-2.5 py-1.5 bg-slate-900/92 text-white dark:bg-slate-100/95 dark:text-slate-900 rounded-md shadow-lg text-[10.5px] font-mono pointer-events-none whitespace-nowrap border border-red-400/40"
            >
              <div className="font-bold text-rose-200 dark:text-rose-700">
                {elevPair.main}{' '}
                <span className="font-normal opacity-80">({elevPair.alt})</span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span>
                  {isId ? 'Jarak' : 'Dist'}: {formatDistLabel(currentHover.distM, displayLengthUnit)}
                </span>
                <span>·</span>
                <span>
                  {isId ? 'Kelandaian' : 'Slope'}: {slopeSign}
                  {currentHover.slopePct.toFixed(1)}%
                </span>
              </div>
              <div className="text-[9.5px] text-sky-200 dark:text-sky-700 mt-0.5">
                UTM {hoverUtm.zoneId}: E {hoverUtm.easting.toFixed(1)} · N {hoverUtm.northing.toFixed(1)}
              </div>
              {isNodeToolActive && (
                <div className="text-[9.5px] text-emerald-300 dark:text-emerald-700 mt-0.5 font-sans">
                  {isId ? 'Klik untuk pasang node di sini' : 'Click to place node here'}
                </div>
              )}
            </div>
          );
        })()}

        <svg
          ref={svgRef}
          data-testid="elevation-profile-svg"
          viewBox={`0 0 ${vbW} ${vbH}`}
          className={`w-full h-32 sm:h-40 overflow-visible touch-pan-y select-none ${isNodeToolActive ? 'cursor-cell' : 'cursor-crosshair'}`}
          onPointerDown={handlePointerDownSvg}
          onPointerMove={handlePointerMoveSvg}
          onPointerLeave={handlePointerLeaveSvg}
          onPointerCancel={handlePointerLeaveSvg}
          onClick={handleClickSvg}
        >
          <defs>
            <linearGradient id="googleEarthRedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(220, 38, 38, 0.34)" />
              <stop offset="100%" stopColor="rgba(239, 68, 68, 0.06)" />
            </linearGradient>
          </defs>

          {/* Horizontal Y-Axis Gridlines & Labels */}
          {yTicks.map((t, i) => (
            <g key={`yt-${i}`}>
              <line
                x1={padL}
                y1={t.y}
                x2={padL + plotW}
                y2={t.y}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={t.y + 3}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[9.5px] font-mono"
              >
                {t.label}
              </text>
            </g>
          ))}

          {/* X-Axis Baseline & Distance Ticks */}
          <line
            x1={padL}
            y1={padT + plotH}
            x2={padL + plotW}
            y2={padT + plotH}
            stroke="currentColor"
            className="text-slate-300 dark:text-slate-700"
          />
          {xTicks.map((t, i) => (
            <g key={`xt-${i}`}>
              <line
                x1={t.x}
                y1={padT + plotH}
                x2={t.x}
                y2={padT + plotH + 4}
                stroke="currentColor"
                className="text-slate-400 dark:text-slate-600"
              />
              <text
                x={t.x}
                y={padT + plotH + 15}
                textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}
                className="fill-slate-500 dark:fill-slate-400 text-[9.5px] font-mono"
              >
                {t.label}
              </text>
            </g>
          ))}

          {/* Translucent Pink Area Under Curve */}
          <polygon points={areaPoints} fill="url(#googleEarthRedFill)" />

          {/* Dark Red Elevation Profile Curve */}
          <polyline
            fill="none"
            stroke="#991b1b"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyPoints}
          />

          {/* Peak (Max Elevation) Indicator */}
          <g>
            <line
              x1={peakX}
              y1={peakY}
              x2={peakX}
              y2={padT + plotH}
              stroke="#b45309"
              strokeWidth="1"
              strokeDasharray="2 2"
              opacity={0.75}
            />
            <polygon
              points={`${peakX},${peakY - 5.5} ${peakX + 5.5},${peakY} ${peakX},${peakY + 5.5} ${peakX - 5.5},${peakY}`}
              fill="#d97706"
              stroke="#ffffff"
              strokeWidth="1.4"
            />
            <text
              x={Math.min(padL + plotW - 42, Math.max(padL + 42, peakX))}
              y={Math.max(10, peakY - 9)}
              textAnchor="middle"
              className="fill-amber-700 dark:fill-amber-400 text-[9px] font-bold font-mono"
            >
              {isId ? 'Maks' : 'Max'} {peakPair.main}
            </text>
          </g>

          {/* Start & End Connected Node Endpoints (exact node elevation parity) */}
          <g>
            <circle
              cx={toX(0)}
              cy={toY(profileData.startElevM)}
              r="4.2"
              fill="#0f766e"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
            <circle
              cx={toX(maxDistM)}
              cy={toY(profileData.endElevM)}
              r="4.2"
              fill="#0f766e"
              stroke="#ffffff"
              strokeWidth="1.5"
            />
          </g>

          {/* Intermediate Inserted Nodes along Split Chain */}
          {profileData.intermediateNodes.map((inNode) => {
            const nx = toX(inNode.distM);
            const ny = toY(inNode.elevM);
            return (
              <g key={inNode.nodeId}>
                <circle
                  cx={nx}
                  cy={ny}
                  r="4.2"
                  fill="#0284c7"
                  stroke="#ffffff"
                  strokeWidth="1.6"
                />
                <text
                  x={nx}
                  y={Math.min(padT + plotH - 4, ny + 13)}
                  textAnchor="middle"
                  className="fill-sky-700 dark:fill-cyan-300 text-[9px] font-bold font-mono"
                >
                  {inNode.nodeId}
                </text>
              </g>
            );
          })}

          {/* Appurtenance Recommendations: Air Valve (AV), Washout (WO), PRV */}
          {appurtenanceReport?.items.map((rec) => {
            const rx = toX(rec.distM);
            const ry = toY(rec.elevM);
            if (rec.kind === 'air-valve') {
              return (
                <g key={rec.id} data-testid="profile-marker-air-valve">
                  <polygon
                    points={`${rx},${ry - 10} ${rx + 5},${ry - 2} ${rx - 5},${ry - 2}`}
                    fill="#0284c7"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <text
                    x={Math.min(padL + plotW - 14, Math.max(padL + 14, rx))}
                    y={Math.max(9, ry - 12)}
                    textAnchor="middle"
                    className="fill-sky-700 dark:fill-sky-300 text-[8px] font-bold font-mono"
                  >
                    AV
                  </text>
                </g>
              );
            }
            if (rec.kind === 'washout') {
              return (
                <g key={rec.id} data-testid="profile-marker-washout">
                  <polygon
                    points={`${rx},${ry + 10} ${rx + 5},${ry + 2} ${rx - 5},${ry + 2}`}
                    fill="#4f46e5"
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                  <text
                    x={Math.min(padL + plotW - 14, Math.max(padL + 14, rx))}
                    y={Math.min(padT + plotH - 2, ry + 19)}
                    textAnchor="middle"
                    className="fill-indigo-700 dark:fill-indigo-300 text-[8px] font-bold font-mono"
                  >
                    WO
                  </text>
                </g>
              );
            }
            return (
              <g key={rec.id} data-testid="profile-marker-prv">
                <circle
                  cx={rx}
                  cy={ry}
                  r="4.5"
                  fill="#d97706"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
                <text
                  x={Math.min(padL + plotW - 16, Math.max(padL + 16, rx))}
                  y={Math.max(9, ry - 8)}
                  textAnchor="middle"
                  className="fill-amber-700 dark:fill-amber-300 text-[8px] font-bold font-mono"
                >
                  PRV
                </text>
              </g>
            );
          })}

          {/* Hover Scrubbing Vertical Line & Point */}
          {currentHover && (() => {
            const hx = toX(currentHover.distM);
            const hy = toY(currentHover.elevM);
            return (
              <g>
                <line
                  x1={hx}
                  y1={padT}
                  x2={hx}
                  y2={padT + plotH}
                  stroke={isNodeToolActive ? '#059669' : '#991b1b'}
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                />
                <circle
                  cx={hx}
                  cy={hy}
                  r={isNodeToolActive ? '5.5' : '4.5'}
                  fill={isNodeToolActive ? '#10b981' : '#dc2626'}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>
            );
          })()}
        </svg>

        {appurtenanceReport && appurtenanceReport.items.length > 0 && (
          <div
            data-testid="elevation-appurtenance-strip"
            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 text-[10.5px]"
          >
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {isId ? 'Rekomendasi Aksesori:' : 'Appurtenances:'}
            </span>
            {appurtenanceReport.items.map((rec) => {
              const pair = formatElevPair(rec.elevM, displayLengthUnit);
              const badgeColor =
                rec.kind === 'air-valve'
                  ? 'text-sky-700 dark:text-sky-300'
                  : rec.kind === 'washout'
                    ? 'text-indigo-700 dark:text-indigo-300'
                    : 'text-amber-700 dark:text-amber-300';
              const label =
                rec.kind === 'air-valve'
                  ? 'AV'
                  : rec.kind === 'washout'
                    ? 'WO'
                    : 'PRV';
              return (
                <button
                  key={rec.id}
                  type="button"
                  title={isId ? rec.reasonId : rec.reasonEn}
                  onClick={() =>
                    onFocusPoint?.({
                      distM: rec.distM,
                      elevM: rec.elevM,
                      latLng: rec.latLng,
                      slopePct: 0,
                      linkId: rec.linkId,
                    })
                  }
                  className="inline-flex items-center gap-1 font-mono tabular-nums hover:underline text-slate-600 dark:text-slate-300"
                >
                  <span className={`font-bold ${badgeColor}`}>{label}</span>
                  <span>
                    {formatDistLabel(rec.distM, displayLengthUnit)} ({pair.main})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div
          data-testid="elevation-profile-footer"
          className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-mono pt-1 border-t border-slate-100 dark:border-slate-800/80 tabular-nums"
        >
          <span data-testid="profile-start-node-info">
            {isId ? 'Mulai:' : 'Start:'}{' '}
            <strong className="text-slate-800 dark:text-slate-200">{profileData.fromNode}</strong>{' '}
            ({startPair.main} · {startPair.alt}) · UTM {startUtm.zoneId} E {startUtm.easting.toFixed(0)} N{' '}
            {startUtm.northing.toFixed(0)}
          </span>
          <span className="font-sans text-slate-500 dark:text-slate-400">
            {isNodeToolActive
              ? isId
                ? 'Klik grafik atau pipa untuk memasang node'
                : 'Click chart or pipe to snap node'
              : isId
                ? 'Geser kursor di grafik untuk sinkronisasi peta'
                : 'Hover chart to scrub elevation & map position'}
          </span>
          <span data-testid="profile-end-node-info">
            {isId ? 'Akhir:' : 'End:'}{' '}
            <strong className="text-slate-800 dark:text-slate-200">{profileData.toNode}</strong>{' '}
            ({endPair.main} · {endPair.alt}) · UTM {endUtm.zoneId} E {endUtm.easting.toFixed(0)} N{' '}
            {endUtm.northing.toFixed(0)}
          </span>
        </div>
      </div>
    </div>
  );
});
