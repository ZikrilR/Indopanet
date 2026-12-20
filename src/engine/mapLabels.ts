import { HydraulicNetwork, MapLabelItem } from './types';

export interface AddMapLabelInput {
  text: string;
  lat: number;
  lng: number;
  anchorNodeId?: string;
}

export interface UpdateMapLabelPatch {
  text?: string;
  lat?: number;
  lng?: number;
  anchorNodeId?: string | null;
}

/** Sanitize user-entered label text for EPANET [LABELS] storage. */
export function sanitizeMapLabelText(text: string): string {
  return (text || '').replace(/[\r\n\t]+/g, ' ').trim();
}

/** Escape HTML entities before injecting label text into a Leaflet divIcon. */
export function escapeLabelHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function generateNextLabelId(existing: MapLabelItem[]): string {
  const used = new Set(existing.map((l) => l.id));
  let idx = existing.length + 1;
  while (used.has(`LBL_${idx}`)) {
    idx++;
  }
  return `LBL_${idx}`;
}

export function resolveMapLabelCoords(
  network: HydraulicNetwork,
  label: MapLabelItem
): { lat: number; lng: number } | null {
  if (Number.isFinite(label.lat) && Number.isFinite(label.lng)) {
    return { lat: label.lat, lng: label.lng };
  }
  if (label.anchorNodeId) {
    const anchor = network.nodes[label.anchorNodeId];
    if (anchor && Number.isFinite(anchor.lat) && Number.isFinite(anchor.lng)) {
      return { lat: anchor.lat + 0.0004, lng: anchor.lng + 0.0004 };
    }
  }
  return null;
}

export function addMapLabel(
  network: HydraulicNetwork,
  input: AddMapLabelInput
): HydraulicNetwork {
  const text = sanitizeMapLabelText(input.text);
  if (!text) return network;

  const anchorId =
    input.anchorNodeId && network.nodes[input.anchorNodeId]
      ? input.anchorNodeId
      : undefined;

  let lat = input.lat;
  let lng = input.lng;
  if ((!Number.isFinite(lat) || !Number.isFinite(lng)) && anchorId) {
    const anchor = network.nodes[anchorId];
    lat = anchor.lat + 0.00035;
    lng = anchor.lng + 0.00035;
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return network;
  }

  const existing = network.mapLabels || [];
  const nextItem: MapLabelItem = {
    id: generateNextLabelId(existing),
    text,
    lat,
    lng,
    ...(anchorId ? { anchorNodeId: anchorId } : {}),
  };

  return {
    ...network,
    mapLabels: [...existing, nextItem],
  };
}

export function updateMapLabel(
  network: HydraulicNetwork,
  id: string,
  patch: UpdateMapLabelPatch
): HydraulicNetwork {
  const existing = network.mapLabels || [];
  let changed = false;

  const nextLabels = existing.map((item) => {
    if (item.id !== id) return item;
    const next: MapLabelItem = { ...item };

    if (typeof patch.text === 'string') {
      const cleaned = sanitizeMapLabelText(patch.text);
      if (cleaned && cleaned !== item.text) {
        next.text = cleaned;
        changed = true;
      }
    }
    if (typeof patch.lat === 'number' && Number.isFinite(patch.lat) && patch.lat !== item.lat) {
      next.lat = patch.lat;
      changed = true;
    }
    if (typeof patch.lng === 'number' && Number.isFinite(patch.lng) && patch.lng !== item.lng) {
      next.lng = patch.lng;
      changed = true;
    }
    if (patch.anchorNodeId === null || patch.anchorNodeId === '') {
      if (item.anchorNodeId !== undefined) {
        delete next.anchorNodeId;
        changed = true;
      }
    } else if (
      typeof patch.anchorNodeId === 'string' &&
      network.nodes[patch.anchorNodeId] &&
      patch.anchorNodeId !== item.anchorNodeId
    ) {
      next.anchorNodeId = patch.anchorNodeId;
      changed = true;
    }

    return next;
  });

  if (!changed) return network;
  return {
    ...network,
    mapLabels: nextLabels,
  };
}

export function moveMapLabel(
  network: HydraulicNetwork,
  id: string,
  lat: number,
  lng: number
): HydraulicNetwork {
  return updateMapLabel(network, id, { lat, lng });
}

export function removeMapLabel(
  network: HydraulicNetwork,
  id: string
): HydraulicNetwork {
  const existing = network.mapLabels || [];
  const nextLabels = existing.filter((item) => item.id !== id);
  if (nextLabels.length === existing.length) return network;
  return {
    ...network,
    mapLabels: nextLabels,
  };
}
