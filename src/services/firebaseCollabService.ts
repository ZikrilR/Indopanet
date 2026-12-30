import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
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
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import defaultFirebaseConfig from '../../firebase-applet-config.json';
import {
  canAddMemberToTeam,
  COLLAB_EXTRAS_MAX_CHARS,
  COLLAB_TEAM_LIMIT_ERROR_CODE,
  CollabConnectedUser,
  CollabMemberRecord,
  CollabPatchOp,
  CollabRole,
  computeConnectedUserProfileUpdate,
  deserializePatchOps,
  extractCloudProjectIdInput,
  getConnectedUserProfileSignature,
  getRegisteredTeamCount,
  isDesktopUserAgent,
  isTeamLimitError,
  isValidGeoLatLng,
  makePatchId,
  MAX_COLLAB_TEAM_SIZE,
  parseFirebaseAuthErrorCode,
  pickCollaboratorColor,
  ProjectRevisionMeta,
  RemotePresence,
  sanitizeCollabId,
  sanitizePhotoUrl,
  serializePatchOps,
  SpatialComment,
  summarizeDiffOps,
} from '../engine/cloudCollabSync';
import { BasemapStyle, FlowUnits, HeadlossFormula } from '../engine/types';

export interface FirebaseClientConfigShape {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

export interface FirebaseViteEnvOverrides {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_DATABASE_ID?: string;
}

function readEnvVal(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

export function resolveFirebaseClientConfig(
  baseConfig: FirebaseClientConfigShape,
  env: FirebaseViteEnvOverrides = {}
): FirebaseClientConfigShape {
  const customProjectId = readEnvVal(env.VITE_FIREBASE_PROJECT_ID);
  const projectId = customProjectId || baseConfig.projectId;
  const isCustomProject = Boolean(customProjectId && customProjectId !== baseConfig.projectId);
  const customDbId = readEnvVal(env.VITE_FIREBASE_DATABASE_ID);

  return {
    projectId,
    appId: readEnvVal(env.VITE_FIREBASE_APP_ID) || baseConfig.appId,
    apiKey: readEnvVal(env.VITE_FIREBASE_API_KEY) || baseConfig.apiKey,
    authDomain:
      readEnvVal(env.VITE_FIREBASE_AUTH_DOMAIN) ||
      (isCustomProject ? `${projectId}.firebaseapp.com` : baseConfig.authDomain),
    firestoreDatabaseId:
      customDbId || (isCustomProject ? undefined : baseConfig.firestoreDatabaseId),
    storageBucket:
      readEnvVal(env.VITE_FIREBASE_STORAGE_BUCKET) ||
      (isCustomProject ? `${projectId}.firebasestorage.app` : baseConfig.storageBucket),
    messagingSenderId:
      readEnvVal(env.VITE_FIREBASE_MESSAGING_SENDER_ID) || baseConfig.messagingSenderId,
    measurementId: baseConfig.measurementId,
  };
}

function getActiveViteEnv(): FirebaseViteEnvOverrides {
  try {
    const metaEnv = (import.meta as unknown as { env?: FirebaseViteEnvOverrides }).env;
    return metaEnv ?? {};
  } catch {
    return {};
  }
}

const resolvedFirebaseConfig = resolveFirebaseClientConfig(
  defaultFirebaseConfig,
  getActiveViteEnv()
);

const AUTH_REDIRECT_PENDING_KEY = 'indopanet:auth-redirect-pending';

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
  projectExtrasJson?: string;
  isPublic: boolean;
  teamCount?: number;
  updatedAtMs: number;
  role: CollabRole;
  isMember: boolean;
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
let redirectResultConsumed = false;
let redirectConsumePromise: Promise<{
  user: User | null;
  error: unknown | null;
  hadPendingRedirectButEmpty: boolean;
}> | null = null;
const connectedUserInFlight = new Map<string, Promise<void>>();
const connectedUserSyncedSig = new Map<string, string>();

const AUTH_REDIRECT_PENDING_TTL_MS = 5 * 60_000;

export function getFirebaseProjectId(): string {
  return resolvedFirebaseConfig.projectId || '';
}

export function isSameOriginAuthProxyEnabled(): boolean {
  if (typeof window === 'undefined' || !window.location?.hostname) return false;
  return resolvedFirebaseConfig.authDomain === window.location.hostname;
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    resolvedFirebaseConfig?.projectId &&
      resolvedFirebaseConfig?.apiKey &&
      resolvedFirebaseConfig?.projectId !== 'remixed-project-id'
  );
}

function ensureFirebase(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(resolvedFirebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb) {
    cachedDb = resolvedFirebaseConfig.firestoreDatabaseId
      ? getFirestore(cachedApp, resolvedFirebaseConfig.firestoreDatabaseId)
      : getFirestore(cachedApp);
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

export function hasPendingGoogleRedirect(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (window.sessionStorage.getItem(AUTH_REDIRECT_PENDING_KEY) === '1') return true;
    const rawTs = window.localStorage.getItem(AUTH_REDIRECT_PENDING_KEY);
    if (!rawTs) return false;
    const ts = Number(rawTs);
    if (!Number.isFinite(ts) || Date.now() - ts > AUTH_REDIRECT_PENDING_TTL_MS) {
      window.localStorage.removeItem(AUTH_REDIRECT_PENDING_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function clearPendingGoogleRedirect(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(AUTH_REDIRECT_PENDING_KEY);
      window.localStorage.removeItem(AUTH_REDIRECT_PENDING_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
}

function markPendingGoogleRedirect(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(AUTH_REDIRECT_PENDING_KEY, '1');
      window.localStorage.setItem(AUTH_REDIRECT_PENDING_KEY, String(Date.now()));
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

function finalizeSignedInUser(user: User): void {
  if (!connectionTested) {
    void testCloudConnection();
  }
  if (user.emailVerified) {
    void upsertUserProfile(user).catch(() => {
      // Non-blocking profile sync
    });
  }
}

export async function consumeGoogleRedirectResult(): Promise<{
  user: User | null;
  error: unknown | null;
  hadPendingRedirectButEmpty: boolean;
}> {
  if (!isFirebaseConfigured()) {
    clearPendingGoogleRedirect();
    return { user: null, error: null, hadPendingRedirectButEmpty: false };
  }
  if (redirectResultConsumed) {
    return {
      user: getFirebaseAuthSafe()?.currentUser ?? null,
      error: null,
      hadPendingRedirectButEmpty: false,
    };
  }
  if (redirectConsumePromise) {
    return redirectConsumePromise;
  }

  const wasPendingRedirect = hasPendingGoogleRedirect();

  redirectConsumePromise = (async () => {
    try {
      const { auth } = ensureFirebase();
      const result = await getRedirectResult(auth);
      if (typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      }
      const resolvedUser = result?.user ?? auth.currentUser ?? null;
      redirectResultConsumed = true;
      clearPendingGoogleRedirect();
      if (resolvedUser) {
        finalizeSignedInUser(resolvedUser);
        return { user: resolvedUser, error: null, hadPendingRedirectButEmpty: false };
      }
      return {
        user: null,
        error: null,
        hadPendingRedirectButEmpty: wasPendingRedirect,
      };
    } catch (error) {
      redirectResultConsumed = true;
      clearPendingGoogleRedirect();
      return { user: null, error, hadPendingRedirectButEmpty: false };
    } finally {
      redirectConsumePromise = null;
    }
  })();

  return redirectConsumePromise;
}

export async function signInWithGoogleCollab(options?: {
  allowCrossOriginRedirect?: boolean;
}): Promise<User | null> {
  const { auth } = ensureFirebase();
  const provider = buildGoogleProvider();
  try {
    const cred = await signInWithPopup(auth, provider);
    clearPendingGoogleRedirect();
    finalizeSignedInUser(cred.user);
    return cred.user;
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err ?? '');
    const codeProp =
      err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
        ? String((err as { code: string }).code)
        : '';
    const authCode = parseFirebaseAuthErrorCode(`${codeProp} ${raw}`);
    const canFallbackToRedirect =
      isSameOriginAuthProxyEnabled() ||
      !isDesktopUserAgent() ||
      Boolean(options?.allowCrossOriginRedirect);

    if (
      canFallbackToRedirect &&
      (authCode === 'auth/popup-blocked' ||
        authCode === 'auth/operation-not-supported-in-this-environment')
    ) {
      markPendingGoogleRedirect();
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signInWithGoogleRedirectCollab(): Promise<void> {
  const { auth } = ensureFirebase();
  const provider = buildGoogleProvider();
  markPendingGoogleRedirect();
  await signInWithRedirect(auth, provider);
}

export async function signOutCollab(): Promise<void> {
  clearPendingGoogleRedirect();
  connectedUserInFlight.clear();
  connectedUserSyncedSig.clear();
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
    const safePhoto = sanitizePhotoUrl(user.photoURL);
    if (safePhoto) payload.photoURL = safePhoto;
    await setDoc(doc(db, 'users', user.uid, 'private', 'profile'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertConnectedUser(projectId: string, user: User): Promise<void> {
  if (!user.emailVerified) return;
  const { db } = ensureFirebase();
  const safeProject = sanitizeCollabId(projectId);
  const key = `${safeProject}:${user.uid}`;
  const displayName = (user.displayName?.trim() || user.email?.split('@')[0] || 'Engineer').slice(0, 120);
  const safePhoto = sanitizePhotoUrl(user.photoURL);
  const signature = getConnectedUserProfileSignature(displayName, safePhoto);

  if (connectedUserSyncedSig.get(key) === signature) return;
  const existingFlight = connectedUserInFlight.get(key);
  if (existingFlight) return existingFlight;

  const path = `projects/${safeProject}/connectedUsers/${user.uid}`;
  const ref = doc(db, 'projects', safeProject, 'connectedUsers', user.uid);

  const task = (async () => {
    let opType: OperationType = OperationType.GET;
    try {
      await runTransaction(db, async (tx) => {
        opType = OperationType.GET;
        const existingSnap = await tx.get(ref);
        if (existingSnap.exists()) {
          const patch = computeConnectedUserProfileUpdate(existingSnap.data(), {
            displayName,
            photoURL: safePhoto,
          });
          if (!patch) return;
          opType = OperationType.UPDATE;
          tx.update(ref, {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } else {
          opType = OperationType.CREATE;
          const createPayload: Record<string, unknown> = {
            uid: user.uid,
            projectId: safeProject,
            displayName,
            connectedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (safePhoto) createPayload.photoURL = safePhoto;
          tx.set(ref, createPayload);
        }
      });
      connectedUserSyncedSig.set(key, signature);
    } catch (error) {
      handleFirestoreError(error, opType, path);
    } finally {
      connectedUserInFlight.delete(key);
    }
  })();

  connectedUserInFlight.set(key, task);
  return task;
}

export async function syncOwnMemberProfile(projectId: string, user: User): Promise<void> {
  if (!user.emailVerified) return;
  const { db } = ensureFirebase();
  const safeProject = sanitizeCollabId(projectId);
  const ref = doc(db, 'projects', safeProject, 'members', user.uid);
  const displayName = (user.displayName?.trim() || user.email?.split('@')[0] || 'Engineer').slice(0, 120);
  const safePhoto = sanitizePhotoUrl(user.photoURL);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const needsNameUpdate = String(data.displayName ?? '') !== displayName;
    const needsPhotoUpdate = Boolean(safePhoto && String(data.photoURL ?? '') !== safePhoto);
    if (!needsNameUpdate && !needsPhotoUpdate) return;
    const payload: Record<string, unknown> = { displayName };
    if (safePhoto) payload.photoURL = safePhoto;
    await updateDoc(ref, payload);
  } catch {
    // Non-blocking profile sync for member rows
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
  projectExtrasJson?: string;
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
  const validExtras =
    input.projectExtrasJson && input.projectExtrasJson.length <= COLLAB_EXTRAS_MAX_CHARS
      ? input.projectExtrasJson
      : undefined;

  try {
    if (input.isEditorUpdate) {
      const editorPayload: Record<string, unknown> = {
        nodeCount: Math.max(0, Math.round(input.nodeCount)),
        linkCount: Math.max(0, Math.round(input.linkCount)),
        inpContent: input.inpContent,
        updatedAt: serverTimestamp(),
      };
      if (validExtras) editorPayload.projectExtrasJson = validExtras;
      await updateDoc(docRef, editorPayload);
      return safeId;
    }

    if (input.isExistingOwnerUpdate) {
      const updatePayload: Record<string, unknown> = {
        name: (input.name?.trim() || 'Indopanet Project').slice(0, 120),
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
      if (validExtras) updatePayload.projectExtrasJson = validExtras;
      await updateDoc(docRef, updatePayload);
      return safeId;
    }

    const createPayload: Record<string, unknown> = {
      id: safeId,
      ownerId: user.uid,
      name: (input.name?.trim() || 'Indopanet Project').slice(0, 120),
      description: (input.description || '').trim().slice(0, 500),
      basemap: normalizeBasemap(input.basemap),
      flowUnits: normalizeFlowUnits(input.flowUnits),
      headlossFormula: normalizeHeadloss(input.headlossFormula),
      nodeCount: Math.max(0, Math.round(input.nodeCount)),
      linkCount: Math.max(0, Math.round(input.linkCount)),
      inpContent: input.inpContent,
      isPublic: Boolean(input.isPublic),
      teamCount: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.gisOverlayGeoJson && input.gisOverlayGeoJson.length <= 150_000) {
      createPayload.gisOverlayGeoJson = input.gisOverlayGeoJson;
    }
    if (validExtras) createPayload.projectExtrasJson = validExtras;
    await setDoc(docRef, createPayload);
    return safeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function renameCloudProject(
  projectId: string,
  name: string,
  description: string
): Promise<{ name: string; description: string }> {
  const { db } = ensureFirebase();
  const safeId = sanitizeCollabId(projectId);
  const safeName = (name.trim() || 'Indopanet Project').slice(0, 120);
  const safeDesc = description.trim().slice(0, 500);
  const path = `projects/${safeId}`;
  try {
    await updateDoc(doc(db, 'projects', safeId), {
      name: safeName,
      description: safeDesc,
      updatedAt: serverTimestamp(),
    });
    return { name: safeName, description: safeDesc };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncOwnerProjectTeamCount(
  projectId: string,
  ownerUid: string,
  memberUids: string[]
): Promise<number> {
  const { db } = ensureFirebase();
  const safeId = sanitizeCollabId(projectId);
  const nextCount = Math.min(
    MAX_COLLAB_TEAM_SIZE,
    Math.max(1, getRegisteredTeamCount(ownerUid, memberUids))
  );
  await updateDoc(doc(db, 'projects', safeId), {
    teamCount: nextCount,
    updatedAt: serverTimestamp(),
  });
  return nextCount;
}

export async function leaveCloudProject(projectId: string): Promise<void> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Login diperlukan.');
  const safeId = sanitizeCollabId(projectId);
  const memberPath = `projects/${safeId}/members/${user.uid}`;
  try {
    await deleteDoc(doc(db, 'projects', safeId, 'members', user.uid));
    await deleteDoc(doc(db, 'projects', safeId, 'connectedUsers', user.uid)).catch(() => {});
    await deleteDoc(doc(db, 'projects', safeId, 'presence', user.uid)).catch(() => {});
    await deleteDoc(doc(db, 'users', user.uid, 'joinedProjects', safeId)).catch(() => {});
    connectedUserSyncedSig.delete(`${safeId}:${user.uid}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, memberPath);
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
    for (const k of Array.from(connectedUserSyncedSig.keys())) {
      if (k.startsWith(`${safeId}:`)) connectedUserSyncedSig.delete(k);
    }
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
        projectExtrasJson:
          typeof data.projectExtrasJson === 'string' ? data.projectExtrasJson : undefined,
        isPublic: Boolean(data.isPublic),
        teamCount: typeof data.teamCount === 'number' ? data.teamCount : undefined,
        updatedAtMs: toMillis(data.updatedAt),
        role: 'owner' as CollabRole,
        isMember: true,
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
  const safeId = extractCloudProjectIdInput(projectId);
  if (!safeId) return null;
  const path = `projects/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'projects', safeId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const ownerId = String(data.ownerId ?? '');
    let role: CollabRole = 'viewer';
    let isMember = false;
    if (uid && ownerId === uid) {
      role = 'owner';
      isMember = true;
    } else if (uid) {
      try {
        const memSnap = await getDoc(doc(db, 'projects', safeId, 'members', uid));
        if (memSnap.exists()) {
          isMember = true;
          const mRole = memSnap.data().role;
          role = mRole === 'editor' ? 'editor' : 'viewer';
          const joinedRef = doc(db, 'users', uid, 'joinedProjects', safeId);
          const safeName = (String(data.name ?? safeId).trim() || safeId).slice(0, 120);
          void getDoc(joinedRef)
            .then((jSnap) => {
              if (!jSnap.exists()) {
                return setDoc(joinedRef, {
                  projectId: safeId,
                  name: safeName,
                  role,
                  ownerId,
                  joinedAt: serverTimestamp(),
                });
              }
              return updateDoc(joinedRef, {
                name: safeName,
                role,
              });
            })
            .catch(() => {});
        }
      } catch {
        // Viewer public read-only fallback
      }
    }
    if (!isMember && Number(data.teamCount ?? 0) >= MAX_COLLAB_TEAM_SIZE) {
      throw new Error(COLLAB_TEAM_LIMIT_ERROR_CODE);
    }
    if (auth.currentUser?.emailVerified && isMember && role !== 'owner') {
      void syncOwnMemberProfile(safeId, auth.currentUser);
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
      projectExtrasJson:
        typeof data.projectExtrasJson === 'string' ? data.projectExtrasJson : undefined,
      isPublic: Boolean(data.isPublic),
      teamCount: typeof data.teamCount === 'number' ? data.teamCount : undefined,
      updatedAtMs: toMillis(data.updatedAt),
      role,
      isMember,
    };
  } catch (error) {
    if (isTeamLimitError(error)) throw error;
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function addProjectMember(
  projectId: string,
  memberUid: string,
  displayName: string,
  role: 'editor' | 'viewer',
  photoURL?: string
): Promise<void> {
  const { auth, db } = ensureFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Login diperlukan.');
  const safeProject = sanitizeCollabId(projectId);
  const safeUid = sanitizeCollabId(memberUid);
  const safeName = (displayName.trim() || safeUid.slice(0, 10)).slice(0, 120);
  const safePhoto = sanitizePhotoUrl(photoURL);
  const path = `projects/${safeProject}/members/${safeUid}`;
  const projectRef = doc(db, 'projects', safeProject);
  const memberRef = doc(db, 'projects', safeProject, 'members', safeUid);
  try {
    const existingMember = await getDoc(memberRef);
    if (existingMember.exists()) {
      const updatePayload: Record<string, unknown> = {
        displayName: safeName,
        role,
      };
      if (safePhoto) updatePayload.photoURL = safePhoto;
      await updateDoc(memberRef, updatePayload);
    } else {
      const [projSnap, membersSnap] = await Promise.all([
        getDoc(projectRef),
        getDocs(collection(db, 'projects', safeProject, 'members')),
      ]);
      const ownerId = projSnap.exists() ? String(projSnap.data().ownerId ?? user.uid) : user.uid;
      const existingMemberIds = membersSnap.docs.map((d) => d.id);
      if (!canAddMemberToTeam(ownerId, existingMemberIds, safeUid, MAX_COLLAB_TEAM_SIZE)) {
        throw new Error(COLLAB_TEAM_LIMIT_ERROR_CODE);
      }
      const createPayload: Record<string, unknown> = {
        uid: safeUid,
        projectId: safeProject,
        displayName: safeName,
        role,
        addedBy: user.uid,
        joinedAt: serverTimestamp(),
      };
      if (safePhoto) createPayload.photoURL = safePhoto;
      await setDoc(memberRef, createPayload);
      const nextCount = Math.min(
        MAX_COLLAB_TEAM_SIZE,
        Math.max(1, getRegisteredTeamCount(ownerId, [...existingMemberIds, safeUid]))
      );
      await updateDoc(projectRef, {
        teamCount: nextCount,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (error) {
    if (isTeamLimitError(error)) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeProjectMember(projectId: string, memberUid: string): Promise<void> {
  const { auth, db } = ensureFirebase();
  const safeProject = sanitizeCollabId(projectId);
  const safeUid = sanitizeCollabId(memberUid);
  const path = `projects/${safeProject}/members/${safeUid}`;
  const projectRef = doc(db, 'projects', safeProject);
  try {
    await deleteDoc(doc(db, 'projects', safeProject, 'members', safeUid));
    await deleteDoc(doc(db, 'projects', safeProject, 'connectedUsers', safeUid)).catch(() => {});
    connectedUserSyncedSig.delete(`${safeProject}:${safeUid}`);
    const [projSnap, membersSnap] = await Promise.all([
      getDoc(projectRef).catch(() => null),
      getDocs(collection(db, 'projects', safeProject, 'members')).catch(() => null),
    ]);
    if (projSnap?.exists() && membersSnap && auth.currentUser?.uid === String(projSnap.data().ownerId ?? '')) {
      const ownerId = String(projSnap.data().ownerId ?? auth.currentUser.uid);
      const remainingIds = membersSnap.docs.map((d) => d.id);
      const nextCount = Math.min(
        MAX_COLLAB_TEAM_SIZE,
        Math.max(1, getRegisteredTeamCount(ownerId, remainingIds))
      );
      await updateDoc(projectRef, {
        teamCount: nextCount,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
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
  const q = query(collection(db, 'projects', safeProject, 'members'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid ?? d.id),
            displayName: String(data.displayName ?? d.id),
            photoURL: sanitizePhotoUrl(data.photoURL),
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

export function subscribeConnectedUsers(
  projectId: string,
  onData: (users: CollabConnectedUser[]) => void,
  onError?: (err: Error) => void
): () => void {
  const { auth, db } = ensureFirebase();
  if (!auth.currentUser) return () => {};
  const safeProject = sanitizeCollabId(projectId);
  const path = `projects/${safeProject}/connectedUsers`;
  const q = query(collection(db, 'projects', safeProject, 'connectedUsers'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid ?? d.id),
            displayName: String(data.displayName ?? d.id),
            photoURL: sanitizePhotoUrl(data.photoURL),
            connectedAtMs: toMillis(data.connectedAt),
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
    const revPayload: Record<string, unknown> = {
      id: safeRev,
      projectId: safeProject,
      label: (rev.label?.trim() || 'Snapshot').slice(0, 100),
      notes: rev.notes.trim().slice(0, 400),
      authorId: user.uid,
      authorName: (user.displayName || user.email?.split('@')[0] || 'Engineer').slice(0, 120),
      nodeCount: Math.max(0, Math.round(rev.nodeCount)),
      linkCount: Math.max(0, Math.round(rev.linkCount)),
      inpContent: rev.inpContent,
      createdAt: serverTimestamp(),
    };
    if (rev.projectExtrasJson && rev.projectExtrasJson.length <= COLLAB_EXTRAS_MAX_CHARS) {
      revPayload.projectExtrasJson = rev.projectExtrasJson;
    }
    await setDoc(doc(db, 'projects', safeProject, 'revisions', safeRev), revPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteProjectRevision(projectId: string, revisionId: string): Promise<void> {
  const { db } = ensureFirebase();
  const safeProject = sanitizeCollabId(projectId);
  const safeRev = sanitizeCollabId(revisionId);
  const path = `projects/${safeProject}/revisions/${safeRev}`;
  try {
    await deleteDoc(doc(db, 'projects', safeProject, 'revisions', safeRev));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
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
        projectExtrasJson:
          typeof data.projectExtrasJson === 'string' ? data.projectExtrasJson : undefined,
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
