import {
  ControlRule,
  Curve,
  HydraulicNetwork,
  NetworkLink,
  NetworkNode,
  Pattern,
  SimulationOptions,
} from './types';
import { repairNetworkInvariants } from './topologyInvariants';
import { exportToInp } from './inpExporter';
import { parseInpFile } from './inpParser';

export type CollabRole = 'owner' | 'editor' | 'viewer';

export type CollabPatchOpType =
  | 'upsert_node'
  | 'delete_node'
  | 'upsert_link'
  | 'delete_link'
  | 'upsert_pattern'
  | 'delete_pattern'
  | 'upsert_curve'
  | 'delete_curve'
  | 'update_options'
  | 'update_controls';

export interface CollabPatchOp {
  id: string;
  opType: CollabPatchOpType;
  assetId: string;
  data?: unknown;
  authorId: string;
  authorName: string;
  baseVersion: number;
  clientTimestampMs: number;
}

export interface CollabConflict {
  id: string;
  assetKind: 'node' | 'link' | 'pattern' | 'curve' | 'options' | 'controls';
  assetId: string;
  reason: 'delete_vs_connect' | 'concurrent_edit' | 'missing_endpoint';
  resolution: 'preserved_node_for_link' | 'quarantined_orphan_link' | 'last_write_wins' | 'skipped_invalid';
  messageId: string;
  messageEn: string;
  authorName: string;
  timestampMs: number;
}

export interface CollabAssetLock {
  assetId: string;
  ownerUid: string;
  ownerName: string;
  color: string;
  expiresAtMs: number;
}

export interface RemotePresence {
  userId: string;
  displayName: string;
  color: string;
  lat: number;
  lng: number;
  selectedAssetId?: string;
  lockedAssetId?: string;
  updatedAtMs: number;
}

export interface SpatialComment {
  id: string;
  projectId: string;
  authorId: string;
  authorName: string;
  text: string;
  lat: number;
  lng: number;
  assetId?: string;
  status: 'open' | 'resolved';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ProjectRevisionMeta {
  id: string;
  projectId: string;
  label: string;
  notes: string;
  authorId: string;
  authorName: string;
  nodeCount: number;
  linkCount: number;
  inpContent: string;
  createdAtMs: number;
}

export interface CollabMemberRecord {
  uid: string;
  displayName: string;
  role: CollabRole;
  addedBy: string;
  joinedAtMs: number;
}

export const COLLAB_LOCK_TTL_MS = 60_000;
export const COLLAB_MAX_PATCH_PAYLOAD_CHARS = 120_000;
export const COLLAB_SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

const PEER_COLORS = [
  '#0E7490',
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#EA580C',
  '#059669',
  '#CA8A04',
  '#4F46E5',
];

export function pickCollaboratorColor(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i += 1) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  return PEER_COLORS[hash % PEER_COLORS.length];
}

export function sanitizeCollabId(raw: string, fallback = 'proj'): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  if (!cleaned) return `${fallback}-${Date.now().toString(36)}`;
  return cleaned;
}

export function isValidCollabId(id: string): boolean {
  return typeof id === 'string' && COLLAB_SAFE_ID_REGEX.test(id);
}

export function isValidGeoLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function makePatchId(prefix = 'op'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeCollabId(`${prefix}_${Date.now().toString(36)}_${rand}`, 'op');
}

