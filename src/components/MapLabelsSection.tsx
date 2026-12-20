import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  MapPin,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import { HydraulicNetwork, MapLabelItem } from '../engine/types';
import { AddMapLabelInput, UpdateMapLabelPatch } from '../engine/mapLabels';

export interface MapLabelsSectionProps {
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  showMapLabels: boolean;
  onToggleShowMapLabels: () => void;
  currentViewport?: { lat: number; lng: number; zoom: number };
  onAddMapLabel: (input: AddMapLabelInput) => void;
  onUpdateMapLabel: (id: string, patch: UpdateMapLabelPatch) => void;
  onRemoveMapLabel: (id: string) => void;
  onZoomToCoords?: (lat: number, lng: number, zoom?: number) => void;
}

export const MapLabelsSection: React.FC<MapLabelsSectionProps> = ({
  lang,
  network,
  showMapLabels,
  onToggleShowMapLabels,
  currentViewport,
  onAddMapLabel,
  onUpdateMapLabel,
  onRemoveMapLabel,
  onZoomToCoords,
}) => {
  const isEn = lang === 'en';
  const [expanded, setExpanded] = useState(false);
  const [newText, setNewText] = useState('');
  const [anchorNodeId, setAnchorNodeId] = useState('');

  const labels: MapLabelItem[] = network.mapLabels || [];

  const activeNodeIds = useMemo(
    () =>
      Object.values(network.nodes)
        .filter((n) => n.enabled !== false)
        .map((n) => n.id)
        .sort((a, b) => a.localeCompare(b)),
    [network.nodes]
  );

  const handleAdd = () => {
    const trimmed = newText.trim();
    if (!trimmed) return;

    let lat = currentViewport?.lat;
    let lng = currentViewport?.lng;

    if (anchorNodeId && network.nodes[anchorNodeId]) {
      const n = network.nodes[anchorNodeId];
      lat = n.lat + 0.00045;
      lng = n.lng + 0.00045;
    } else if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      const firstNode = Object.values(network.nodes).find((n) => n.enabled !== false);
      lat = firstNode ? firstNode.lat + 0.00045 : -6.9175;
      lng = firstNode ? firstNode.lng + 0.00045 : 107.6191;
    }

    onAddMapLabel({
      text: trimmed,
      lat,
      lng,
      ...(anchorNodeId ? { anchorNodeId } : {}),
    });
    setNewText('');
  };

  return (
    <section
      data-testid="map-labels-section"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
        <button
          type="button"
          data-testid="map-labels-toggle"
          onClick={() => setExpanded((v) => !v)}
          className="flex-1 flex items-center gap-1.5 text-left text-[11px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
        >
          <Tag className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400 shrink-0" />
          <span>{isEn ? 'Map Labels [LABELS]' : 'Label Peta [LABELS]'}</span>
          <span className="ml-1 font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
            ({labels.length})
          </span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="map-labels-visibility-btn"
            onClick={onToggleShowMapLabels}
            title={
              showMapLabels
                ? isEn
                  ? 'Hide labels on map'
                  : 'Sembunyikan label di peta'
                : isEn
                  ? 'Show labels on map'
                  : 'Tampilkan label di peta'
            }
            className={`p-1 rounded transition-colors cursor-pointer ${
              showMapLabels
                ? 'text-[#0E7490] dark:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-950/40'
                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {showMapLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Tutup' : 'Buka'}
            className="p-0.5 text-slate-400 cursor-pointer"
          >
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-2 space-y-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
          <div className="space-y-1.5">
            <input
              type="text"
              data-testid="map-label-input"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              placeholder={isEn ? 'e.g. North Zone DMA' : 'Contoh: Zona Utara DMA 1'}
              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-[11px]"
            />
            <div className="flex items-center gap-1.5">
              <select
                data-testid="map-label-anchor"
                value={anchorNodeId}
                onChange={(e) => setAnchorNodeId(e.target.value)}
                className="flex-1 min-w-0 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[10.5px] text-slate-800 dark:text-slate-200"
              >
                <option value="">
                  {isEn ? '— Center of view —' : '— Tengah layar peta —'}
                </option>
                {activeNodeIds.map((nid) => (
                  <option key={nid} value={nid}>
                    {isEn ? `Anchor: ${nid}` : `Jangkar: ${nid}`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="map-label-add-btn"
                onClick={handleAdd}
                disabled={!newText.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0E7490] hover:bg-[#0c627a] disabled:opacity-45 text-white font-semibold text-[10.5px] shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-3 h-3" />
                <span>{isEn ? 'Add' : 'Tambah'}</span>
              </button>
            </div>
          </div>

          {labels.length === 0 ? (
            <p className="text-[10px] text-slate-500 dark:text-slate-400 italic py-1">
              {isEn
                ? 'No map labels yet. Labels sync automatically with .inp [LABELS].'
                : 'Belum ada label peta. Otomatis ikut tersimpan di berkas .inp [LABELS].'}
            </p>
          ) : (
            <div
              data-testid="map-labels-list"
              className="max-h-40 overflow-y-auto rounded border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 bg-slate-50/60 dark:bg-slate-950/50"
            >
              {labels.map((lbl) => (
                <div
                  key={lbl.id}
                  data-testid={`map-label-row-${lbl.id}`}
                  className="flex items-center gap-1 px-1.5 py-1"
                >
                  <input
                    type="text"
                    value={lbl.text}
                    aria-label={isEn ? `Edit label ${lbl.id}` : `Ubah label ${lbl.id}`}
                    onChange={(e) => onUpdateMapLabel(lbl.id, { text: e.target.value })}
                    className="flex-1 min-w-0 px-1.5 py-0.5 rounded border border-transparent focus:border-[#0E7490] bg-transparent focus:bg-white dark:focus:bg-slate-900 text-[10.5px] text-slate-800 dark:text-slate-100 outline-none"
                  />
                  {lbl.anchorNodeId && (
                    <span
                      title={isEn ? `Anchored to ${lbl.anchorNodeId}` : `Terjangkar ke ${lbl.anchorNodeId}`}
                      className="text-[9.5px] font-mono text-slate-400 shrink-0"
                    >
                      {lbl.anchorNodeId}
                    </span>
                  )}
                  {onZoomToCoords && (
                    <button
                      type="button"
                      onClick={() => onZoomToCoords(lbl.lat, lbl.lng, 17)}
                      title={isEn ? 'Focus on map' : 'Fokus di peta'}
                      className="p-0.5 text-slate-400 hover:text-[#0E7490] dark:hover:text-cyan-400 cursor-pointer shrink-0"
                    >
                      <MapPin className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid={`map-label-delete-${lbl.id}`}
                    onClick={() => onRemoveMapLabel(lbl.id)}
                    title={isEn ? 'Delete label' : 'Hapus label'}
                    className="p-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Tip: Drag any label directly on the map to reposition it.'
              : 'Tip: Seret label langsung di peta untuk memindahkan posisinya.'}
          </p>
        </div>
      )}
    </section>
  );
};
