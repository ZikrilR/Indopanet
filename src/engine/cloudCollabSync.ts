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

export type CloudSyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface CollabActivityEntry {
  id: string;
  authorId: string;
  authorName: string;
  summary: string;
  baseVersion: number;
  createdAtMs: number;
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
  projectExtrasJson?: string;
  createdAtMs: number;
}

export interface CollabMemberRecord {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: CollabRole;
  addedBy: string;
  joinedAtMs: number;
}

export interface CollabConnectedUser {
  uid: string;
  displayName: string;
  photoURL?: string;
  connectedAtMs: number;
  updatedAtMs: number;
}

export interface CollaboratorAccessRow {
  uid: string;
  displayName: string;
  photoURL?: string;
  savedRole: CollabRole | null; // null = connected via public link, role not yet saved
  isOwner: boolean;
  isMemberRecord: boolean;
  isConnected: boolean;
}

export const COLLAB_LOCK_TTL_MS = 60_000;
export const COLLAB_ONLINE_THRESHOLD_MS = 120_000;
export const COLLAB_MAX_PATCH_PAYLOAD_CHARS = 120_000;
export const COLLAB_EXTRAS_MAX_CHARS = 200_000;
export const COLLAB_SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const MAX_COLLAB_TEAM_SIZE = 10;
export const COLLAB_TEAM_LIMIT_ERROR_CODE = 'TEAM_LIMIT_REACHED';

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

export function sanitizePhotoUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 500) return undefined;
  if (!trimmed.startsWith('https://')) return undefined;
  return trimmed;
}

export function getAvatarInitials(name: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function getConnectedUserProfileSignature(displayName: string, photoURL?: string): string {
  return `${displayName}\n${sanitizePhotoUrl(photoURL) ?? ''}`;
}

export function computeConnectedUserProfileUpdate(
  existing: { displayName?: unknown; photoURL?: unknown },
  next: { displayName: string; photoURL?: string }
): { displayName?: string; photoURL?: string } | null {
  const safePhoto = sanitizePhotoUrl(next.photoURL);
  const patch: { displayName?: string; photoURL?: string } = {};
  if (String(existing.displayName ?? '') !== next.displayName) {
    patch.displayName = next.displayName;
  }
  if (safePhoto && String(existing.photoURL ?? '') !== safePhoto) {
    patch.photoURL = safePhoto;
  }
  return Object.keys(patch).length > 0 ? patch : null;
}

export function getRegisteredTeamCount(
  ownerUid: string | null | undefined,
  memberUids: string[]
): number {
  const unique = new Set<string>();
  if (ownerUid) unique.add(ownerUid);
  for (const uid of memberUids) {
    if (uid) unique.add(uid);
  }
  return unique.size;
}

export function canAddMemberToTeam(
  ownerUid: string | null | undefined,
  existingMemberUids: string[],
  targetUid: string,
  maxSize = MAX_COLLAB_TEAM_SIZE
): boolean {
  if (!targetUid) return false;
  if (ownerUid && targetUid === ownerUid) return true;
  if (existingMemberUids.includes(targetUid)) return true;
  return getRegisteredTeamCount(ownerUid, existingMemberUids) < maxSize;
}

export function getTeamLimitReachedMessage(
  lang: 'id' | 'en',
  maxSize = MAX_COLLAB_TEAM_SIZE
): string {
  return lang === 'id'
    ? `Batas maksimal tim proyek ini sudah terpenuhi (${maxSize} orang).`
    : `This project's maximum team limit has been reached (${maxSize} people).`;
}

export function isTeamLimitError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return msg.includes(COLLAB_TEAM_LIMIT_ERROR_CODE);
}