function stableJson(val: unknown): string {
  if (val === null || val === undefined) return 'null';
  if (typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map(stableJson).join(',')}]`;
  const rec = val as Record<string, unknown>;
  const keys = Object.keys(rec).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(rec[k])}`).join(',')}}`;
}

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

/**
 * Computes granular per-asset diff operations between two HydraulicNetwork snapshots.
 * Avoids re-sending the entire project JSON when only a single node/link/parameter changes.
 */
export function computeNetworkDiff(
  prev: HydraulicNetwork,
  next: HydraulicNetwork,
  meta: { authorId: string; authorName: string; baseVersion: number; nowMs?: number }
): CollabPatchOp[] {
  const nowMs = meta.nowMs ?? Date.now();
  const ops: CollabPatchOp[] = [];

  const pushOp = (opType: CollabPatchOpType, assetId: string, data?: unknown) => {
    ops.push({
      id: makePatchId(opType.slice(0, 6)),
      opType,
      assetId,
      ...(data !== undefined ? { data: deepClone(data) } : {}),
      authorId: meta.authorId,
      authorName: meta.authorName,
      baseVersion: meta.baseVersion,
      clientTimestampMs: nowMs,
    });
  };

  // Nodes
  for (const id of Object.keys(next.nodes)) {
    const prevNode = prev.nodes[id];
    const nextNode = next.nodes[id];
    if (!prevNode || stableJson(prevNode) !== stableJson(nextNode)) {
      pushOp('upsert_node', id, nextNode);
    }
  }
  for (const id of Object.keys(prev.nodes)) {
    if (!next.nodes[id]) {
      pushOp('delete_node', id);
    }
  }

  // Links
  for (const id of Object.keys(next.links)) {
    const prevLink = prev.links[id];
    const nextLink = next.links[id];
    if (!prevLink || stableJson(prevLink) !== stableJson(nextLink)) {
      pushOp('upsert_link', id, nextLink);
    }
  }
  for (const id of Object.keys(prev.links)) {
    if (!next.links[id]) {
      pushOp('delete_link', id);
    }
  }

  // Patterns
  for (const id of Object.keys(next.patterns)) {
    if (!prev.patterns[id] || stableJson(prev.patterns[id]) !== stableJson(next.patterns[id])) {
      pushOp('upsert_pattern', id, next.patterns[id]);
    }
  }
  for (const id of Object.keys(prev.patterns)) {
    if (!next.patterns[id]) {
      pushOp('delete_pattern', id);
    }
  }

  // Curves
  for (const id of Object.keys(next.curves)) {
    if (!prev.curves[id] || stableJson(prev.curves[id]) !== stableJson(next.curves[id])) {
      pushOp('upsert_curve', id, next.curves[id]);
    }
  }
  for (const id of Object.keys(prev.curves)) {
    if (!next.curves[id]) {
      pushOp('delete_curve', id);
    }
  }

  // Options
  if (stableJson(prev.options) !== stableJson(next.options)) {
    pushOp('update_options', 'options', next.options);
  }

  // Controls & Rules
  const prevControlsSig = stableJson({ controls: prev.controls, rules: prev.rules ?? [] });
  const nextControlsSig = stableJson({ controls: next.controls, rules: next.rules ?? [] });
  if (prevControlsSig !== nextControlsSig) {
    pushOp('update_controls', 'controls', { controls: next.controls, rules: next.rules ?? [] });
  }

  return ops;
}

export function serializePatchOps(ops: CollabPatchOp[]): string {
  const raw = JSON.stringify(ops);
  if (raw.length > COLLAB_MAX_PATCH_PAYLOAD_CHARS) {
    throw new Error(
      `Patch payload (${raw.length} chars) exceeds limit (${COLLAB_MAX_PATCH_PAYLOAD_CHARS}). Gunakan sinkronisasi snapshot penuh.`
    );
  }
  return raw;
}

export function deserializePatchOps(payloadJson: string): CollabPatchOp[] {
  try {
    const parsed = JSON.parse(payloadJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CollabPatchOp =>
        item &&
        typeof item === 'object' &&
        typeof item.opType === 'string' &&
        typeof item.assetId === 'string'
    );
  } catch {
    return [];
  }
}

export interface ApplyPatchesResult {
  network: HydraulicNetwork;
  appliedCount: number;
  conflicts: CollabConflict[];
  repairedMessages: string[];
}

function isLinkReferencingNode(link: NetworkLink, nodeId: string): boolean {
  return link.fromNode === nodeId || link.toNode === nodeId;
}

/**
 * Applies remote or merged granular patches while enforcing EPANET 2.2 WASM topology integrity.
 * Key conflict rule (delete-vs-connect):
 * - If a delete_node arrives for a node still referenced by a link added/kept concurrently,
 *   we PRESERVE the node (avoiding dangling/orphan links) and emit a conflict notice.
 * - If an upsert_link arrives referencing a node that doesn't exist (and cannot be restored),
 *   we quarantine (skip) the link and emit a conflict notice.
 */
export function applyNetworkPatchesWithConflictResolution(
  baseNetwork: HydraulicNetwork,
  ops: CollabPatchOp[],
  options?: { localLastEditedMs?: Record<string, number>; localAuthorId?: string; localNodeBackup?: Record<string, NetworkNode> }
): ApplyPatchesResult {
  const next: HydraulicNetwork = deepClone(baseNetwork);
  const conflicts: CollabConflict[] = [];
  const localLastEdited = options?.localLastEditedMs ?? {};
  const nodeBackup = options?.localNodeBackup ?? baseNetwork.nodes;
  let appliedCount = 0;

  // Deterministic ordering: upserts of nodes first, then links, then deletes so link endpoints resolve cleanly
  const phaseOrder: Record<CollabPatchOpType, number> = {
    upsert_node: 1,
    upsert_pattern: 1,
    upsert_curve: 1,
    update_options: 1,
    upsert_link: 2,
    update_controls: 2,
    delete_link: 3,
    delete_node: 4,
    delete_pattern: 4,
    delete_curve: 4,
  };

  const ordered = [...ops].sort((a, b) => {
    const pDiff = (phaseOrder[a.opType] ?? 5) - (phaseOrder[b.opType] ?? 5);
    if (pDiff !== 0) return pDiff;
    if (a.clientTimestampMs !== b.clientTimestampMs) return a.clientTimestampMs - b.clientTimestampMs;
    return a.id.localeCompare(b.id);
  });

  // Collect nodes referenced by incoming upsert_link ops in the same batch
  const linkEndpointsInBatch = new Set<string>();
  for (const op of ordered) {
    if (op.opType === 'upsert_link' && op.data && typeof op.data === 'object') {
      const link = op.data as Partial<NetworkLink>;
      if (typeof link.fromNode === 'string') linkEndpointsInBatch.add(link.fromNode);
      if (typeof link.toNode === 'string') linkEndpointsInBatch.add(link.toNode);
    }
  }

  for (const op of ordered) {
    if (op.opType === 'upsert_node') {
      const candidate = op.data as Partial<NetworkNode> | undefined;
      if (
        !candidate ||
        typeof candidate.id !== 'string' ||
        !isValidGeoLatLng(Number(candidate.lat), Number(candidate.lng))
      ) {
        conflicts.push({
          id: makePatchId('cfl'),
          assetKind: 'node',
          assetId: op.assetId,
          reason: 'missing_endpoint',
          resolution: 'skipped_invalid',
          messageId: `Patch node ${op.assetId} diabaikan karena koordinat tidak valid.`,
          messageEn: `Node patch ${op.assetId} skipped due to invalid coordinates.`,
          authorName: op.authorName,
          timestampMs: op.clientTimestampMs,
        });
        continue;
      }
      const localTs = localLastEdited[op.assetId] ?? 0;
      if (localTs > op.clientTimestampMs && op.authorId !== options?.localAuthorId) {
        conflicts.push({
          id: makePatchId('cfl'),
          assetKind: 'node',
          assetId: op.assetId,
          reason: 'concurrent_edit',
          resolution: 'last_write_wins',
          messageId: `Edit bersamaan pada node ${op.assetId} oleh ${op.authorName}; versi terbaru lokal dipertahankan.`,
          messageEn: `Concurrent edit on node ${op.assetId} by ${op.authorName}; newer local version kept.`,
          authorName: op.authorName,
          timestampMs: op.clientTimestampMs,
        });
        continue;
      }
      next.nodes[op.assetId] = deepClone(candidate as NetworkNode);
      appliedCount += 1;
      continue;
    }

    if (op.opType === 'delete_node') {
      const attachedLinks = Object.values(next.links).filter((l) => isLinkReferencingNode(l, op.assetId));
      if (attachedLinks.length > 0 || linkEndpointsInBatch.has(op.assetId)) {
        // Delete-vs-Connect protection: preserve node to avoid dangling links!
        if (!next.nodes[op.assetId] && nodeBackup[op.assetId]) {
          next.nodes[op.assetId] = deepClone(nodeBackup[op.assetId]);
        }
        const linkList = attachedLinks.map((l) => l.id).slice(0, 3).join(', ');
        conflicts.push({
          id: makePatchId('cfl'),
          assetKind: 'node',
          assetId: op.assetId,
          reason: 'delete_vs_connect',
          resolution: 'preserved_node_for_link',
          messageId: `Konflik topologi: ${op.authorName} menghapus node ${op.assetId}, namun masih terhubung ke link (${linkList || 'baru'}). Node dipertahankan agar tidak yatim.`,
          messageEn: `Topology conflict: ${op.authorName} deleted node ${op.assetId}, but it is connected to link(s) (${linkList || 'new'}). Node preserved to prevent orphan links.`,
          authorName: op.authorName,
          timestampMs: op.clientTimestampMs,
        });
        continue;
      }
      if (next.nodes[op.assetId]) {
        delete next.nodes[op.assetId];
        appliedCount += 1;
      }
      continue;
    }

    if (op.opType === 'upsert_link') {
      const candidate = op.data as Partial<NetworkLink> | undefined;
      if (
        !candidate ||
        typeof candidate.id !== 'string' ||
        typeof candidate.fromNode !== 'string' ||
        typeof candidate.toNode !== 'string' ||
        candidate.fromNode === candidate.toNode
      ) {
        conflicts.push({
          id: makePatchId('cfl'),
          assetKind: 'link',
          assetId: op.assetId,
          reason: 'missing_endpoint',
          resolution: 'skipped_invalid',
          messageId: `Patch link ${op.assetId} diabaikan karena definisi ujung tidak valid.`,
          messageEn: `Link patch ${op.assetId} skipped due to invalid endpoint definition.`,
          authorName: op.authorName,
          timestampMs: op.clientTimestampMs,
        });
        continue;
      }
      // Restore deleted node from backup if another peer connected to it concurrently
      const missingFrom = !next.nodes[candidate.fromNode];
      const missingTo = !next.nodes[candidate.toNode];
      if ((missingFrom && !nodeBackup[candidate.fromNode]) || (missingTo && !nodeBackup[candidate.toNode])) {
        conflicts.push({
          id: makePatchId('cfl'),
          assetKind: 'link',
          assetId: op.assetId,
          reason: 'delete_vs_connect',
          resolution: 'quarantined_orphan_link',
          messageId: `Link ${op.assetId} dari ${op.authorName} dikarantina karena node ujung (${missingFrom ? candidate.fromNode : candidate.toNode}) telah dihapus.`,
          messageEn: `Link ${op.assetId} from ${op.authorName} quarantined because endpoint node (${missingFrom ? candidate.fromNode : candidate.toNode}) was deleted.`,
          authorName: op.authorName,
          timestampMs: op.clientTimestampMs,
        });
        continue;
      }
      if (missingFrom && nodeBackup[candidate.fromNode]) {
        next.nodes[candidate.fromNode] = deepClone(nodeBackup[candidate.fromNode]);
      }
      if (missingTo && nodeBackup[candidate.toNode]) {
        next.nodes[candidate.toNode] = deepClone(nodeBackup[candidate.toNode]);
      }
      const localTs = localLastEdited[op.assetId] ?? 0;
      if (localTs > op.clientTimestampMs && op.authorId !== options?.localAuthorId) {
        conflicts.push({
          id: makePatchId('cfl'),
          assetKind: 'link',
          assetId: op.assetId,
          reason: 'concurrent_edit',
          resolution: 'last_write_wins',
          messageId: `Edit bersamaan pada link ${op.assetId} oleh ${op.authorName}; versi terbaru lokal dipertahankan.`,
          messageEn: `Concurrent edit on link ${op.assetId} by ${op.authorName}; newer local version kept.`,
          authorName: op.authorName,
          timestampMs: op.clientTimestampMs,
        });
        continue;
      }
      next.links[op.assetId] = deepClone(candidate as NetworkLink);
      appliedCount += 1;
      continue;
    }

    if (op.opType === 'delete_link') {
      if (next.links[op.assetId]) {
        delete next.links[op.assetId];
        appliedCount += 1;
      }
      continue;
    }

    if (op.opType === 'upsert_pattern' && op.data && typeof op.data === 'object') {
      next.patterns[op.assetId] = deepClone(op.data as Pattern);
      appliedCount += 1;
      continue;
    }

    if (op.opType === 'delete_pattern') {
      if (next.patterns[op.assetId]) {
        delete next.patterns[op.assetId];
        appliedCount += 1;
      }
      continue;
    }

    if (op.opType === 'upsert_curve' && op.data && typeof op.data === 'object') {
      next.curves[op.assetId] = deepClone(op.data as Curve);
      appliedCount += 1;
      continue;
    }

    if (op.opType === 'delete_curve') {
      if (next.curves[op.assetId]) {
        delete next.curves[op.assetId];
        appliedCount += 1;
      }
      continue;
    }

    if (op.opType === 'update_options' && op.data && typeof op.data === 'object') {
      next.options = deepClone(op.data as SimulationOptions);
      appliedCount += 1;
      continue;
    }

    if (op.opType === 'update_controls' && op.data && typeof op.data === 'object') {
      const bundle = op.data as { controls?: ControlRule[]; rules?: ControlRule[] };
      if (Array.isArray(bundle.controls)) next.controls = deepClone(bundle.controls);
      if (Array.isArray(bundle.rules)) next.rules = deepClone(bundle.rules);
      appliedCount += 1;
    }
  }

  // Final EPANET 2.2 WASM Topology Invariant Gate
  const repair = repairNetworkInvariants(next);
  return {
    network: repair.network,
    appliedCount,
    conflicts,
    repairedMessages: repair.repairedDetails,
  };
}

export function getActiveAssetLocks(
  presences: RemotePresence[],
  selfUid: string,
  nowMs = Date.now(),
  ttlMs = COLLAB_LOCK_TTL_MS
): CollabAssetLock[] {
  const locks: CollabAssetLock[] = [];
  for (const p of presences) {
    if (p.userId === selfUid) continue;
    if (!p.lockedAssetId) continue;
    const expiresAtMs = p.updatedAtMs + ttlMs;
    if (expiresAtMs <= nowMs) continue;
    locks.push({
      assetId: p.lockedAssetId,
      ownerUid: p.userId,
      ownerName: p.displayName,
      color: p.color,
      expiresAtMs,
    });
  }
  return locks;
}

export function createRevisionSnapshot(
  projectId: string,
  network: HydraulicNetwork,
  meta: { label: string; notes?: string; authorId: string; authorName: string; nowMs?: number }
): ProjectRevisionMeta {
  const nowMs = meta.nowMs ?? Date.now();
  const inpContent = exportToInp(network);
  return {
    id: makePatchId('rev'),
    projectId: sanitizeCollabId(projectId, 'proj'),
    label: (meta.label || 'Snapshot').trim().slice(0, 100),
    notes: (meta.notes || '').trim().slice(0, 400),
    authorId: meta.authorId,
    authorName: meta.authorName.slice(0, 100),
    nodeCount: Object.keys(network.nodes).length,
    linkCount: Object.keys(network.links).length,
    inpContent,
    createdAtMs: nowMs,
  };
}

export function restoreNetworkFromRevision(
  revision: ProjectRevisionMeta,
  currentNetwork: HydraulicNetwork
): HydraulicNetwork {
  const parsed = parseInpFile(revision.inpContent, `${revision.label}.inp`);
  const merged: HydraulicNetwork = {
    ...parsed,
    id: currentNetwork.id,
    name: currentNetwork.name,
    description: currentNetwork.description,
    customerPoints: currentNetwork.customerPoints,
    zones: currentNetwork.zones,
    bookmarks: currentNetwork.bookmarks,
    demandScenarios: currentNetwork.demandScenarios,
    coordinateBounds: parsed.coordinateBounds?.isSchematic
      ? currentNetwork.coordinateBounds ?? parsed.coordinateBounds
      : parsed.coordinateBounds,
  };
  return repairNetworkInvariants(merged).network;
}

export function summarizeDiffOps(ops: CollabPatchOp[], lang: 'id' | 'en'): string {
  if (ops.length === 0) return lang === 'id' ? 'Tidak ada perubahan' : 'No changes';
  let nodes = 0;
  let links = 0;
  let other = 0;
  for (const op of ops) {
    if (op.opType === 'upsert_node' || op.opType === 'delete_node') nodes += 1;
    else if (op.opType === 'upsert_link' || op.opType === 'delete_link') links += 1;
    else other += 1;
  }
  const parts: string[] = [];
  if (nodes > 0) parts.push(`${nodes} node`);
  if (links > 0) parts.push(`${links} link`);
  if (other > 0) parts.push(lang === 'id' ? `${other} pengaturan` : `${other} config`);
  return parts.join(', ');
}

export function buildCloudShareUrl(origin: string, pathname: string, projectId: string): string {
  const safeId = sanitizeCollabId(projectId);
  const cleanOrigin = (origin || '').replace(/\/+$/, '');
  const cleanPath = pathname || '/';
  const sep = cleanPath.includes('?') ? '&' : '?';
  return `${cleanOrigin}${cleanPath}${sep}cloudProject=${encodeURIComponent(safeId)}`;
}

export function parseCloudProjectIdFromSearch(search: string): string | null {
  try {
    const params = new URLSearchParams(search || '');
    const raw = params.get('cloudProject');
    if (!raw) return null;
    const trimmed = raw.trim();
    return isValidCollabId(trimmed) ? trimmed : null;
  } catch {
    return null;
  }
}

export function findActiveLockForAsset(
  locks: CollabAssetLock[],
  assetId: string | null | undefined
): CollabAssetLock | null {
  if (!assetId) return null;
  return locks.find((lk) => lk.assetId === assetId) ?? null;
}

export function hitTestSpatialCommentPin(
  clickX: number,
  clickY: number,
  pins: Array<{ id: string; x: number; y: number }>,
  hitRadiusPx = 14
): string | null {
  if (!Number.isFinite(clickX) || !Number.isFinite(clickY)) return null;
  let bestId: string | null = null;
  let bestDistSq = hitRadiusPx * hitRadiusPx;
  // Pin head circle center is rendered 12px above anchor coordinate (x, y)
  for (let i = pins.length - 1; i >= 0; i -= 1) {
    const p = pins[i];
    const dx = clickX - p.x;
    const dy = clickY - (p.y - 12);
    const distSq = dx * dx + dy * dy;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      bestId = p.id;
    }
  }
  return bestId;
}

