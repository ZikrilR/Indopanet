import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  CollabMemberRecord,
  CollabPatchOp,
  CollabRole,
  deserializePatchOps,
  isValidGeoLatLng,
  makePatchId,
  pickCollaboratorColor,
  ProjectRevisionMeta,
  RemotePresence,
  sanitizeCollabId,
  serializePatchOps,
  SpatialComment,
  summarizeDiffOps,
} from '../engine/cloudCollabSync';
import { BasemapStyle, FlowUnits, HeadlossFormula } from '../engine/types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface CloudProjectSummary {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  basemap: BasemapStyle;
  flowUnits: FlowUnits;
  headlossFormula: HeadlossFormula;
  nodeCount: number;
  linkCount: number;
  inpContent: string;
  gisOverlayGeoJson?: string;
  isPublic: boolean;
  updatedAtMs: number;
  role: CollabRole;
}

export interface IncomingPatchBatch {
  id: string;
  projectId: string;
  authorId: string;
  authorName: string;
  summary: string;
  baseVersion: number;
  ops: CollabPatchOp[];
  createdAtMs: number;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let connectionTested = false;

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig?.projectId &&
      firebaseConfig?.apiKey &&
      firebaseConfig?.projectId !== 'remixed-project-id'
  );
}

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    cachedDb = getFirestore(cachedApp, firebaseConfig.firestoreDatabaseId);
  }
  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