export function mergeCollaboratorAccessRows(input: {
  owner: { uid: string; displayName: string; photoURL?: string } | null;
  members: CollabMemberRecord[];
  connectedUsers: CollabConnectedUser[];
}): CollaboratorAccessRow[] {
  const map = new Map<string, CollaboratorAccessRow>();
  const ownerUid = input.owner?.uid ?? null;

  if (input.owner && input.owner.uid) {
    map.set(input.owner.uid, {
      uid: input.owner.uid,
      displayName: input.owner.displayName || input.owner.uid.slice(0, 10),
      photoURL: sanitizePhotoUrl(input.owner.photoURL),
      savedRole: 'owner',
      isOwner: true,
      isMemberRecord: true,
      isConnected: true,
    });
  }

  for (const m of input.members) {
    if (!m.uid) continue;
    const existing = map.get(m.uid);
    if (existing?.isOwner) {
      if (!existing.photoURL) existing.photoURL = sanitizePhotoUrl(m.photoURL);
      continue;
    }
    map.set(m.uid, {
      uid: m.uid,
      displayName: m.displayName || m.uid.slice(0, 10),
      photoURL: sanitizePhotoUrl(m.photoURL),
      savedRole: m.role === 'editor' ? 'editor' : 'viewer',
      isOwner: m.uid === ownerUid,
      isMemberRecord: true,
      isConnected: false,
    });
  }

  for (const c of input.connectedUsers) {
    if (!c.uid) continue;
    const existing = map.get(c.uid);
    const photo = sanitizePhotoUrl(c.photoURL);
    if (existing) {
      if (c.displayName && (existing.displayName === existing.uid.slice(0, 10) || !existing.isOwner)) {
        existing.displayName = c.displayName;
      }
      if (photo) existing.photoURL = photo;
      existing.isConnected = true;
    } else {
      map.set(c.uid, {
        uid: c.uid,
        displayName: c.displayName || c.uid.slice(0, 10),
        photoURL: photo,
        savedRole: null,
        isOwner: c.uid === ownerUid,
        isMemberRecord: false,
        isConnected: true,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.isOwner !== b.isOwner) return a.isOwner ? -1 : 1;
    if ((a.savedRole === null) !== (b.savedRole === null)) return a.savedRole === null ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });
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

export interface ProjectExtrasBundle {
  v: 1;
  customerPoints?: HydraulicNetwork['customerPoints'];
  zones?: HydraulicNetwork['zones'];
  bookmarks?: HydraulicNetwork['bookmarks'];
  demandScenarios?: HydraulicNetwork['demandScenarios'];
}

export function packProjectExtras(network: HydraulicNetwork): {
  json?: string;
  truncated: boolean;
  sizeChars: number;
} {
  const bundle: ProjectExtrasBundle = { v: 1 };
  let hasContent = false;
  if (network.customerPoints && Object.keys(network.customerPoints).length > 0) {
    bundle.customerPoints = network.customerPoints;
    hasContent = true;
  }
  if (Array.isArray(network.zones) && network.zones.length > 0) {
    bundle.zones = network.zones;
    hasContent = true;
  }
  if (Array.isArray(network.bookmarks) && network.bookmarks.length > 0) {
    bundle.bookmarks = network.bookmarks;
    hasContent = true;
  }
  if (Array.isArray(network.demandScenarios) && network.demandScenarios.length > 0) {
    bundle.demandScenarios = network.demandScenarios;
    hasContent = true;
  }
  if (!hasContent) return { truncated: false, sizeChars: 0 };
  const json = JSON.stringify(bundle);
  if (json.length > COLLAB_EXTRAS_MAX_CHARS) {
    return { truncated: true, sizeChars: json.length };
  }
  return { json, truncated: false, sizeChars: json.length };
}

export function unpackProjectExtras(
  raw?: string | null
): Partial<Pick<HydraulicNetwork, 'customerPoints' | 'zones' | 'bookmarks' | 'demandScenarios'>> {
  if (typeof raw !== 'string' || raw.trim().length < 2) return {};
  try {
    const parsed = JSON.parse(raw) as Partial<ProjectExtrasBundle>;
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1) return {};
    const result: Partial<
      Pick<HydraulicNetwork, 'customerPoints' | 'zones' | 'bookmarks' | 'demandScenarios'>
    > = {};
    if (parsed.customerPoints && typeof parsed.customerPoints === 'object' && !Array.isArray(parsed.customerPoints)) {
      result.customerPoints = parsed.customerPoints;
    }
    if (Array.isArray(parsed.zones)) {
      result.zones = parsed.zones;
    }
    if (Array.isArray(parsed.bookmarks)) {
      result.bookmarks = parsed.bookmarks;
    }
    if (Array.isArray(parsed.demandScenarios)) {
      result.demandScenarios = parsed.demandScenarios;
    }
    return result;
  } catch {
    return {};
  }
}

export function formatRelativeActivityTime(
  tsMs: number,
  lang: 'id' | 'en',
  nowMs = Date.now()
): string {
  if (!Number.isFinite(tsMs) || tsMs <= 0) return lang === 'id' ? 'Offline' : 'Offline';
  const diffSec = Math.max(0, Math.floor((nowMs - tsMs) / 1000));
  if (diffSec < 60) return lang === 'id' ? 'baru saja' : 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'id' ? `${diffMin}m lalu` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'id' ? `${diffHr}j lalu` : `${diffHr}h ago`;
  return new Date(tsMs).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US');
}

export function getCollaboratorOnlineStatus(
  uid: string,
  presences: RemotePresence[],
  connectedUsers: CollabConnectedUser[],
  nowMs = Date.now(),
  thresholdMs = COLLAB_ONLINE_THRESHOLD_MS
): { isOnline: boolean; lastSeenMs: number | null; labelId: string; labelEn: string } {
  const presenceTs = presences.find((p) => p.userId === uid)?.updatedAtMs ?? 0;
  const connTs = connectedUsers.find((c) => c.uid === uid)?.updatedAtMs ?? 0;
  const latest = Math.max(presenceTs, connTs);
  if (!latest || !Number.isFinite(latest)) {
    return { isOnline: false, lastSeenMs: null, labelId: 'Offline', labelEn: 'Offline' };
  }
  const isOnline = nowMs - latest <= thresholdMs;
  if (isOnline) {
    return { isOnline: true, lastSeenMs: latest, labelId: 'Online', labelEn: 'Online' };
  }
  return {
    isOnline: false,
    lastSeenMs: latest,
    labelId: `Aktif ${formatRelativeActivityTime(latest, 'id', nowMs)}`,
    labelEn: `Seen ${formatRelativeActivityTime(latest, 'en', nowMs)}`,
  };
}

export function filterSpatialComments(
  comments: SpatialComment[],
  filter: 'all' | 'open' | 'resolved'
): SpatialComment[] {
  if (filter === 'all') return comments;
  return comments.filter((c) => c.status === filter);
}

export function createRevisionSnapshot(
  projectId: string,
  network: HydraulicNetwork,
  meta: { label: string; notes?: string; authorId: string; authorName: string; nowMs?: number }
): ProjectRevisionMeta {
  const nowMs = meta.nowMs ?? Date.now();
  const inpContent = exportToInp(network);
  const packed = packProjectExtras(network);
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
    ...(packed.json ? { projectExtrasJson: packed.json } : {}),
    createdAtMs: nowMs,
  };
}

