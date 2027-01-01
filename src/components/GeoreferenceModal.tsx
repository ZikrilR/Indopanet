import React, { useEffect, useMemo, useState } from 'react';
import { Compass, MapPin, RotateCw, X } from 'lucide-react';
import { HydraulicNetwork } from '../engine/types';
import {
  applyPanScaleRotate,
  applySinglePointAnchor,
  applyTwoPointAffineFit,
  applyUtmZoneConversion,
} from '../engine/georeference';
import { INDONESIA_CITIES_CATALOG, isWithinIndonesiaBounds } from '../services/elevationService';
import { INDONESIAN_UTM_ZONES, getUtmZoneInfo, latLngToUtm, utmToLatLng } from '../engine/utmProjection';

export interface GeoreferenceModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  onClose: () => void;
  onApply: (transformed: HydraulicNetwork) => void;
}

type GeorefMode = 'anchor-1pt' | 'affine-2pt' | 'manual' | 'utm-convert';

export const GeoreferenceModal: React.FC<GeoreferenceModalProps> = ({
  isOpen,
  lang,
  network,
  onClose,
  onApply,
}) => {
  const isEn = lang === 'en';
  const nodeIds = useMemo(() => Object.keys(network.nodes), [network.nodes]);
  const [mode, setMode] = useState<GeorefMode>(
    network.coordinateBounds?.rawProjectedCoords ? 'utm-convert' : 'anchor-1pt'
  );
  const [utmZoneId, setUtmZoneId] = useState<string>(
    network.coordinateBounds?.preferredUtmZone && network.coordinateBounds.preferredUtmZone !== 'auto'
      ? network.coordinateBounds.preferredUtmZone
      : '48S'
  );
  const [anchorCoordMode, setAnchorCoordMode] = useState<'wgs84' | 'utm'>('wgs84');

  // 1-Point anchor
  const [anchorNodeId, setAnchorNodeId] = useState<string>(nodeIds[0] || '');
  const [anchorLat, setAnchorLat] = useState<number>(-6.9175);
  const [anchorLng, setAnchorLng] = useState<number>(107.6191);

  // 2-Point similarity fit
  const [p1NodeId, setP1NodeId] = useState<string>(nodeIds[0] || '');
  const [p1Lat, setP1Lat] = useState<number>(-6.9175);
  const [p1Lng, setP1Lng] = useState<number>(107.6191);
  const [p2NodeId, setP2NodeId] = useState<string>(nodeIds[nodeIds.length - 1] || '');
  const [p2Lat, setP2Lat] = useState<number>(-6.9125);
  const [p2Lng, setP2Lng] = useState<number>(107.6251);

  // Manual pan / scale / rotate
  const [dLat, setDLat] = useState<number>(0);
  const [dLng, setDLng] = useState<number>(0);
  const [scale, setScale] = useState<number>(1);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [recomputeLengths, setRecomputeLengths] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    if (nodeIds.length > 0) {
      if (!network.nodes[anchorNodeId]) setAnchorNodeId(nodeIds[0]);
      if (!network.nodes[p1NodeId]) setP1NodeId(nodeIds[0]);
      if (!network.nodes[p2NodeId]) setP2NodeId(nodeIds[Math.max(0, nodeIds.length - 1)]);
    }
  }, [isOpen, nodeIds, network.nodes, anchorNodeId, p1NodeId, p2NodeId]);

  const currentSummary = useMemo(() => {
    const list = Object.values(network.nodes);
    if (list.length === 0) return null;
    const minLat = Math.min(...list.map((n) => n.lat));
    const maxLat = Math.max(...list.map((n) => n.lat));
    const minLng = Math.min(...list.map((n) => n.lng));
    const maxLng = Math.max(...list.map((n) => n.lng));
    const insideIndo = isWithinIndonesiaBounds((minLat + maxLat) / 2, (minLng + maxLng) / 2);
    return { minLat, maxLat, minLng, maxLng, insideIndo };
  }, [network.nodes]);

  const previewNetwork = useMemo(() => {
    if (nodeIds.length === 0) return network;
    if (mode === 'utm-convert') {
      return applyUtmZoneConversion(network, utmZoneId, recomputeLengths);
    }
    if (mode === 'anchor-1pt') {
      return applySinglePointAnchor(network, anchorNodeId, anchorLat, anchorLng, recomputeLengths);
    }
    if (mode === 'affine-2pt') {
      return applyTwoPointAffineFit(
        network,
        { nodeId: p1NodeId, targetLat: p1Lat, targetLng: p1Lng },
        { nodeId: p2NodeId, targetLat: p2Lat, targetLng: p2Lng },
        recomputeLengths
      );
    }
    return applyPanScaleRotate(network, {
      dLat,
      dLng,
      scale,
      rotationDeg,
      recomputePipeLengths: recomputeLengths,
    });
  }, [
    network,
    nodeIds.length,
    mode,
    utmZoneId,
    anchorNodeId,
    anchorLat,
    anchorLng,
    p1NodeId,
    p1Lat,
    p1Lng,
    p2NodeId,
    p2Lat,
    p2Lng,
    dLat,
    dLng,
    scale,
    rotationDeg,
    recomputeLengths,
  ]);

  const previewSummary = useMemo(() => {
    const list = Object.values(previewNetwork.nodes);
    if (list.length === 0) return null;
    const minLat = Math.min(...list.map((n) => n.lat));
    const maxLat = Math.max(...list.map((n) => n.lat));
    const minLng = Math.min(...list.map((n) => n.lng));
    const maxLng = Math.max(...list.map((n) => n.lng));
    const insideIndo = isWithinIndonesiaBounds((minLat + maxLat) / 2, (minLng + maxLng) / 2);
    return { minLat, maxLat, minLng, maxLng, insideIndo };
  }, [previewNetwork.nodes]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Georeference Network Coordinates' : 'Georeferensi Koordinat Jaringan (.inp)'}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[910] bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/70 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {isEn ? 'Georeference Model Coordinates (WGS84)' : 'Georeferensi Koordinat Model (.inp → WGS84)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 bg-sky-50 dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800">
            {[
              { id: 'utm-convert' as const, label: isEn ? 'Regional UTM Zone' : 'Konversi UTM Wilayah' },
              { id: 'anchor-1pt' as const, label: isEn ? '1-Point Anchor' : '1-Titik Jangkar' },
              { id: 'affine-2pt' as const, label: isEn ? '2-Point Affine Fit' : '2-Titik Kontrol' },
              { id: 'manual' as const, label: isEn ? 'Manual Offset' : 'Manual' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`sm:flex-1 px-2.5 py-1.5 rounded-md font-medium transition-colors text-center truncate ${
                  mode === t.id
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {nodeIds.length === 0 ? (
            <div className="p-4 rounded-lg border border-amber-200 bg-amber-50/70 text-amber-800">
              {isEn
                ? 'Network has no nodes yet. Draw or import a model before georeferencing.'
                : 'Jaringan belum memiliki node. Gambar atau impor berkas .inp terlebih dahulu.'}
            </div>
          ) : (
            <>
              {mode === 'utm-convert' && (
                <div className="space-y-3 p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                  <div>
                    <label className="block text-[11px] font-semibold text-sky-900 dark:text-cyan-300 mb-1">
                      {isEn ? 'Select Indonesian Regional UTM Zone' : 'Pilih Zona UTM Wilayah NKRI'}
                    </label>
                    <select
                      aria-label={isEn ? 'Select Regional UTM Zone' : 'Pilih Zona UTM Wilayah'}
                      value={utmZoneId}
                      onChange={(e) => setUtmZoneId(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      {INDONESIAN_UTM_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {isEn ? z.labelEn : z.labelId}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {network.coordinateBounds?.rawProjectedCoords
                      ? isEn
                        ? 'Projected UTM/planar coordinates were preserved from the imported .inp file. Choose the matching Indonesian region zone above to place every node & vertex accurately on the map.'
                        : 'Koordinat terproyeksi (UTM/meter) tersimpan dari berkas .inp impor. Pilih zona UTM wilayah Indonesia yang sesuai di atas untuk menempatkan seluruh node & belokan pipa secara presisi ke peta.'
                      : isEn
                        ? `Current coordinates are already WGS84. Applying will set active regional reference to UTM ${utmZoneId} (EPSG:${getUtmZoneInfo(utmZoneId)?.epsg ?? ''}).`
                        : `Koordinat saat ini sudah berada di WGS84. Menerapkan akan menetapkan referensi wilayah aktif ke UTM ${utmZoneId} (EPSG:${getUtmZoneInfo(utmZoneId)?.epsg ?? ''}).`}
                  </div>
                </div>
              )}

              {mode === 'anchor-1pt' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        {isEn ? 'Control Node ID' : 'Node Acuan'}
                      </label>
                      <select
                        value={anchorNodeId}
                        onChange={(e) => setAnchorNodeId(e.target.value)}
                        className="w-full px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        {nodeIds.map((id) => (
                          <option key={id} value={id}>
                            {id} ({network.nodes[id].lat.toFixed(4)}, {network.nodes[id].lng.toFixed(4)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        {isEn ? 'Snap to Indonesian City' : 'Tempel Cepat ke Kota Indonesia'}
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const c = INDONESIA_CITIES_CATALOG.find((x) => x.name === e.target.value);
                          if (c) {
                            setAnchorLat(c.lat);
                            setAnchorLng(c.lng);
                          }
                        }}
                        className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        <option value="">-- {isEn ? 'Choose region...' : 'Pilih kota/kabupaten...'} --</option>
                        {INDONESIA_CITIES_CATALOG.map((c) => (
                          <option key={`${c.name}-${c.province}`} value={c.name}>
                            {c.name} ({c.province})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {isEn ? 'Target Coordinate Input' : 'Format Input Titik Acuan'}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setAnchorCoordMode('wgs84')}
                        className={`px-2 py-0.5 rounded text-[11px] ${
                          anchorCoordMode === 'wgs84'
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        WGS84 (Lat/Lng)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnchorCoordMode('utm')}
                        className={`px-2 py-0.5 rounded text-[11px] ${
                          anchorCoordMode === 'utm'
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        UTM (Meter)
                      </button>
                    </div>
                  </div>
                  {anchorCoordMode === 'wgs84' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          {isEn ? 'Target Latitude' : 'Target Latitude (LS/LU)'}
                        </label>
                        <input
                          type="number"
                          step="0.0001"
                          value={anchorLat}
                          onChange={(e) => setAnchorLat(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">
                          {isEn ? 'Target Longitude' : 'Target Longitude (BT)'}
                        </label>
                        <input
                          type="number"
                          step="0.0001"
                          value={anchorLng}
                          onChange={(e) => setAnchorLng(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </div>
                    </div>
                  ) : (
                    (() => {
                      const anchorUtm = latLngToUtm(anchorLat, anchorLng, utmZoneId);
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">
                              {isEn ? 'UTM Zone' : 'Zona UTM'}
                            </label>
                            <select
                              aria-label={isEn ? 'Anchor UTM Zone' : 'Zona UTM Titik Acuan'}
                              value={utmZoneId}
                              onChange={(e) => setUtmZoneId(e.target.value)}
                              className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                            >
                              {INDONESIAN_UTM_ZONES.map((z) => (
                                <option key={z.id} value={z.id}>
                                  {z.id} — {z.regionShort}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">Target Easting (m)</label>
                            <input
                              type="number"
                              step="1"
                              value={anchorUtm.easting}
                              onChange={(e) => {
                                const pt = utmToLatLng(Number(e.target.value) || 500000, anchorUtm.northing, utmZoneId);
                                setAnchorLat(pt.lat);
                                setAnchorLng(pt.lng);
                              }}
                              className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-500 mb-1">Target Northing (m)</label>
                            <input
                              type="number"
                              step="1"
                              value={anchorUtm.northing}
                              onChange={(e) => {
                                const pt = utmToLatLng(anchorUtm.easting, Number(e.target.value) || 0, utmZoneId);
                                setAnchorLat(pt.lat);
                                setAnchorLng(pt.lng);
                              }}
                              className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                            />
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}

              {mode === 'affine-2pt' && (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="font-semibold text-sky-900 dark:text-cyan-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Control Point 1' : 'Titik Kontrol 1'}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        aria-label={isEn ? 'Control Point 1 Node' : 'Node Titik Kontrol 1'}
                        value={p1NodeId}
                        onChange={(e) => setP1NodeId(e.target.value)}
                        className="px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        {nodeIds.map((id) => (
                          <option key={`p1-${id}`} value={id}>{id}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.0001"
                        aria-label={isEn ? 'Control Point 1 Latitude' : 'Titik Kontrol 1 Latitude'}
                        value={p1Lat}
                        onChange={(e) => setP1Lat(Number(e.target.value))}
                        className="px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                      <input
                        type="number"
                        step="0.0001"
                        aria-label={isEn ? 'Control Point 1 Longitude' : 'Titik Kontrol 1 Longitude'}
                        value={p1Lng}
                        onChange={(e) => setP1Lng(Number(e.target.value))}
                        className="px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="font-semibold text-sky-900 dark:text-cyan-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Control Point 2' : 'Titik Kontrol 2'}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        aria-label={isEn ? 'Control Point 2 Node' : 'Node Titik Kontrol 2'}
                        value={p2NodeId}
                        onChange={(e) => setP2NodeId(e.target.value)}
                        className="px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      >
                        {nodeIds.map((id) => (
                          <option key={`p2-${id}`} value={id}>{id}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.0001"
                        aria-label={isEn ? 'Control Point 2 Latitude' : 'Titik Kontrol 2 Latitude'}
                        value={p2Lat}
                        onChange={(e) => setP2Lat(Number(e.target.value))}
                        className="px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                      <input
                        type="number"
                        step="0.0001"
                        aria-label={isEn ? 'Control Point 2 Longitude' : 'Titik Kontrol 2 Longitude'}
                        value={p2Lng}
                        onChange={(e) => setP2Lng(Number(e.target.value))}
                        className="px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                    </div>
                  </div>
                </div>
              )}

              {mode === 'manual' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Δ Latitude (°)</label>
                    <input
                      type="number"
                      step="0.0005"
                      value={dLat}
                      onChange={(e) => setDLat(Number(e.target.value))}
                      className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Δ Longitude (°)</label>
                    <input
                      type="number"
                      step="0.0005"
                      value={dLng}
                      onChange={(e) => setDLng(Number(e.target.value))}
                      className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Scale Factor' : 'Faktor Skala'}
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min="0.001"
                      value={scale}
                      onChange={(e) => setScale(Number(e.target.value) || 1)}
                      className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-[11px] text-slate-500 mb-1">
                      <RotateCw className="w-3 h-3" />
                      <span>{isEn ? 'Rotation (°)' : 'Rotasi (°)'}</span>
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={rotationDeg}
                      onChange={(e) => setRotationDeg(Number(e.target.value))}
                      className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={recomputeLengths}
                  onChange={(e) => setRecomputeLengths(e.target.checked)}
                />
                <span className="text-slate-700 dark:text-slate-300">
                  {isEn
                    ? 'Recalculate all pipe lengths from transformed WGS84 geometry'
                    : 'Hitung ulang panjang seluruh pipa otomatis dari koordinat WGS84 baru'}
                </span>
              </label>

              {/* Live Bounding Box Preview */}
              {currentSummary && previewSummary && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                  <div>
                    <div className="font-sans font-semibold text-slate-500 mb-1">
                      {isEn ? 'Before Transform' : 'Koordinat Saat Ini'}
                    </div>
                    <div>Lat: {currentSummary.minLat.toFixed(5)} .. {currentSummary.maxLat.toFixed(5)}</div>
                    <div>Lng: {currentSummary.minLng.toFixed(5)} .. {currentSummary.maxLng.toFixed(5)}</div>
                    <div className={`font-sans text-[10px] mt-1 ${currentSummary.insideIndo ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {currentSummary.insideIndo
                        ? isEn ? 'Within Indonesia WGS84' : 'Di dalam wilayah Indonesia'
                        : isEn ? 'Outside Indonesia / Schematic' : 'Di luar Indonesia / Skematik'}
                    </div>
                  </div>
                  <div>
                    <div className="font-sans font-semibold text-sky-700 dark:text-cyan-300 mb-1">
                      {isEn ? 'After Preview' : 'Pratinjau Hasil Transformasi'}
                    </div>
                    <div>Lat: {previewSummary.minLat.toFixed(5)} .. {previewSummary.maxLat.toFixed(5)}</div>
                    <div>Lng: {previewSummary.minLng.toFixed(5)} .. {previewSummary.maxLng.toFixed(5)}</div>
                    <div className={`font-sans text-[10px] mt-1 font-semibold ${previewSummary.insideIndo ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {previewSummary.insideIndo
                        ? isEn ? 'Valid Indonesia WGS84' : 'Valid di Wilayah Indonesia (WGS84)'
                        : isEn ? 'Warning: outside Indonesia bounds' : 'Perhatian: di luar batas Indonesia'}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            disabled={nodeIds.length === 0}
            onClick={() => {
              onApply(previewNetwork);
              onClose();
            }}
            className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-semibold rounded-md"
          >
            {isEn ? 'Apply Georeference' : 'Terapkan Georeferensi'}
          </button>
        </div>
      </div>
    </div>
  );
};