export function getFirebaseAuthSafe(): Auth | null {
  if (!isFirebaseConfigured()) return null;
  try {
    return ensureFirebase().auth;
  } catch {
    return null;
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const auth = getFirebaseAuthSafe();
  const user = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testCloudConnection(): Promise<{ ok: boolean; message?: string }> {
  if (!isFirebaseConfigured()) {
    return { ok: false, message: 'Firebase config not available.' };
  }
  try {
    const { db } = ensureFirebase();
    await getDocFromServer(doc(db, 'test', 'connection'));
    connectionTested = true;
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { ok: false, message: 'Client is offline. Periksa koneksi internet.' };
    }
    // Permission denied on test/connection still confirms server connectivity
    connectionTested = true;
    return { ok: true };
  }
}

export function subscribeAuthUser(cb: (user: User | null) => void): () => void {
  const auth = getFirebaseAuthSafe();
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogleCollab(): Promise<User> {
  const { auth } = ensureFirebase();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  if (!connectionTested) {
    void testCloudConnection();
  }
  if (cred.user.emailVerified) {
    void upsertUserProfile(cred.user).catch(() => {
      // Non-blocking profile sync
    });
  }
  return cred.user;
}

export async function signOutCollab(): Promise<void> {
  const auth = getFirebaseAuthSafe();
  if (!auth) return;
  await signOut(auth);
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : Date.now();
  }
  return Date.now();
}

function normalizeBasemap(val: string): BasemapStyle {
  const allowed: BasemapStyle[] = [
    'carto-light',
    'carto-dark',
    'osm',
    'satellite',
    'satellite-hybrid',
    'topo',
    'cad-grid',
  ];
  return allowed.includes(val as BasemapStyle) ? (val as BasemapStyle) : 'carto-light';
}

function normalizeFlowUnits(val: string): FlowUnits {
  const allowed: FlowUnits[] = ['LPS', 'LPM', 'MLD', 'CMH', 'CMD', 'GPM', 'CFS', 'MGD', 'IMGD', 'AFD'];
  return allowed.includes(val as FlowUnits) ? (val as FlowUnits) : 'LPS';
}

function normalizeHeadloss(val: string): HeadlossFormula {
  const allowed: HeadlossFormula[] = ['H-W', 'D-W', 'C-M'];
  return allowed.includes(val as HeadlossFormula) ? (val as HeadlossFormula) : 'H-W';
}

export async function upsertUserProfile(user: User): Promise<void> {
  const { db } = ensureFirebase();
  const path = `users/${user.uid}/private/profile`;
  try {
    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Engineer').slice(0, 120),
      email: (user.email || '').slice(0, 200),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) payload.photoURL = user.photoURL.slice(0, 500);
    await setDoc(doc(db, 'users', user.uid, 'private', 'profile'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createOrSaveCloudProject(input: {
  id: string;
  name: string;
  description: string;
  basemap: BasemapStyle;
  flowUnits: FlowUnits;
  headlossFormula: HeadlossFormula;
  nodeCount: number;
  linkCount: number;
  inpContent: string;
  gisOverlayGeoJson?: string;
  isPublic?: boolean;
  isExistingOwnerUpdate?: boolean;
  isEditorUpdate?: boolean;
}): Promise<string> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan login dengan Google terlebih dahulu.');
  if (input.inpContent.length > 800_000) {
    throw new Error('Ukuran model melebihi batas Cloud Firestore (800 KB).');
  }
  const safeId = sanitizeCollabId(input.id, 'ipn');
  const path = `projects/${safeId}`;
  const docRef = doc(db, 'projects', safeId);

  try {
    if (input.isEditorUpdate) {
      await updateDoc(docRef, {
        nodeCount: Math.max(0, Math.round(input.nodeCount)),
        linkCount: Math.max(0, Math.round(input.linkCount)),
        inpContent: input.inpContent,
        updatedAt: serverTimestamp(),
      });
      return safeId;
    }

    if (input.isExistingOwnerUpdate) {
      const updatePayload: Record<string, unknown> = {
        name: (input.name || 'Indopanet Project').trim().slice(0, 120),
        description: (input.description || '').trim().slice(0, 500),
        basemap: normalizeBasemap(input.basemap),
        flowUnits: normalizeFlowUnits(input.flowUnits),
        headlossFormula: normalizeHeadloss(input.headlossFormula),
        nodeCount: Math.max(0, Math.round(input.nodeCount)),
        linkCount: Math.max(0, Math.round(input.linkCount)),
        inpContent: input.inpContent,
        updatedAt: serverTimestamp(),
      };
      if (input.gisOverlayGeoJson && input.gisOverlayGeoJson.length <= 150_000) {
        updatePayload.gisOverlayGeoJson = input.gisOverlayGeoJson;
      }
      await updateDoc(docRef, updatePayload);
      return safeId;
    }

    const createPayload: Record<string, unknown> = {
      id: safeId,
      ownerId: user.uid,
      name: (input.name || 'Indopanet Project').trim().slice(0, 120),
      description: (input.description || '').trim().slice(0, 500),
      basemap: normalizeBasemap(input.basemap),
      flowUnits: normalizeFlowUnits(input.flowUnits),
      headlossFormula: normalizeHeadloss(input.headlossFormula),
      nodeCount: Math.max(0, Math.round(input.nodeCount)),
      linkCount: Math.max(0, Math.round(input.linkCount)),
      inpContent: input.inpContent,
      isPublic: Boolean(input.isPublic),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.gisOverlayGeoJson && input.gisOverlayGeoJson.length <= 150_000) {
      createPayload.gisOverlayGeoJson = input.gisOverlayGeoJson;
    }
    await setDoc(docRef, createPayload);
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setCloudProjectPublic(projectId: string, isPublic: boolean): Promise<void> {
  const { db } = ensureFirebase();
  const safeId = sanitizeCollabId(projectId);
  const path = `projects/${safeId}`;
  try {
    await updateDoc(doc(db, 'projects', safeId), {
      isPublic,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudProject(projectId: string): Promise<void> {
  const { db } = ensureFirebase();
  const safeId = sanitizeCollabId(projectId);
  const path = `projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'projects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listOwnedCloudProjects(): Promise<CloudProjectSummary[]> {
  const { auth, db } = ensureFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'projects';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        ownerId: String(data.ownerId ?? uid),
        name: String(data.name ?? d.id),
        description: String(data.description ?? ''),
        basemap: normalizeBasemap(String(data.basemap ?? 'carto-light')),
        flowUnits: normalizeFlowUnits(String(data.flowUnits ?? 'LPS')),
        headlossFormula: normalizeHeadloss(String(data.headlossFormula ?? 'H-W')),
        nodeCount: Number(data.nodeCount ?? 0),
        linkCount: Number(data.linkCount ?? 0),
        inpContent: String(data.inpContent ?? ''),
        gisOverlayGeoJson:
          typeof data.gisOverlayGeoJson === 'string' ? data.gisOverlayGeoJson : undefined,
        isPublic: Boolean(data.isPublic),
        updatedAtMs: toMillis(data.updatedAt),
        role: 'owner' as CollabRole,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listJoinedCloudProjects(): Promise<
  Array<{ projectId: string; name: string; role: 'editor' | 'viewer'; ownerId: string; joinedAtMs: number }>
> {
  const { auth, db } = ensureFirebase();
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = `users/${uid}/joinedProjects`;
  try {
    const q = query(collection(db, 'users', uid, 'joinedProjects'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        projectId: String(data.projectId ?? d.id),
        name: String(data.name ?? d.id),
        role: data.role === 'editor' ? 'editor' : 'viewer',
        ownerId: String(data.ownerId ?? ''),
        joinedAtMs: toMillis(data.joinedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadCloudProjectById(projectId: string): Promise<CloudProjectSummary | null> {
  const { auth, db } = ensureFirebase();
  const uid = auth.currentUser?.uid;
  const safeId = sanitizeCollabId(projectId);
  const path = `projects/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'projects', safeId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const ownerId = String(data.ownerId ?? '');
    let role: CollabRole = 'viewer';
    if (uid && ownerId === uid) {
      role = 'owner';
    } else if (uid) {
      try {
        const memSnap = await getDoc(doc(db, 'projects', safeId, 'members', uid));
        if (memSnap.exists()) {
          const mRole = memSnap.data().role;
          role = mRole === 'editor' ? 'editor' : 'viewer';
          // Best-effort save pointer for fast access later
          void setDoc(doc(db, 'users', uid, 'joinedProjects', safeId), {
            projectId: safeId,
            name: String(data.name ?? safeId).slice(0, 120),
            role,
            ownerId,
            joinedAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch {
        // Viewer public read-only fallback
      }
    }
    return {
      id: String(data.id ?? snap.id),
      ownerId,
      name: String(data.name ?? snap.id),
      description: String(data.description ?? ''),
      basemap: normalizeBasemap(String(data.basemap ?? 'carto-light')),
      flowUnits: normalizeFlowUnits(String(data.flowUnits ?? 'LPS')),
      headlossFormula: normalizeHeadloss(String(data.headlossFormula ?? 'H-W')),
      nodeCount: Number(data.nodeCount ?? 0),
      linkCount: Number(data.linkCount ?? 0),
      inpContent: String(data.inpContent ?? ''),
      gisOverlayGeoJson:
        typeof data.gisOverlayGeoJson === 'string' ? data.gisOverlayGeoJson : undefined,
      isPublic: Boolean(data.isPublic),
      updatedAtMs: toMillis(data.updatedAt),
      role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function addProjectMember(
  projectId: string,
  memberUid: string,
  displayName: string,
  role: 'editor' | 'viewer'
): Promise<void> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Login diperlukan.');
  const safeProject = sanitizeCollabId(projectId);
  const safeUid = sanitizeCollabId(memberUid);
  const path = `projects/${safeProject}/members/${safeUid}`;
  try {
    await setDoc(doc(db, 'projects', safeProject, 'members', safeUid), {
      uid: safeUid,
      projectId: safeProject,
      displayName: (displayName || safeUid.slice(0, 10)).trim().slice(0, 120),
      role,
      addedBy: user.uid,
      joinedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeProjectMember(projectId: string, memberUid: string): Promise<void> {
  const { db } = ensureFirebase();
  const safeProject = sanitizeCollabId(projectId);
  const safeUid = sanitizeCollabId(memberUid);
  const path = `projects/${safeProject}/members/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'projects', safeProject, 'members', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeProjectMembers(
  projectId: string,
  onData: (members: CollabMemberRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  const { auth, db } = ensureFirebase();
  if (!auth.currentUser) return () => {};
  const safeProject = sanitizeCollabId(projectId);
  const path = `projects/${safeProject}/members`;
  const q = query(collection(db, 'projects', safeProject, 'members'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid ?? d.id),
            displayName: String(data.displayName ?? d.id),
            role: data.role === 'editor' ? 'editor' : 'viewer',
            addedBy: String(data.addedBy ?? ''),
            joinedAtMs: toMillis(data.joinedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function pushPatchBatch(
  projectId: string,
  ops: CollabPatchOp[],
  baseVersion: number,
  lang: 'id' | 'en'
): Promise<string> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Login diperlukan.');
  if (ops.length === 0) return '';
  const safeProject = sanitizeCollabId(projectId);
  const patchId = makePatchId('pt');
  const payloadJson = serializePatchOps(ops);
  const path = `projects/${safeProject}/patches/${patchId}`;
  try {
    await setDoc(doc(db, 'projects', safeProject, 'patches', patchId), {
      id: patchId,
      projectId: safeProject,
      authorId: user.uid,
      authorName: (user.displayName || user.email?.split('@')[0] || 'Engineer').slice(0, 120),
      summary: summarizeDiffOps(ops, lang).slice(0, 200),
      baseVersion: Math.max(0, Math.round(baseVersion)),
      payloadJson,
      createdAt: serverTimestamp(),
    });
    return patchId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeProjectPatches(
  projectId: string,
  onData: (patches: IncomingPatchBatch[]) => void,
  onError?: (err: Error) => void
): () => void {
  const { auth, db } = ensureFirebase();
  if (!auth.currentUser) return () => {};
  const safeProject = sanitizeCollabId(projectId);
  const path = `projects/${safeProject}/patches`;
  const q = query(
    collection(db, 'projects', safeProject, 'patches'),
    orderBy('createdAt', 'desc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const batches = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id ?? d.id),
            projectId: safeProject,
            authorId: String(data.authorId ?? ''),
            authorName: String(data.authorName ?? 'Peer'),
            summary: String(data.summary ?? ''),
            baseVersion: Number(data.baseVersion ?? 0),
            ops: deserializePatchOps(String(data.payloadJson ?? '[]')),
            createdAtMs: toMillis(data.createdAt),
          };
        })
        .reverse();
      onData(batches);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function publishMyPresence(
  projectId: string,
  input: {
    lat: number;
    lng: number;
    selectedAssetId?: string;
    lockedAssetId?: string;
  }
): Promise<void> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user || !isValidGeoLatLng(input.lat, input.lng)) return;
  const safeProject = sanitizeCollabId(projectId);
  const path = `projects/${safeProject}/presence/${user.uid}`;
  const payload: Record<string, unknown> = {
    userId: user.uid,
    projectId: safeProject,
    displayName: (user.displayName || user.email?.split('@')[0] || 'Engineer').slice(0, 120),
    color: pickCollaboratorColor(user.uid),
    lat: Number(input.lat.toFixed(6)),
    lng: Number(input.lng.toFixed(6)),
    updatedAt: serverTimestamp(),
  };
  if (input.selectedAssetId) payload.selectedAssetId = input.selectedAssetId.slice(0, 128);
  if (input.lockedAssetId) payload.lockedAssetId = input.lockedAssetId.slice(0, 128);
  try {
    await setDoc(doc(db, 'projects', safeProject, 'presence', user.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeMyPresence(projectId: string): Promise<void> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user) return;
  const safeProject = sanitizeCollabId(projectId);
  try {
    await deleteDoc(doc(db, 'projects', safeProject, 'presence', user.uid));
  } catch {
    // Best effort cleanup on disconnect
  }
}

export function subscribeProjectPresence(
  projectId: string,
  onData: (presences: RemotePresence[]) => void,
  onError?: (err: Error) => void
): () => void {
  const { auth, db } = ensureFirebase();
  if (!auth.currentUser) return () => {};
  const safeProject = sanitizeCollabId(projectId);
  const path = `projects/${safeProject}/presence`;
  const q = query(collection(db, 'projects', safeProject, 'presence'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            userId: String(data.userId ?? d.id),
            displayName: String(data.displayName ?? 'Peer'),
            color: String(data.color ?? pickCollaboratorColor(d.id)),
            lat: Number(data.lat ?? 0),
            lng: Number(data.lng ?? 0),
            selectedAssetId:
              typeof data.selectedAssetId === 'string' ? data.selectedAssetId : undefined,
            lockedAssetId:
              typeof data.lockedAssetId === 'string' ? data.lockedAssetId : undefined,
            updatedAtMs: toMillis(data.updatedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addSpatialComment(
  projectId: string,
  input: { text: string; lat: number; lng: number; assetId?: string }
): Promise<string> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Login diperlukan.');
  if (!isValidGeoLatLng(input.lat, input.lng)) throw new Error('Koordinat komentar tidak valid.');
  const text = input.text.trim().slice(0, 1000);
  if (!text) throw new Error('Isi komentar tidak boleh kosong.');
  const safeProject = sanitizeCollabId(projectId);
  const commentId = makePatchId('cmt');
  const path = `projects/${safeProject}/comments/${commentId}`;
  const payload: Record<string, unknown> = {
    id: commentId,
    projectId: safeProject,
    authorId: user.uid,
    authorName: (user.displayName || user.email?.split('@')[0] || 'Engineer').slice(0, 120),
    text,
    lat: Number(input.lat.toFixed(6)),
    lng: Number(input.lng.toFixed(6)),
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.assetId) payload.assetId = input.assetId.slice(0, 128);
  try {
    await setDoc(doc(db, 'projects', safeProject, 'comments', commentId), payload);
    return commentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setSpatialCommentStatus(
  projectId: string,
  commentId: string,
  status: 'open' | 'resolved'
): Promise<void> {
  const { db } = ensureFirebase();
  const safeProject = sanitizeCollabId(projectId);
  const safeComment = sanitizeCollabId(commentId);
  const path = `projects/${safeProject}/comments/${safeComment}`;
  try {
    await updateDoc(doc(db, 'projects', safeProject, 'comments', safeComment), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSpatialComment(projectId: string, commentId: string): Promise<void> {
  const { db } = ensureFirebase();
  const safeProject = sanitizeCollabId(projectId);
  const safeComment = sanitizeCollabId(commentId);
  const path = `projects/${safeProject}/comments/${safeComment}`;
  try {
    await deleteDoc(doc(db, 'projects', safeProject, 'comments', safeComment));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSpatialComments(
  projectId: string,
  onData: (comments: SpatialComment[]) => void,
  onError?: (err: Error) => void
): () => void {
  const { auth, db } = ensureFirebase();
  if (!auth.currentUser) return () => {};
  const safeProject = sanitizeCollabId(projectId);
  const path = `projects/${safeProject}/comments`;
  const q = query(
    collection(db, 'projects', safeProject, 'comments'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id ?? d.id),
            projectId: safeProject,
            authorId: String(data.authorId ?? ''),
            authorName: String(data.authorName ?? 'Engineer'),
            text: String(data.text ?? ''),
            lat: Number(data.lat ?? 0),
            lng: Number(data.lng ?? 0),
            assetId: typeof data.assetId === 'string' ? data.assetId : undefined,
            status: data.status === 'resolved' ? 'resolved' : 'open',
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
          };
        })
      );
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveProjectRevision(rev: ProjectRevisionMeta): Promise<void> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Login diperlukan.');
  if (rev.inpContent.length > 800_000) {
    throw new Error('Ukuran snapshot revisi melebihi batas 800 KB.');
  }
  const safeProject = sanitizeCollabId(rev.projectId);
  const safeRev = sanitizeCollabId(rev.id, 'rev');
  const path = `projects/${safeProject}/revisions/${safeRev}`;
  try {
    await setDoc(doc(db, 'projects', safeProject, 'revisions', safeRev), {
      id: safeRev,
      projectId: safeProject,
      label: rev.label.slice(0, 100),
      notes: rev.notes.slice(0, 400),
      authorId: user.uid,
      authorName: (user.displayName || user.email?.split('@')[0] || 'Engineer').slice(0, 120),
      nodeCount: Math.max(0, Math.round(rev.nodeCount)),
      linkCount: Math.max(0, Math.round(rev.linkCount)),
      inpContent: rev.inpContent,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listProjectRevisions(projectId: string): Promise<ProjectRevisionMeta[]> {
  const { auth, db } = ensureFirebase();
  if (!auth.currentUser) return [];
  const safeProject = sanitizeCollabId(projectId);
  const path = `projects/${safeProject}/revisions`;
  try {
    const q = query(
      collection(db, 'projects', safeProject, 'revisions'),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        projectId: safeProject,
        label: String(data.label ?? 'Snapshot'),
        notes: String(data.notes ?? ''),
        authorId: String(data.authorId ?? ''),
        authorName: String(data.authorName ?? 'Engineer'),
        nodeCount: Number(data.nodeCount ?? 0),
        linkCount: Number(data.linkCount ?? 0),
        inpContent: String(data.inpContent ?? ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