export function restoreNetworkFromRevision(
  revision: ProjectRevisionMeta,
  currentNetwork: HydraulicNetwork
): HydraulicNetwork {
  const parsed = parseInpFile(revision.inpContent, `${revision.label}.inp`);
  const extras = unpackProjectExtras(revision.projectExtrasJson);
  const merged: HydraulicNetwork = {
    ...parsed,
    id: currentNetwork.id,
    name: currentNetwork.name,
    description: currentNetwork.description,
    customerPoints: extras.customerPoints ?? currentNetwork.customerPoints,
    zones: extras.zones ?? currentNetwork.zones,
    bookmarks: extras.bookmarks ?? currentNetwork.bookmarks,
    demandScenarios: extras.demandScenarios ?? currentNetwork.demandScenarios,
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

export function extractCloudProjectIdInput(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';
  const queryIdx = trimmed.indexOf('?');
  if (queryIdx !== -1 || trimmed.includes('cloudProject=')) {
    const searchPart = queryIdx !== -1 ? trimmed.slice(queryIdx) : `?${trimmed}`;
    const extracted = parseCloudProjectIdFromSearch(searchPart);
    if (extracted) return extracted;
  }
  return sanitizeCollabId(trimmed);
}

interface ParsedFirestoreErrorShape {
  error?: string;
  operationType?: string;
  path?: string | null;
  authInfo?: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
  };
}

export interface CollabErrorContext {
  hostname?: string;
  projectId?: string;
}

export function parseFirebaseAuthErrorCode(raw: string): string | null {
  const match = raw.match(/auth\/[a-z0-9-]+/i);
  return match ? match[0].toLowerCase() : null;
}

export function isUnauthorizedDomainErrorMessage(msg: string | null | undefined): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes('auth/unauthorized-domain') ||
    lower.includes('authorized domains') ||
    lower.includes('belum terdaftar di authorized domains')
  );
}

