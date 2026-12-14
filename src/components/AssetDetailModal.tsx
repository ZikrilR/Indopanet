import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin, X } from 'lucide-react';
import { HydraulicNetwork, TimestepResult } from '../engine/types';
import { computeZoneSummaries } from '../engine/reviewAndTools';
import { getUnitConversion } from '../engine/units';

export type DetailModalTarget =
  | { kind: 'node'; id: string }
  | { kind: 'link'; id: string }
  | { kind: 'customer'; id: string }
  | { kind: 'zone'; id: string };

export interface AssetDetailModalProps {
  lang?: 'id' | 'en';
  target: DetailModalTarget | null;
  network: HydraulicNetwork;
  timestep?: TimestepResult;
  darkMode: boolean;
  onClose: () => void;
  onFocusMainMap: (lat: number, lng: number, assetKind?: 'node' | 'link', assetId?: string) => void;
}

export const AssetDetailModal: React.FC<AssetDetailModalProps> = ({
  lang = 'id',
  target,
  network,
  timestep,
  darkMode,
  onClose,
  onFocusMainMap,
}) => {
  const miniMapDivRef = useRef<HTMLDivElement | null>(null);
  const miniMapInstanceRef = useRef<L.Map | null>(null);
  const isEn = lang === 'en';

  const info = useMemo(() => {
    if (!target) return null;
    const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);

    if (target.kind === 'node') {
      const node = network.nodes[target.id];
      if (!node) return null;
      const nr = timestep?.nodes[node.id];
      const attrs: Array<[string, string]> = [
        [isEn ? 'Element ID' : 'ID Elemen', node.id],
        [isEn ? 'Type' : 'Tipe', node.type.toUpperCase()],
        [isEn ? 'Coordinates' : 'Koordinat', `${node.lat.toFixed(6)}, ${node.lng.toFixed(6)}`],
        [isEn ? 'Elevation' : 'Elevasi', `${node.elevation.toFixed(2)} ${conv.lengthLabel}`],
        [isEn ? 'Zone / Tag' : 'Zona / Tag', node.tag || '—'],
      ];
      if (node.type === 'junction') {
        attrs.push(['Base Demand', `${node.baseDemand.toFixed(2)} ${conv.flowLabel}`]);
        attrs.push([
          isEn ? 'Demand Pattern' : 'Pola Demand',
          node.patternId || (isEn ? 'Constant' : 'Konstan'),
        ]);
      } else if (node.type === 'reservoir') {
        attrs.push(['Total Head', `${node.head.toFixed(2)} ${conv.lengthLabel}`]);
      } else {
        attrs.push([
          isEn ? 'Levels (Min / Init / Max)' : 'Level (Min / Init / Max)',
          `${node.minLevel} / ${node.initLevel} / ${node.maxLevel} ${conv.lengthLabel}`,
        ]);
        attrs.push([
          isEn ? 'Tank Diameter' : 'Diameter Tangki',
          `${node.diameter} ${conv.lengthLabel}`,
        ]);
      }
      if (node.customAttributes) {
        Object.entries(node.customAttributes).forEach(([k, v]) => {
          attrs.push([`${isEn ? 'Attr' : 'Atribut'}: ${k}`, String(v)]);
        });
      }

      const simMetrics: Array<[string, string]> = nr
        ? [
            [isEn ? 'Pressure' : 'Tekanan', `${nr.pressure.toFixed(2)} ${conv.pressureLabel}`],
            ['Hydraulic Head', `${nr.head.toFixed(2)} ${conv.lengthLabel}`],
            [isEn ? 'Actual Demand' : 'Debit Aktual', `${nr.demand.toFixed(2)} ${conv.flowLabel}`],
            ['Water Age', `${nr.waterAge.toFixed(1)} ${isEn ? 'hr' : 'jam'}`],
            [
              network.options.qualityType === 'TRACE'
                ? 'Source Trace'
                : network.options.qualityType === 'CHEMICAL'
                  ? network.options.chemicalName || (isEn ? 'Chlorine' : 'Klorin')
                  : isEn
                    ? 'Quality'
                    : 'Kualitas',
              network.options.qualityType === 'TRACE'
                ? `${nr.quality.toFixed(1)} %`
                : `${nr.quality.toFixed(3)} ${network.options.massUnits ?? 'mg/L'}`,
            ],
          ]
        : [];

      return {
        title: `${isEn ? 'Node Detail' : 'Detail Node'} · ${node.id}`,
        subtitle: `${node.type.toUpperCase()}${node.tag ? ` · ${node.tag}` : ''}`,
        center: { lat: node.lat, lng: node.lng },
        polyline: null as Array<[number, number]> | null,
        attrs,
        simMetrics,
        focusAsset: { kind: 'node' as const, id: node.id },
      };
    }

    if (target.kind === 'link') {
      const link = network.links[target.id];
      if (!link) return null;
      const n1 = network.nodes[link.fromNode];
      const n2 = network.nodes[link.toNode];
      const lr = timestep?.links[link.id];
      const poly: Array<[number, number]> =
        n1 && n2
          ? [
              [n1.lat, n1.lng],
              ...link.vertices.map((v): [number, number] => [v.lat, v.lng]),
              [n2.lat, n2.lng],
            ]
          : [];
      const center =
        n1 && n2
          ? { lat: (n1.lat + n2.lat) / 2, lng: (n1.lng + n2.lng) / 2 }
          : { lat: -6.9147, lng: 107.6098 };

      const attrs: Array<[string, string]> = [
        [isEn ? 'Link ID' : 'ID Link', link.id],
        [isEn ? 'Type' : 'Tipe', link.type.toUpperCase()],
        [isEn ? 'Connections' : 'Koneksi', `${link.fromNode} → ${link.toNode}`],
        [isEn ? 'Initial Status' : 'Status Awal', link.status],
        [isEn ? 'Zone / Tag' : 'Zona / Tag', link.tag || '—'],
      ];
      if (link.type === 'pipe') {
        attrs.push([isEn ? 'Length' : 'Panjang', `${link.length.toFixed(1)} ${conv.lengthLabel}`]);
        attrs.push(['Diameter', `${link.diameter} ${conv.diamLabel}`]);
        attrs.push([isEn ? 'Roughness (C / e)' : 'Kekasaran (C / e)', `${link.roughness}`]);
        attrs.push(['Material', link.material || (isEn ? 'Standard' : 'Standar')]);
        attrs.push([
          isEn ? 'Installation Year' : 'Tahun Pasang',
          link.installYear ? String(link.installYear) : '—',
        ]);
      } else if (link.type === 'pump') {
        attrs.push([
          isEn ? 'Curve / Power' : 'Kurva / Daya',
          link.curveId || `${link.power ?? 0} kW`,
        ]);
        attrs.push([isEn ? 'Relative Speed' : 'Kecepatan Relatif', `${link.speed}×`]);
        attrs.push([isEn ? 'Efficiency' : 'Efisiensi', `${link.efficiency}%`]);
      } else {
        attrs.push([isEn ? 'Valve Type' : 'Tipe Katup', link.valveType]);
        attrs.push(['Diameter', `${link.diameter} ${conv.diamLabel}`]);
        attrs.push(['Setting', `${link.setting}`]);
      }
      if (link.customAttributes) {
        Object.entries(link.customAttributes).forEach(([k, v]) => {
          attrs.push([`${isEn ? 'Attr' : 'Atribut'}: ${k}`, String(v)]);
        });
      }

      const simMetrics: Array<[string, string]> = lr
        ? [
            [isEn ? 'Flow' : 'Debit', `${lr.flow.toFixed(2)} ${conv.flowLabel}`],
            [isEn ? 'Velocity' : 'Kecepatan', `${lr.velocity.toFixed(2)} ${conv.velocityLabel}`],
            ['Unit Headloss', `${lr.unitHeadloss.toFixed(2)} m/km`],
            [isEn ? 'Actual Status' : 'Status Simulasi', lr.status],
          ]
        : [];

      return {
        title: `${isEn ? 'Link Detail' : 'Detail Link'} · ${link.id}`,
        subtitle: `${link.type.toUpperCase()} (${link.fromNode} → ${link.toNode})`,
        center,
        polyline: poly.length >= 2 ? poly : null,
        attrs,
        simMetrics,
        focusAsset: { kind: 'link' as const, id: link.id },
      };
    }

    if (target.kind === 'customer') {
      const cp = network.customerPoints?.[target.id];
      if (!cp) return null;
      const allocNode = cp.allocatedNodeId ? timestep?.nodes[cp.allocatedNodeId] : undefined;
      const attrs: Array<[string, string]> = [
        [isEn ? 'Customer ID' : 'ID Sambungan', cp.id],
        [isEn ? 'Customer Name' : 'Nama Pelanggan', cp.label],
        [isEn ? 'Account No. (SR)' : 'No. Sambungan (SR)', cp.customerNumber || '—'],
        [
          isEn ? 'Tariff Class' : 'Golongan Tarif',
          cp.tariffClass || (isEn ? 'Residential' : 'Rumah Tangga'),
        ],
        [
          isEn ? 'Monthly Usage' : 'Pemakaian Bulanan',
          cp.monthlyUsageM3 !== undefined ? `${cp.monthlyUsageM3} m³/${isEn ? 'mo' : 'bln'}` : '—',
        ],
        ['Base Demand', `${cp.baseDemand.toFixed(3)} ${conv.flowLabel}`],
        [isEn ? 'Meter Status' : 'Status Meter', cp.meterStatus || (isEn ? 'Active' : 'Aktif')],
        [
          isEn ? 'Allocated Junction' : 'Alokasi Junction',
          cp.allocatedNodeId || (isEn ? 'Unallocated' : 'Belum Dialokasikan'),
        ],
        [isEn ? 'Allocated Pipe' : 'Alokasi Pipa', cp.allocatedPipeId || '—'],
        [isEn ? 'Zone / DMA' : 'Zona DMA', cp.zone || '—'],
        [isEn ? 'Coordinates' : 'Koordinat', `${cp.lat.toFixed(6)}, ${cp.lng.toFixed(6)}`],
      ];
      const simMetrics: Array<[string, string]> = allocNode
        ? [
            [
              isEn ? 'Service Pressure (Node)' : 'Tekanan Layanan (Node)',
              `${allocNode.pressure.toFixed(2)} ${conv.pressureLabel}`,
            ],
            ['Hydraulic Head', `${allocNode.head.toFixed(2)} ${conv.lengthLabel}`],
            ['Water Age', `${allocNode.waterAge.toFixed(1)} ${isEn ? 'hr' : 'jam'}`],
          ]
        : [];
      return {
        title: `${isEn ? 'Customer Point Detail' : 'Detail Pelanggan'} · ${cp.id}`,
        subtitle: `${cp.label}${cp.zone ? ` · ${cp.zone}` : ''}`,
        center: { lat: cp.lat, lng: cp.lng },
        polyline: null as Array<[number, number]> | null,
        attrs,
        simMetrics,
        focusAsset: undefined,
      };
    }

    // Zone target
    const zones = computeZoneSummaries(network);
    const zone = zones.find((z) => z.name === target.id);
    if (!zone) return null;
    const zoneNodes = Object.values(network.nodes).filter(
      (n) => ((n.tag || '').trim() || 'DMA Utama') === zone.name
    );
    const centroid =
      zoneNodes.length > 0
        ? {
            lat: zoneNodes.reduce((s, n) => s + n.lat, 0) / zoneNodes.length,
            lng: zoneNodes.reduce((s, n) => s + n.lng, 0) / zoneNodes.length,
          }
        : { lat: -6.9147, lng: 107.6098 };

    return {
      title: `${isEn ? 'DMA Zone Detail' : 'Detail Zona DMA'} · ${zone.name}`,
      subtitle: `${zone.nodeCount} Node · ${zone.linkCount} Link · ${zone.customerCount} ${isEn ? 'Customers' : 'SR'}`,
      center: centroid,
      polyline: null as Array<[number, number]> | null,
      attrs: [
        [isEn ? 'Zone Name' : 'Nama Zona', zone.name],
        [isEn ? 'Node Count' : 'Jumlah Node', String(zone.nodeCount)],
        [isEn ? 'Link Count' : 'Jumlah Link', String(zone.linkCount)],
        [isEn ? 'Customer Points (SR)' : 'Titik Pelanggan (SR)', String(zone.customerCount)],
        [
          isEn ? 'Total Base Demand' : 'Total Demand Dasar',
          `${zone.totalDemand.toFixed(2)} ${conv.flowLabel}`,
        ],
        [
          isEn ? 'Centroid Coordinates' : 'Koordinat Sentroid',
          `${centroid.lat.toFixed(5)}, ${centroid.lng.toFixed(5)}`,
        ],
      ],
      simMetrics: [] as Array<[string, string]>,
      focusAsset: undefined,
    };
  }, [target, network, timestep, isEn]);

  useEffect(() => {
    if (!info || !miniMapDivRef.current) return;

    if (miniMapInstanceRef.current) {
      miniMapInstanceRef.current.remove();
      miniMapInstanceRef.current = null;
    }

    const map = L.map(miniMapDivRef.current, {
      center: [info.center.lat, info.center.lng],
      zoom: target?.kind === 'zone' ? 14 : 16,
      zoomControl: false,
      attributionControl: false,
      dragging: true,
      scrollWheelZoom: true,
    });

    if (!network.coordinateBounds?.isSchematic) {
      const tileUrl = darkMode
        ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
        : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
      L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(map);
    }

    if (info.polyline) {
      L.polyline(info.polyline, { color: '#0284c7', weight: 5, opacity: 0.9 }).addTo(map);
      map.fitBounds(L.latLngBounds(info.polyline), { padding: [24, 24], maxZoom: 17 });
    }

    L.circleMarker([info.center.lat, info.center.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 2.5,
      fillColor: '#06b6d4',
      fillOpacity: 0.95,
    }).addTo(map);

    miniMapInstanceRef.current = map;
    setTimeout(() => map.invalidateSize(), 60);

    return () => {
      map.remove();
      miniMapInstanceRef.current = null;
    };
  }, [info, target?.kind, darkMode, network.coordinateBounds?.isSchematic]);

  if (!target || !info) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={info.title}
      className="fixed inset-0 z-[940] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-sky-800 rounded-xl shadow-2xl overflow-hidden text-xs"
      >
        <div className="px-4 py-3 border-b border-sky-100 dark:border-sky-900/60 bg-sky-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {info.title}
            </h2>
            <p className="text-[11px] text-sky-700 dark:text-cyan-300 truncate">{info.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close Asset Detail' : 'Tutup Detail Aset'}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[78vh] overflow-y-auto">
          {/* Embedded Mini-Map */}
          <div className="relative rounded-lg overflow-hidden border border-sky-200 dark:border-sky-800/80 h-44 bg-sky-50 dark:bg-slate-950">
            <div ref={miniMapDivRef} className="w-full h-full" />
            <div className="absolute bottom-2 left-2 z-[400] px-2 py-1 rounded bg-white/90 dark:bg-slate-900/90 border border-sky-200 dark:border-sky-800 text-[10px] font-mono tabular-nums text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <MapPin className="w-3 h-3 text-sky-600 dark:text-cyan-400" />
              <span>
                {info.center.lat.toFixed(5)}, {info.center.lng.toFixed(5)}
              </span>
            </div>
          </div>

          {/* Simulation Metrics (when available) */}
          {info.simMetrics.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-cyan-300 mb-1.5">
                {isEn ? 'Latest Simulation Results' : 'Hasil Simulasi Terkini'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {info.simMetrics.map(([k, v]) => (
                  <div
                    key={k}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/70"
                  >
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{k}</div>
                    <div className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {v}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Full Attribute List */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              {isEn ? 'Full Element Attributes' : 'Atribut Lengkap Elemen'}
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {info.attrs.map(([k, v]) => (
                <div key={k} className="px-3 py-1.5 flex items-center justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">{k}</span>
                  <span className="font-mono text-right text-slate-900 dark:text-slate-100 tabular-nums break-all">
                    {v}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-sky-100 dark:border-sky-900/60 bg-sky-50/50 dark:bg-slate-950/60 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              onFocusMainMap(
                info.center.lat,
                info.center.lng,
                info.focusAsset?.kind,
                info.focusAsset?.id
              );
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md shadow-xs"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{isEn ? 'Focus on Main Map' : 'Fokus di Peta Utama'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isEn ? 'Close' : 'Tutup'}
          </button>
        </div>
      </div>
    </div>
  );
};