export function isDesktopUserAgent(userAgent?: string): boolean {
  const ua =
    typeof userAgent === 'string'
      ? userAgent
      : typeof globalThis !== 'undefined' &&
          'navigator' in globalThis &&
          typeof (globalThis as { navigator?: { userAgent?: string } }).navigator?.userAgent ===
            'string'
        ? (globalThis as { navigator: { userAgent: string } }).navigator.userAgent
        : '';
  if (!ua) return true;
  return !/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
}

export function isPopupBlockedErrorMessage(msg: string | null | undefined): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes('auth/popup-blocked') ||
    lower.includes('popup login google diblokir') ||
    lower.includes('popup was blocked')
  );
}

export function isRedirectSessionLostErrorMessage(msg: string | null | undefined): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes('auth/redirect-session-lost') ||
    lower.includes('storage partitioning') ||
    lower.includes('kembali dari google tanpa sesi')
  );
}

export function formatFirestoreCollabError(
  error: unknown,
  lang: 'id' | 'en',
  context?: CollabErrorContext
): string {
  if (isTeamLimitError(error)) {
    return getTeamLimitReachedMessage(lang);
  }
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const codeField =
    error && typeof error === 'object' && 'code' in error && typeof (error as { code?: unknown }).code === 'string'
      ? String((error as { code: string }).code)
      : '';
  let parsed: ParsedFirestoreErrorShape | null = null;
  if (rawMessage.trim().startsWith('{')) {
    try {
      parsed = JSON.parse(rawMessage) as ParsedFirestoreErrorShape;
    } catch {
      parsed = null;
    }
  }

  const baseError = parsed?.error ?? rawMessage;
  const lower = baseError.toLowerCase();
  const authCode = parseFirebaseAuthErrorCode(`${codeField} ${baseError}`);

  if (authCode) {
    const activeHost =
      context?.hostname ||
      (typeof globalThis !== 'undefined' &&
      'location' in globalThis &&
      typeof (globalThis as { location?: { hostname?: string } }).location?.hostname === 'string'
        ? (globalThis as { location: { hostname: string } }).location.hostname
        : '');
    const projectHint = context?.projectId ? ` (${context.projectId})` : '';

    switch (authCode) {
      case 'auth/unauthorized-domain':
        return lang === 'id'
          ? `Domain "${activeHost || 'ini'}" belum terdaftar di Firebase Authorized domains${projectHint}. Tambahkan domain ini di Firebase Console → Authentication → Settings → Authorized domains agar login Google di Vercel berhasil.`
          : `Domain "${activeHost || 'this host'}" is not listed in Firebase Authorized domains${projectHint}. Add this domain under Firebase Console → Authentication → Settings → Authorized domains to enable Google Sign-In on Vercel.`;
      case 'auth/popup-blocked':
        return lang === 'id'
          ? 'Popup login Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu klik Masuk Google lagi (di browser PC, mode redirect lintas-domain diblokir oleh Storage Partitioning).'
          : 'Google sign-in popup was blocked by the browser. Allow pop-ups for this site and click Sign in with Google again (desktop browsers block cross-origin redirect tokens via Storage Partitioning).';
      case 'auth/redirect-session-lost':
        return lang === 'id'
          ? 'Login redirect kembali dari Google tanpa sesi karena browser PC memblokir penyimpanan lintas-domain (Storage Partitioning). Izinkan pop-up pada browser lalu klik "Masuk Google (Popup)" di bawah.'
          : 'Google redirect returned without an active session because your desktop browser blocked cross-origin storage (Storage Partitioning). Allow pop-ups in your browser and click "Sign in with Google (Popup)" below.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
      case 'auth/redirect-cancelled-by-user':
        return lang === 'id'
          ? 'Jendela login Google ditutup sebelum selesai. Silakan klik Masuk Google kembali.'
          : 'The Google sign-in window was closed before completion. Please try signing in again.';
      case 'auth/operation-not-supported-in-this-environment':
        return lang === 'id'
          ? 'Browser atau konteks saat ini tidak mendukung popup login. Buka langsung di tab browser utama atau izinkan pop-up.'
          : 'Popup login is not supported in this browser environment. Open in a standard browser tab or allow pop-ups.';
      case 'auth/operation-not-allowed':
        return lang === 'id'
          ? `Penyedia login Google belum diaktifkan pada proyek Firebase${projectHint}. Aktifkan Google Sign-In di Firebase Console → Authentication → Sign-in method.`
          : `Google Sign-In provider is not enabled on Firebase project${projectHint}. Enable Google under Firebase Console → Authentication → Sign-in method.`;
      case 'auth/network-request-failed':
        return lang === 'id'
          ? 'Permintaan login Google gagal karena koneksi terputus atau ekstensi pemblokir skrip/cookie pihak ketiga.'
          : 'Google sign-in network request failed. Check your connection or browser script/cookie blockers.';
      case 'auth/invalid-api-key':
      case 'auth/api-key-not-valid':
      case 'auth/configuration-not-found':
        return lang === 'id'
          ? 'Konfigurasi Firebase Auth / API Key tidak valid. Periksa firebase-applet-config.json atau variabel VITE_FIREBASE_* di Vercel.'
          : 'Invalid Firebase Auth configuration or API key. Verify firebase-applet-config.json or VITE_FIREBASE_* variables on Vercel.';
      case 'auth/account-exists-with-different-credential':
        return lang === 'id'
          ? 'Email ini sudah terdaftar dengan metode login lain di proyek Firebase ini.'
          : 'This email is already registered with a different sign-in provider.';
      case 'auth/user-disabled':
        return lang === 'id'
          ? 'Akun Google ini dinonaktifkan pada proyek Firebase ini.'
          : 'This Google account has been disabled for this Firebase project.';
      default:
        break;
    }
  }

  const isPermissionDenied =
    lower.includes('missing or insufficient permissions') || lower.includes('permission-denied');

  if (isPermissionDenied && parsed) {
    const op = parsed.operationType ?? '';
    const path = parsed.path ?? '';

    if (parsed.authInfo?.emailVerified === false) {
      return lang === 'id'
        ? 'Email akun Google Anda belum terverifikasi. Gunakan akun Google terverifikasi untuk menulis data cloud.'
        : 'Your Google account email is not verified. Use a verified Google account for cloud writes.';
    }

    if (op === 'get' && path.startsWith('projects/')) {
      const projectId = path.slice('projects/'.length).split('/')[0] || path;
      return lang === 'id'
        ? `Akses ditolak untuk proyek "${projectId}". Proyek ini bersifat privat: minta pemilik mengaktifkan "Tautan baca publik (read-only)" atau menambahkan UID Anda di menu Kelola Anggota & Akses.`
        : `Access denied for project "${projectId}". This project is private: ask the owner to enable "Public read-only link" or add your UID under Manage Members & Access.`;
    }

    if (path.includes('/members')) {
      return lang === 'id'
        ? 'Hanya pemilik proyek yang dapat mengelola daftar anggota, atau Anda belum terdaftar sebagai kolaborator proyek ini.'
        : 'Only the project owner can manage members, or you are not listed as a collaborator on this project.';
    }

    if (op === 'create' || op === 'update' || op === 'write' || op === 'delete') {
      return lang === 'id'
        ? 'Izin tulis ditolak oleh aturan keamanan cloud. Pastikan Anda memiliki peran Pemilik/Editor pada proyek ini dan ukuran model berada di bawah batas 800 KB.'
        : 'Write permission denied by cloud security rules. Ensure you have Owner/Editor access on this project and model size is within the 800 KB limit.';
    }

    return lang === 'id'
      ? 'Izin akses cloud ditolak. Pastikan Anda masuk dengan akun yang terdaftar pada proyek ini.'
      : 'Cloud access permission denied. Ensure you are signed in with an account authorized for this project.';
  }

  if (lower.includes('the client is offline') || lower.includes('unavailable')) {
    return lang === 'id'
      ? 'Koneksi ke server cloud sedang offline atau terputus. Pekerjaan lokal Anda tetap aman.'
      : 'Cloud server is currently offline or unreachable. Your local work remains safe.';
  }

  if (lower.includes('quota exceeded')) {
    return lang === 'id'
      ? 'Kuota harian gratis Firestore tercapai. Pekerjaan lokal tetap berjalan normal.'
      : 'Firestore free daily quota exceeded. Local mode remains fully operational.';
  }

  return baseError || (lang === 'id' ? 'Terjadi kesalahan sinkronisasi cloud.' : 'Cloud synchronization error.');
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

