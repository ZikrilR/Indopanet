import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Cloud,
  CloudOff,
  Copy,
  History,
  Link2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Pencil,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  buildCloudShareUrl,
  canAddMemberToTeam,
  CloudSyncState,
  CollabActivityEntry,
  CollabAssetLock,
  CollabConflict,
  CollabConnectedUser,
  CollabMemberRecord,
  CollabRole,
  filterSpatialComments,
  formatRelativeActivityTime,
  getAvatarInitials,
  getCollaboratorOnlineStatus,
  getRegisteredTeamCount,
  getTeamLimitReachedMessage,
  isPopupBlockedErrorMessage,
  isRedirectSessionLostErrorMessage,
  isUnauthorizedDomainErrorMessage,
  MAX_COLLAB_TEAM_SIZE,
  mergeCollaboratorAccessRows,
  ProjectRevisionMeta,
  RemotePresence,
  sanitizePhotoUrl,
  SpatialComment,
} from '../engine/cloudCollabSync';
import { CloudProjectSummary } from '../services/firebaseCollabService';

const GoogleAvatar: React.FC<{
  name: string;
  photoURL?: string | null;
  size?: 'sm' | 'md';
}> = ({ name, photoURL, size = 'sm' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const safeSrc = sanitizePhotoUrl(photoURL);
  const dimClass = size === 'md' ? 'w-9 h-9 text-xs' : 'w-8 h-8 text-[11px]';

  useEffect(() => {
    setImgFailed(false);
  }, [safeSrc]);

  if (safeSrc && !imgFailed) {
    return (
      <img
        src={safeSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dimClass} rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800`}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`${dimClass} rounded-full shrink-0 border border-slate-200 dark:border-slate-700 bg-[#0B6E8C]/15 dark:bg-cyan-500/20 text-[#0B6E8C] dark:text-cyan-300 font-semibold flex items-center justify-center`}
    >
      {getAvatarInitials(name)}
    </div>
  );
};

export interface CloudCollabModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'id' | 'en';
  firebaseAvailable: boolean;
  firebaseProjectId?: string;
  user: User | null;
  authBusy: boolean;
  syncBusy: boolean;
  activeProjectId: string | null;
  activeProjectName: string;
  activeProjectDescription?: string;
  activeRole: CollabRole;
  isMember: boolean;
  isLocalDirty?: boolean;
  activeIsPublic: boolean;
  autoSyncEnabled: boolean;
  liveCursorEnabled: boolean;
  lastSyncedLabel: string | null;
  syncState?: CloudSyncState;
  pendingPatchCount?: number;
  extrasNotice?: string | null;
  ownedProjects: CloudProjectSummary[];
  joinedProjects: Array<{
    projectId: string;
    name: string;
    role: 'editor' | 'viewer';
    ownerId: string;
  }>;
  members: CollabMemberRecord[];
  connectedUsers?: CollabConnectedUser[];
  presences: RemotePresence[];
  activeLocks: CollabAssetLock[];
  comments: SpatialComment[];
  activityEntries?: CollabActivityEntry[];
  revisions: ProjectRevisionMeta[];
  conflicts: CollabConflict[];
  selectedAssetId: string | null;
  errorMessage: string | null;
  onSignIn: () => void;
  onSignInRedirect?: () => void;
  onSignOut: () => void;
  onToggleAutoSync: (enabled: boolean) => void;
  onToggleLiveCursor: (enabled: boolean) => void;
  onPublishCurrentProject: () => void;
  onManualSyncNow: () => void;
  onRetryPendingSync?: () => void;
  onDisconnectProject: () => void;
  onOpenCloudProject: (projectId: string) => void;
  onRenameCloudProject?: (name: string, description: string) => void;
  onLeaveCloudProject?: () => void;
  onTogglePublic: (isPublic: boolean) => void;
  onRefreshProjects: () => void;
  onAddMember: (uid: string, displayName: string, role: 'editor' | 'viewer', photoURL?: string) => void;
  onRemoveMember: (uid: string) => void;
  onTeamLimitReached?: () => void;
  onAddComment: (text: string, anchorSelectedAsset: boolean) => void;
  onToggleCommentStatus: (commentId: string, nextStatus: 'open' | 'resolved') => void;
  onDeleteComment: (commentId: string) => void;
  onFocusComment: (comment: SpatialComment) => void;
  onCreateRevision: (label: string, notes: string) => void;
  onRestoreRevision: (rev: ProjectRevisionMeta) => void;
  onDeleteRevision?: (revisionId: string) => void;
  onClearConflicts: () => void;
  onDeleteCloudProject?: (projectId: string) => void;
  initialTab?: CollabTab;
  focusedCommentId?: string | null;
  pendingJoinProjectId?: string | null;
}

export type CollabTab = 'status' | 'projects' | 'comments' | 'activity' | 'revisions' | 'conflicts';

export const CloudCollabModal: React.FC<CloudCollabModalProps> = ({
  open,
  onClose,
  lang,
  firebaseAvailable,
  firebaseProjectId,
  user,
  authBusy,
  syncBusy,
  activeProjectId,
  activeProjectName,
  activeProjectDescription = '',
  activeRole,
  isMember,
  isLocalDirty = false,
  activeIsPublic,
  autoSyncEnabled,
  liveCursorEnabled,
  lastSyncedLabel,
  syncState = 'idle',
  pendingPatchCount = 0,
  extrasNotice = null,
  ownedProjects,
  joinedProjects,
  members,
  connectedUsers = [],
  presences,
  activeLocks,
  comments,
  activityEntries = [],
  revisions,
  conflicts,
  selectedAssetId,
  errorMessage,
  onSignIn,
  onSignInRedirect,
  onSignOut,
  onToggleAutoSync,
  onToggleLiveCursor,
  onPublishCurrentProject,
  onManualSyncNow,
  onRetryPendingSync,
  onDisconnectProject,
  onOpenCloudProject,
  onRenameCloudProject,
  onLeaveCloudProject,
  onTogglePublic,
  onRefreshProjects,
  onAddMember,
  onRemoveMember,
  onTeamLimitReached,
  onAddComment,
  onToggleCommentStatus,
  onDeleteComment,
  onFocusComment,
  onCreateRevision,
  onRestoreRevision,
  onDeleteRevision,
  onClearConflicts,
  onDeleteCloudProject,
  initialTab,
  focusedCommentId,
  pendingJoinProjectId,
}) => {
  const [tab, setTab] = useState<CollabTab>(initialTab ?? 'status');
  const [joinIdInput, setJoinIdInput] = useState(pendingJoinProjectId ?? '');
  const [memberUidInput, setMemberUidInput] = useState('');
  const [memberNameInput, setMemberNameInput] = useState('');
  const [memberRoleInput, setMemberRoleInput] = useState<'editor' | 'viewer'>('editor');
  const [showManualUidForm, setShowManualUidForm] = useState(false);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, 'editor' | 'viewer'>>({});
  const [savedMemberUid, setSavedMemberUid] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [commentFilter, setCommentFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [anchorToSelected, setAnchorToSelected] = useState(true);
  const [revLabel, setRevLabel] = useState('');
  const [revNotes, setRevNotes] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmRemoveMemberUid, setConfirmRemoveMemberUid] = useState<string | null>(null);
  const [confirmOpenProjectId, setConfirmOpenProjectId] = useState<string | null>(null);
  const [confirmRollbackRevId, setConfirmRollbackRevId] = useState<string | null>(null);
  const [confirmDeleteRevId, setConfirmDeleteRevId] = useState<string | null>(null);
  const [confirmLeaveProject, setConfirmLeaveProject] = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);
  const [editNameInput, setEditNameInput] = useState(activeProjectName);
  const [editDescInput, setEditDescInput] = useState(activeProjectDescription);

  useEffect(() => {
    if (open && initialTab) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (pendingJoinProjectId) {
      setJoinIdInput(pendingJoinProjectId);
    }
  }, [pendingJoinProjectId]);

  useEffect(() => {
    setEditNameInput(activeProjectName);
    setEditDescInput(activeProjectDescription);
    setEditingMeta(false);
    setConfirmLeaveProject(false);
    setConfirmRemoveMemberUid(null);
    setConfirmRollbackRevId(null);
    setConfirmDeleteRevId(null);
  }, [activeProjectId, activeProjectName, activeProjectDescription]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isId = lang === 'id';
  const requestOpenProject = (projectId: string) => {
    const trimmed = projectId.trim();
    if (!trimmed) return;
    if (isLocalDirty && trimmed !== activeProjectId) {
      setConfirmOpenProjectId(trimmed);
      return;
    }
    setConfirmOpenProjectId(null);
    onOpenCloudProject(trimmed);
  };
  const copyText = (key: string, val: string) => {
    void navigator.clipboard?.writeText(val).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const peersCount = presences.filter((p) => p.userId !== user?.uid).length;
  const openCommentsCount = comments.filter((c) => c.status === 'open').length;
  const resolvedCommentsCount = comments.length - openCommentsCount;
  const filteredComments = filterSpatialComments(comments, commentFilter);
  const existingMemberUids = members.map((m) => m.uid);
  const registeredTeamCount = getRegisteredTeamCount(
    activeRole === 'owner' ? user?.uid : null,
    existingMemberUids
  );
  const isTeamFull = registeredTeamCount >= MAX_COLLAB_TEAM_SIZE;
  const collaboratorRows = mergeCollaboratorAccessRows({
    owner:
      user && activeRole === 'owner'
        ? {
            uid: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || 'Owner',
            photoURL: user.photoURL ?? undefined,
          }
        : null,
    members,
    connectedUsers,
  });

  return (
    <div
      className="ipn-modal-backdrop-enter fixed inset-0 z-[920] bg-slate-950/50 flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Kolaborasi Cloud (Opsional)' : 'Cloud Collaboration (Optional)'}
    >
      <div className="ipn-modal-enter w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[8px] bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-slate-700/80 shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] overflow-hidden text-slate-800 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-[#EEF3F8] dark:bg-[#0B1422]">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeProjectId ? (
              <Cloud className="w-4 h-4 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
            ) : (
              <CloudOff className="w-4 h-4 text-slate-500 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-semibold truncate">
                {isId ? 'Kolaborasi Cloud & Sinkronisasi Tim' : 'Cloud Collaboration & Team Sync'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeProjectId
                  ? `${activeProjectName} · ${activeRole.toUpperCase()}${peersCount > 0 ? ` · ${peersCount} ${isId ? 'online' : 'peers'}` : ''}`
                  : isId
                    ? 'Opsional (Local-First tetap aktif 100% tanpa login)'
                    : 'Optional (Local-First stays 100% active without login)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A111D] overflow-x-auto">
          {(
            [
              { id: 'status', label: isId ? 'Akun & Sync' : 'Account & Sync', icon: ShieldCheck },
              { id: 'projects', label: isId ? 'Proyek & Tim' : 'Projects & Team', icon: Users },
              {
                id: 'comments',
                label: `${isId ? 'Komentar' : 'Comments'}${openCommentsCount > 0 ? ` (${openCommentsCount})` : ''}`,
                icon: MessageSquare,
              },
              {
                id: 'activity',
                label: isId ? 'Aktivitas' : 'Activity',
                icon: Activity,
              },
              { id: 'revisions', label: isId ? 'Revisi' : 'Revisions', icon: History },
              {
                id: 'conflicts',
                label: `${isId ? 'Konflik' : 'Conflicts'}${conflicts.length > 0 ? ` (${conflicts.length})` : ''}`,
                icon: Lock,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#0B6E8C] text-white dark:bg-cyan-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {errorMessage && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-[11px] space-y-2">
              <p>{errorMessage}</p>
              {isUnauthorizedDomainErrorMessage(errorMessage) &&
                typeof window !== 'undefined' &&
                window.location.hostname && (
                  <div className="pt-1.5 border-t border-rose-200/80 dark:border-rose-800/60 flex flex-wrap items-center gap-2">
                    <code className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-[10px] font-mono">
                      {window.location.hostname}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText('auth-domain', window.location.hostname)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 hover:bg-rose-100/70 dark:hover:bg-rose-900/40 text-[10px] font-semibold"
                    >
                      {copiedKey === 'auth-domain' ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{isId ? 'Salin Domain' : 'Copy Domain'}</span>
                    </button>
                    {firebaseProjectId && (
                      <a
                        href={`https://console.firebase.google.com/project/${encodeURIComponent(firebaseProjectId)}/authentication/settings`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-700 hover:bg-rose-800 text-white text-[10px] font-semibold"
                      >
                        <span>{isId ? 'Buka Authorized Domains' : 'Open Authorized Domains'}</span>
                      </a>
                    )}
                  </div>
                )}
              {(isPopupBlockedErrorMessage(errorMessage) ||
                isRedirectSessionLostErrorMessage(errorMessage)) &&
                !user && (
                  <div className="pt-1.5 border-t border-rose-200/80 dark:border-rose-800/60 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!firebaseAvailable || authBusy}
                      onClick={onSignIn}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0B6E8C] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 text-[10px] font-semibold disabled:opacity-50"
                    >
                      <LogIn className="w-3 h-3" />
                      <span>
                        {isId ? 'Masuk Google (Popup)' : 'Sign in with Google (Popup)'}
                      </span>
                    </button>
                    {onSignInRedirect && isPopupBlockedErrorMessage(errorMessage) && (
                      <button
                        type="button"
                        disabled={!firebaseAvailable || authBusy}
                        onClick={onSignInRedirect}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 hover:bg-rose-100/70 dark:hover:bg-rose-900/40 text-[10px] font-medium disabled:opacity-50"
                      >
                        <span>{isId ? 'Coba Mode Redirect' : 'Try Redirect Mode'}</span>
                      </button>
                    )}
                  </div>
                )}
            </div>
          )}

          {extrasNotice && (
            <div className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-[11px]">
              {extrasNotice}
            </div>
          )}

          {confirmOpenProjectId && (
            <div className="px-3 py-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-amber-900 dark:text-amber-200">
                {isId
                  ? 'Ada perubahan lokal belum disimpan. Membuka proyek cloud akan mengganti model aktif.'
                  : 'You have unsaved local changes. Opening a cloud project will replace the active model.'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmOpenProjectId(null)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1422] font-medium"
                >
                  {isId ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = confirmOpenProjectId;
                    setConfirmOpenProjectId(null);
                    onOpenCloudProject(target);
                  }}
                  className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                >
                  {isId ? 'Lanjutkan Buka' : 'Replace & Open'}
                </button>
              </div>
            </div>
          )}

          {!firebaseAvailable && (
            <div className="px-3 py-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200">
              {isId
                ? 'Konfigurasi cloud belum tersedia. Mode lokal tetap berjalan penuh.'
                : 'Cloud configuration is unavailable. Local mode remains fully active.'}
            </div>
          )}

          {/* TAB 1: STATUS & ACCOUNT */}
          {tab === 'status' && (
            <div className="space-y-4">
              <div className="p-3 rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed text-emerald-900 dark:text-emerald-200">
                  {isId
                    ? 'Local-First tetap menjadi mode utama. Seluruh pemodelan EPANET 2.2 WASM, GIS, alokasi pelanggan, dan SCADA tetap berjalan offline tanpa akun. Cloud Sync bersifat opsional untuk kerja tim.'
                    : 'Local-First remains the default mode. EPANET 2.2 WASM modeling, GIS, demand allocation, and SCADA work fully offline without an account. Cloud Sync is opt-in for team collaboration.'}
                </div>
              </div>

              {!user ? (
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111A2B] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {isId ? 'Aktifkan Sinkronisasi Cloud' : 'Enable Cloud Sync'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {isId
                        ? 'Masuk dengan akun Google untuk berbagi proyek, patch granular, komentar spasial, dan revisi tim.'
                        : 'Sign in with Google to share projects, granular patches, spatial comments, and team revisions.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!firebaseAvailable || authBusy}
                    onClick={onSignIn}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-[#0B6E8C] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-50 whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{authBusy ? (isId ? 'Memproses...' : 'Signing in...') : isId ? 'Masuk Google' : 'Sign in with Google'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111A2B] flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GoogleAvatar
                        name={user.displayName || user.email || 'User'}
                        photoURL={user.photoURL}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{user.displayName || user.email}</p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          <span className="truncate max-w-[200px]">UID: {user.uid}</span>
                          <button
                            type="button"
                            onClick={() => copyText('uid', user.uid)}
                            className="p-0.5 hover:text-[#0B6E8C] dark:hover:text-cyan-400"
                            title={isId ? 'Salin UID untuk undangan tim' : 'Copy UID for team invite'}
                          >
                            {copiedKey === 'uid' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-[11px]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isId ? 'Keluar' : 'Sign out'}</span>
                    </button>
                  </div>

                  {/* Active Cloud Session Controls */}
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">
                          {activeProjectId
                            ? isId
                              ? `Terhubung: ${activeProjectName}`
                              : `Connected: ${activeProjectName}`
                            : isId
                              ? 'Belum terhubung ke proyek cloud'
                              : 'Not connected to a cloud project'}
                        </p>
                        {activeProjectId && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            ID: {activeProjectId}
                            {lastSyncedLabel ? ` · ${isId ? 'Sync terakhir' : 'Last sync'} ${lastSyncedLabel}` : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!activeProjectId ? (
                          <button
                            type="button"
                            disabled={syncBusy}
                            onClick={onPublishCurrentProject}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-[#0B6E8C] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-50"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{syncBusy ? (isId ? 'Mengunggah...' : 'Uploading...') : isId ? 'Unggah Proyek Aktif' : 'Publish Active Model'}</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => copyText('pid', activeProjectId)}
                              className="flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]"
                            >
                              {copiedKey === 'pid' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              <span>{isId ? 'Salin ID' : 'Copy ID'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const shareUrl = buildCloudShareUrl(
                                  window.location.origin,
                                  window.location.pathname,
                                  activeProjectId
                                );
                                copyText('share-url', shareUrl);
                              }}
                              className="flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px]"
                            >
                              {copiedKey === 'share-url' ? <Check className="w-3 h-3 text-emerald-500" /> : <Link2 className="w-3 h-3" />}
                              <span>{isId ? 'Salin Tautan' : 'Copy Link'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={syncBusy || activeRole === 'viewer'}
                              onClick={onManualSyncNow}
                              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0B6E8C] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40 text-[11px] font-medium"
                            >
                              <RefreshCw className={`w-3 h-3 ${syncBusy ? 'animate-spin' : ''}`} />
                              <span>{isId ? 'Sync Sekarang' : 'Sync Now'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={onDisconnectProject}
                              className="px-2 py-1 rounded-md border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px]"
                            >
                              {isId ? 'Putus' : 'Disconnect'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {activeProjectId && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                        {(syncState === 'offline' || syncState === 'error' || pendingPatchCount > 0) && (
                          <div
                            className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-md border text-[11px] ${
                              syncState === 'error'
                                ? 'border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200'
                                : 'border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
                            }`}
                          >
                            <span className="font-medium">
                              {syncState === 'offline'
                                ? isId
                                  ? `Offline · ${pendingPatchCount} perubahan menunggu koneksi internet`
                                  : `Offline · ${pendingPatchCount} change(s) queued for reconnect`
                                : isId
                                  ? `Sinkronisasi gagal · ${pendingPatchCount} perubahan tertunda`
                                  : `Sync failed · ${pendingPatchCount} change(s) queued`}
                            </span>
                            {onRetryPendingSync && (
                              <button
                                type="button"
                                disabled={syncBusy}
                                onClick={onRetryPendingSync}
                                className="flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-[#0D1422] border border-current/25 font-semibold hover:opacity-85 disabled:opacity-50"
                              >
                                <RefreshCw className={`w-3 h-3 ${syncBusy ? 'animate-spin' : ''}`} />
                                <span>{isId ? 'Coba Lagi' : 'Retry'}</span>
                              </button>
                            )}
                          </div>
                        )}
                        {activeRole === 'owner' && (
                          <label className="flex items-center justify-between gap-2 p-2 rounded-md bg-slate-50 dark:bg-[#111A2B] cursor-pointer">
                            <div>
                              <div className="font-medium text-[11px]">
                                {isId ? 'Tautan Baca Publik (Read-Only)' : 'Public Read-Only Link'}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {activeIsPublic
                                  ? isId
                                    ? 'Aktif — siapa saja dengan tautan/ID dapat membuka model sebagai Viewer.'
                                    : 'Enabled — anyone with the link/ID can open as Viewer.'
                                  : isId
                                    ? 'Privat — hanya pemilik dan anggota UID terdaftar yang dapat membuka.'
                                    : 'Private — only owner and listed member UIDs can open.'}
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={activeIsPublic}
                              onChange={(e) => onTogglePublic(e.target.checked)}
                              className="accent-[#0B6E8C]"
                            />
                          </label>
                        )}
                        <div className="grid sm:grid-cols-2 gap-2.5">
                          <label className="flex items-center justify-between gap-2 p-2 rounded-md bg-slate-50 dark:bg-[#111A2B] cursor-pointer">
                            <div>
                              <div className="font-medium text-[11px]">
                                {isId ? 'Auto-Sync Patch Granular' : 'Granular Auto-Sync'}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {isId ? 'Kirim perubahan per aset (debounce 1.5s)' : 'Send per-asset diffs (1.5s debounce)'}
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={autoSyncEnabled}
                              disabled={activeRole === 'viewer'}
                              onChange={(e) => onToggleAutoSync(e.target.checked)}
                              className="accent-[#0B6E8C]"
                            />
                          </label>
                          <label className="flex items-center justify-between gap-2 p-2 rounded-md bg-slate-50 dark:bg-[#111A2B] cursor-pointer">
                            <div>
                              <div className="font-medium text-[11px]">
                                {isId ? 'Live Cursor (Lat/Lng)' : 'Live Cursor (Lat/Lng)'}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {isId ? 'Bagikan posisi kursor geografis (hemat kuota)' : 'Share geographic cursor (throttled)'}
                              </div>
                            </div>
                            <input
                              type="checkbox"
                              checked={liveCursorEnabled}
                              disabled={!isMember}
                              onChange={(e) => onToggleLiveCursor(e.target.checked)}
                              className="accent-[#0B6E8C]"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROJECTS & TEAM */}
          {tab === 'projects' && (
            <div className="space-y-4">
              {!user ? (
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111A2B] space-y-3">
                  {pendingJoinProjectId && (
                    <div className="text-[11px] px-2.5 py-1.5 rounded bg-sky-50 dark:bg-cyan-950/40 border border-slate-200 dark:border-cyan-800/60 text-[#0B6E8C] dark:text-cyan-300 font-mono">
                      {isId ? 'Tautan proyek terdeteksi:' : 'Shared project link detected:'}{' '}
                      <span className="font-semibold">{pendingJoinProjectId}</span>
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <p className="text-slate-600 dark:text-slate-300 text-[11px]">
                      {isId
                        ? 'Masuk dengan Google untuk membuka proyek bersama atau melihat daftar proyek cloud Anda.'
                        : 'Sign in with Google to open this shared project or browse your cloud projects.'}
                    </p>
                    <button
                      type="button"
                      disabled={!firebaseAvailable || authBusy}
                      onClick={onSignIn}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-[#0B6E8C] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-50 whitespace-nowrap"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{authBusy ? (isId ? 'Memproses...' : 'Signing in...') : isId ? 'Masuk Google' : 'Sign in with Google'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Join by ID or Share Link */}
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={joinIdInput}
                      onChange={(e) => setJoinIdInput(e.target.value)}
                      placeholder={isId ? 'Masukkan ID atau tautan proyek cloud rekan...' : 'Enter teammate cloud project ID or share URL...'}
                      className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-mono"
                    />
                    <button
                      type="button"
                      disabled={!joinIdInput.trim() || syncBusy}
                      onClick={() => {
                        requestOpenProject(joinIdInput);
                        setJoinIdInput('');
                      }}
                      className="px-3 py-1.5 rounded-md font-medium bg-[#0B6E8C] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40"
                    >
                      {isId ? 'Buka Proyek' : 'Open Project'}
                    </button>
                    <button
                      type="button"
                      onClick={onRefreshProjects}
                      className="p-1.5 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title={isId ? 'Muat ulang daftar' : 'Refresh list'}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {/* Owned & Joined Projects */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold text-[11px] uppercase tracking-wide text-slate-500">
                        {isId ? `Proyek Cloud Saya (${ownedProjects.length})` : `My Cloud Projects (${ownedProjects.length})`}
                      </h3>
                      {!activeProjectId && (
                        <button
                          type="button"
                          disabled={syncBusy}
                          onClick={onPublishCurrentProject}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#0B6E8C] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-50"
                        >
                          <Upload className="w-3 h-3" />
                          <span>{syncBusy ? (isId ? 'Mengunggah...' : 'Uploading...') : isId ? 'Unggah Proyek Aktif' : 'Publish Active Model'}</span>
                        </button>
                      )}
                    </div>
                    {ownedProjects.length === 0 ? (
                      <p className="text-[11px] text-slate-400">
                        {isId ? 'Belum ada proyek yang diunggah ke cloud.' : 'No projects published to cloud yet.'}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {ownedProjects.map((p) => (
                          <div
                            key={p.id}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
                              p.id === activeProjectId
                                ? 'border-[#0B6E8C] bg-slate-50/80 dark:bg-cyan-950/30'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#111A2B]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-medium truncate">{p.name}</div>
                              <div className="text-[10px] text-slate-500 font-mono truncate">
                                {p.id} · {p.nodeCount}N / {p.linkCount}L · {p.isPublic ? 'PUBLIC' : 'PRIVATE'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => requestOpenProject(p.id)}
                                className="px-2.5 py-1 rounded text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-[#0B6E8C]"
                              >
                                {p.id === activeProjectId ? (isId ? 'Aktif' : 'Active') : isId ? 'Buka' : 'Open'}
                              </button>
                              {onDeleteCloudProject && (
                                confirmDeleteId === p.id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteCloudProject(p.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="px-2 py-1 rounded text-[10px] font-semibold bg-rose-600 text-white hover:bg-rose-700"
                                  >
                                    {isId ? 'Yakin Hapus' : 'Confirm'}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(p.id)}
                                    className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                    title={isId ? 'Hapus proyek cloud' : 'Delete cloud project'}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {joinedProjects.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-semibold text-[11px] uppercase tracking-wide text-slate-500">
                        {isId ? `Proyek Bersama (${joinedProjects.length})` : `Shared With Me (${joinedProjects.length})`}
                      </h3>
                      <div className="space-y-1.5">
                        {joinedProjects.map((jp) => (
                          <div
                            key={jp.projectId}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#111A2B]"
                          >
                            <div className="min-w-0">
                              <div className="font-medium truncate">{jp.name}</div>
                              <div className="text-[10px] text-slate-500 font-mono truncate">
                                {jp.projectId} · {jp.role.toUpperCase()}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => requestOpenProject(jp.projectId)}
                              className="px-2.5 py-1 rounded text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-[#0B6E8C]"
                            >
                              {isId ? 'Buka' : 'Open'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Active Project Metadata (Owner rename / Member leave) */}
                  {activeProjectId && (activeRole === 'owner' || isMember) && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-[11px] uppercase tracking-wide text-slate-500">
                          {isId ? 'Info Proyek Aktif' : 'Active Project Info'}
                        </h3>
                        {activeRole === 'owner' && onRenameCloudProject && !editingMeta && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditNameInput(activeProjectName);
                              setEditDescInput(activeProjectDescription);
                              setEditingMeta(true);
                            }}
                            className="flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{isId ? 'Ubah Nama' : 'Rename'}</span>
                          </button>
                        )}
                      </div>

                      {activeRole === 'owner' && editingMeta && onRenameCloudProject ? (
                        <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#111A2B] space-y-2">
                          <input
                            type="text"
                            value={editNameInput}
                            onChange={(e) => setEditNameInput(e.target.value)}
                            maxLength={120}
                            placeholder={isId ? 'Nama proyek cloud' : 'Cloud project name'}
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D131F] text-xs"
                          />
                          <textarea
                            value={editDescInput}
                            onChange={(e) => setEditDescInput(e.target.value)}
                            maxLength={500}
                            rows={2}
                            placeholder={isId ? 'Deskripsi proyek (opsional)' : 'Project description (optional)'}
                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D131F] text-xs resize-none"
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingMeta(false)}
                              className="px-2.5 py-1 rounded text-[11px] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              {isId ? 'Batal' : 'Cancel'}
                            </button>
                            <button
                              type="button"
                              disabled={!editNameInput.trim() || syncBusy}
                              onClick={() => {
                                onRenameCloudProject(editNameInput.trim(), editDescInput.trim());
                                setEditingMeta(false);
                              }}
                              className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#0B6E8C] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40"
                            >
                              <Save className="w-3 h-3" />
                              <span>{isId ? 'Simpan' : 'Save'}</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#111A2B]">
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-xs truncate">{activeProjectName || activeProjectId}</div>
                            <div className="text-[10px] text-slate-500 truncate">
                              {activeProjectDescription || (isId ? 'Belum ada deskripsi proyek.' : 'No project description yet.')}
                            </div>
                          </div>
                          {activeRole !== 'owner' && isMember && onLeaveCloudProject && (
                            confirmLeaveProject ? (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setConfirmLeaveProject(false)}
                                  className="px-2 py-1 rounded text-[10px] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                                >
                                  {isId ? 'Batal' : 'Cancel'}
                                </button>
                                <button
                                  type="button"
                                  disabled={syncBusy}
                                  onClick={() => {
                                    onLeaveCloudProject();
                                    setConfirmLeaveProject(false);
                                  }}
                                  className="px-2 py-1 rounded text-[10px] font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40"
                                >
                                  {isId ? 'Yakin Keluar' : 'Confirm Leave'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmLeaveProject(true)}
                                className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
                              >
                                <LogOut className="w-3 h-3" />
                                <span>{isId ? 'Keluar dari Proyek' : 'Leave Project'}</span>
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Member Management (Owner only) */}
                  {activeProjectId && activeRole === 'owner' && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold text-[11px] uppercase tracking-wide text-slate-500 tabular-nums">
                          {isId
                            ? `Kelola Anggota & Akses (${registeredTeamCount}/${MAX_COLLAB_TEAM_SIZE})`
                            : `Manage Members & Access (${registeredTeamCount}/${MAX_COLLAB_TEAM_SIZE})`}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              const shareUrl = buildCloudShareUrl(
                                window.location.origin,
                                window.location.pathname,
                                activeProjectId
                              );
                              copyText('team-share-url', shareUrl);
                            }}
                            className="flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium"
                          >
                            {copiedKey === 'team-share-url' ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Link2 className="w-3 h-3" />
                            )}
                            <span>{copiedKey === 'team-share-url' ? (isId ? 'Disalin' : 'Copied') : isId ? 'Salin Tautan' : 'Copy Link'}</span>
                          </button>
                          <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={activeIsPublic}
                              onChange={(e) => onTogglePublic(e.target.checked)}
                              className="accent-[#0B6E8C]"
                            />
                            <span>{isId ? 'Tautan baca publik (read-only)' : 'Public read-only link'}</span>
                          </label>
                        </div>
                      </div>

                      {isTeamFull && (
                        <div className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-[11px]">
                          {getTeamLimitReachedMessage(lang)}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        {collaboratorRows.map((row) => {
                          const defaultRole: 'editor' | 'viewer' =
                            row.savedRole === 'editor' ? 'editor' : 'viewer';
                          const selectedRole = roleDrafts[row.uid] ?? defaultRole;
                          const isPending = row.savedRole === null;
                          const hasUnsavedChange = isPending || selectedRole !== row.savedRole;
                          const justSaved = savedMemberUid === row.uid;
                          const onlineStatus = getCollaboratorOnlineStatus(
                            row.uid,
                            presences,
                            connectedUsers
                          );
                          const isConfirmingRemove = confirmRemoveMemberUid === row.uid;

                          return (
                            <div
                              key={row.uid}
                              className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-lg border ${
                                isPending
                                  ? 'border-sky-300 dark:border-cyan-800 bg-slate-50/80 dark:bg-cyan-950/25'
                                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111A2B]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <GoogleAvatar name={row.displayName} photoURL={row.photoURL} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-medium truncate">{row.displayName}</span>
                                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                                    <span
                                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                                        row.isOwner
                                          ? 'text-[#0B6E8C] dark:text-cyan-400'
                                          : isPending
                                            ? 'text-amber-700 dark:text-amber-400'
                                            : 'text-slate-500 dark:text-slate-400'
                                      }`}
                                    >
                                      {row.isOwner
                                        ? isId
                                          ? 'Pemilik'
                                          : 'Owner'
                                        : isPending
                                          ? isId
                                            ? 'Baru terhubung'
                                            : 'Connected'
                                          : row.savedRole === 'editor'
                                            ? 'Editor'
                                            : 'Viewer'}
                                    </span>
                                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                                    <span
                                      className={`inline-flex items-center gap-1 text-[10px] font-mono ${
                                        onlineStatus.isOnline || row.uid === user?.uid
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : 'text-slate-400 dark:text-slate-500'
                                      }`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                          onlineStatus.isOnline || row.uid === user?.uid
                                            ? 'bg-emerald-500'
                                            : 'bg-slate-400/70'
                                        }`}
                                      />
                                      {row.uid === user?.uid
                                        ? 'Online'
                                        : isId
                                          ? onlineStatus.labelId
                                          : onlineStatus.labelEn}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 text-[10px] font-mono text-slate-500">
                                    <span className="truncate max-w-[190px]">{row.uid}</span>
                                    <button
                                      type="button"
                                      onClick={() => copyText(`m-uid-${row.uid}`, row.uid)}
                                      className="p-0.5 hover:text-[#0B6E8C] dark:hover:text-cyan-400"
                                      title={isId ? 'Salin UID' : 'Copy UID'}
                                    >
                                      {copiedKey === `m-uid-${row.uid}` ? (
                                        <Check className="w-2.5 h-2.5 text-emerald-500" />
                                      ) : (
                                        <Copy className="w-2.5 h-2.5" />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {!row.isOwner && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {isConfirmingRemove ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmRemoveMemberUid(null)}
                                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                                      >
                                        {isId ? 'Batal' : 'Cancel'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onRemoveMember(row.uid);
                                          setConfirmRemoveMemberUid(null);
                                          setRoleDrafts((prev) => {
                                            const next = { ...prev };
                                            delete next[row.uid];
                                            return next;
                                          });
                                        }}
                                        className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold"
                                      >
                                        {isId ? 'Yakin Hapus' : 'Confirm'}
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <select
                                        aria-label={isId ? `Peran untuk ${row.displayName}` : `Role for ${row.displayName}`}
                                        value={selectedRole}
                                        onChange={(e) => {
                                          const nextRole = e.target.value as 'editor' | 'viewer';
                                          setRoleDrafts((prev) => ({ ...prev, [row.uid]: nextRole }));
                                        }}
                                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1422] text-[11px]"
                                      >
                                        <option value="viewer">Viewer</option>
                                        <option value="editor">Editor</option>
                                      </select>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (!canAddMemberToTeam(user?.uid, existingMemberUids, row.uid)) {
                                            onTeamLimitReached?.();
                                            return;
                                          }
                                          onAddMember(row.uid, row.displayName, selectedRole, row.photoURL);
                                          setSavedMemberUid(row.uid);
                                          window.setTimeout(() => {
                                            setSavedMemberUid((prev) => (prev === row.uid ? null : prev));
                                          }, 1800);
                                        }}
                                        className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                                          justSaved
                                            ? 'bg-emerald-600 text-white'
                                            : hasUnsavedChange
                                              ? 'bg-[#0B6E8C] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950'
                                              : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1422] text-slate-700 dark:text-slate-200 hover:border-[#0B6E8C]'
                                        }`}
                                      >
                                        {justSaved ? <Check className="w-3 h-3" /> : <Save className="w-3 h-3" />}
                                        <span>{justSaved ? (isId ? 'Tersimpan' : 'Saved') : isId ? 'Simpan' : 'Save'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmRemoveMemberUid(row.uid)}
                                        className="flex items-center gap-1 px-2 py-1 rounded border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-medium"
                                        title={isId ? 'Hapus akses' : 'Remove access'}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        <span>{isId ? 'Hapus' : 'Delete'}</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {collaboratorRows.length <= 1 && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {isId
                            ? 'Bagikan tautan atau ID proyek ini. Rekan yang login Google dan membuka proyek akan otomatis muncul di sini untuk diatur sebagai Viewer atau Editor.'
                            : 'Share this project link or ID. Teammates who sign in with Google and open it will appear here automatically so you can assign Viewer or Editor access.'}
                        </p>
                      )}

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setShowManualUidForm((prev) => !prev)}
                          className="text-[11px] text-[#0B6E8C] dark:text-cyan-400 hover:underline font-medium"
                        >
                          {showManualUidForm
                            ? isId
                              ? 'Sembunyikan input UID manual'
                              : 'Hide manual UID entry'
                            : isId
                              ? 'Atau masukkan UID rekan secara manual'
                              : 'Or enter a teammate UID manually'}
                        </button>
                        {showManualUidForm && (
                          <div className="mt-2 grid sm:grid-cols-[1fr_1fr_92px_auto] gap-1.5">
                            <input
                              type="text"
                              value={memberUidInput}
                              onChange={(e) => setMemberUidInput(e.target.value)}
                              placeholder="UID rekan"
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] font-mono text-[11px]"
                            />
                            <input
                              type="text"
                              value={memberNameInput}
                              onChange={(e) => setMemberNameInput(e.target.value)}
                              placeholder={isId ? 'Nama tampilan' : 'Display name'}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-[11px]"
                            />
                            <select
                              value={memberRoleInput}
                              onChange={(e) => setMemberRoleInput(e.target.value as 'editor' | 'viewer')}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-[11px]"
                            >
                              <option value="viewer">Viewer</option>
                              <option value="editor">Editor</option>
                            </select>
                            <button
                              type="button"
                              disabled={!memberUidInput.trim()}
                              onClick={() => {
                                const trimmedUid = memberUidInput.trim();
                                if (!canAddMemberToTeam(user?.uid, existingMemberUids, trimmedUid)) {
                                  onTeamLimitReached?.();
                                  return;
                                }
                                onAddMember(
                                  trimmedUid,
                                  memberNameInput.trim() || trimmedUid.slice(0, 8),
                                  memberRoleInput
                                );
                                setMemberUidInput('');
                                setMemberNameInput('');
                                setShowManualUidForm(false);
                              }}
                              className="flex items-center justify-center gap-1 px-2.5 py-1 rounded bg-[#0B6E8C] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40 text-[11px] font-medium"
                            >
                              <Save className="w-3 h-3" />
                              <span>{isId ? 'Simpan' : 'Save'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 3: SPATIAL COMMENTS */}
          {tab === 'comments' && (
            <div className="space-y-3">
              {!activeProjectId ? (
                <p className="text-slate-500">
                  {isId ? 'Hubungkan ke proyek cloud terlebih dahulu untuk menambahkan komentar spasial.' : 'Connect to a cloud project first to post spatial comments.'}
                </p>
              ) : (
                <>
                  {!isMember ? (
                    <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111A2B] border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      {isId
                        ? 'Mode tautan baca publik (read-only): hanya pemilik dan anggota tim terdaftar yang dapat menambahkan atau mengedit komentar spasial.'
                        : 'Public read-only link mode: only the owner and listed team members can post or edit spatial comments.'}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111A2B] space-y-2">
                      <textarea
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        rows={2}
                        placeholder={
                          isId
                            ? 'Tulis catatan teknis lapangan / review hidrolis...'
                            : 'Write technical field note / hydraulic review...'
                        }
                        className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1422] text-xs"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={anchorToSelected && Boolean(selectedAssetId)}
                            disabled={!selectedAssetId}
                            onChange={(e) => setAnchorToSelected(e.target.checked)}
                            className="accent-[#0B6E8C]"
                          />
                          <span>
                            {selectedAssetId
                              ? isId
                                ? `Sematkan ke aset ${selectedAssetId}`
                                : `Anchor to asset ${selectedAssetId}`
                              : isId
                                ? 'Sematkan di pusat peta aktif'
                                : 'Anchor to active map center'}
                          </span>
                        </label>
                        <button
                          type="button"
                          disabled={!commentText.trim()}
                          onClick={() => {
                            onAddComment(commentText.trim(), Boolean(anchorToSelected && selectedAssetId));
                            setCommentText('');
                          }}
                          className="px-3 py-1 rounded-md font-medium bg-[#0B6E8C] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40"
                        >
                          {isId ? 'Pin Komentar' : 'Pin Comment'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Comment Status Filter Segmented Control */}
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0A111D] w-fit">
                    {(
                      [
                        { id: 'all', label: isId ? `Semua (${comments.length})` : `All (${comments.length})` },
                        { id: 'open', label: isId ? `Terbuka (${openCommentsCount})` : `Open (${openCommentsCount})` },
                        { id: 'resolved', label: isId ? `Selesai (${resolvedCommentsCount})` : `Resolved (${resolvedCommentsCount})` },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCommentFilter(opt.id)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors tabular-nums ${
                          commentFilter === opt.id
                            ? 'bg-white dark:bg-[#162235] text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {filteredComments.length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      {comments.length === 0
                        ? isId
                          ? 'Belum ada komentar spasial.'
                          : 'No spatial comments yet.'
                        : isId
                          ? 'Tidak ada komentar pada filter ini.'
                          : 'No comments match this filter.'}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {filteredComments.map((c) => (
                        <div
                          key={c.id}
                          className={`p-2.5 rounded-lg border transition-shadow ${
                            c.id === focusedCommentId
                              ? 'border-[#0B6E8C] ring-2 ring-[#0B6E8C]/35 dark:ring-cyan-400/40 bg-slate-50/80 dark:bg-cyan-950/35'
                              : c.status === 'resolved'
                                ? 'border-slate-200 dark:border-slate-800 opacity-65'
                                : 'border-slate-200 dark:border-cyan-900/60 bg-slate-50/80 dark:bg-cyan-950/20'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold">{c.authorName}</span>
                                {c.assetId && (
                                  <button
                                    type="button"
                                    onClick={() => onFocusComment(c)}
                                    className="font-mono text-[10px] text-[#0B6E8C] dark:text-cyan-400 hover:underline"
                                    title={isId ? 'Lompat ke aset di peta' : 'Jump to asset on map'}
                                  >
                                    · {c.assetId}
                                  </button>
                                )}
                                <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                                  · {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
                                </span>
                              </div>
                              <p className="mt-1 text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                                {c.text}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onFocusComment(c)}
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-[#0B6E8C] dark:text-cyan-400"
                                title={isId ? 'Fokus di peta' : 'Focus on map'}
                              >
                                <MapPin className="w-3.5 h-3.5" />
                              </button>
                              {isMember && (activeRole !== 'viewer' || c.authorId === user?.uid) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onToggleCommentStatus(c.id, c.status === 'open' ? 'resolved' : 'open')
                                  }
                                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-emerald-600"
                                  title={c.status === 'open' ? (isId ? 'Tandai selesai' : 'Mark resolved') : isId ? 'Buka kembali' : 'Reopen'}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {(c.authorId === user?.uid || activeRole === 'owner') && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteComment(c.id)}
                                  className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                                  title={isId ? 'Hapus' : 'Delete'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 4: ACTIVITY TIMELINE */}
          {tab === 'activity' && (
            <div className="space-y-3">
              {!activeProjectId ? (
                <p className="text-slate-500">
                  {isId
                    ? 'Hubungkan ke proyek cloud untuk melihat riwayat perubahan tim.'
                    : 'Connect to a cloud project to view team change history.'}
                </p>
              ) : activityEntries.length === 0 ? (
                <p className="text-[11px] text-slate-400">
                  {isId
                    ? 'Belum ada aktivitas perubahan yang tercatat pada proyek ini.'
                    : 'No team change activity recorded for this project yet.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  {activityEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50/50 dark:bg-[#111A2B]"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold">{entry.authorName}</span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {entry.summary || (isId ? 'Memperbarui model' : 'Updated model')}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-slate-500 shrink-0">
                        v{entry.baseVersion} · {formatRelativeActivityTime(entry.createdAtMs, lang)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: REVISIONS */}
          {tab === 'revisions' && (
            <div className="space-y-3">
              {!activeProjectId ? (
                <p className="text-slate-500">
                  {isId ? 'Hubungkan ke proyek cloud untuk menyimpan & memulihkan revisi.' : 'Connect to a cloud project to save & restore revisions.'}
                </p>
              ) : (
                <>
                  {activeRole === 'viewer' ? (
                    <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#111A2B] border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      {isId
                        ? 'Mode Viewer: hanya Pemilik dan Editor yang dapat menyimpan atau memulihkan (rollback) revisi.'
                        : 'Viewer mode: only Owner and Editor can save or restore revisions.'}
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111A2B]">
                      <input
                        type="text"
                        value={revLabel}
                        onChange={(e) => setRevLabel(e.target.value)}
                        placeholder={isId ? 'Label revisi (mis. Rev 1.2 Kalibrasi)' : 'Revision label (e.g. Rev 1.2)'}
                        className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1422] text-xs"
                      />
                      <input
                        type="text"
                        value={revNotes}
                        onChange={(e) => setRevNotes(e.target.value)}
                        placeholder={isId ? 'Catatan singkat (opsional)' : 'Short notes (optional)'}
                        className="px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1422] text-xs"
                      />
                      <button
                        type="button"
                        disabled={!revLabel.trim() || syncBusy}
                        onClick={() => {
                          onCreateRevision(revLabel.trim(), revNotes.trim());
                          setRevLabel('');
                          setRevNotes('');
                        }}
                        className="px-3 py-1.5 rounded-md font-medium bg-[#0B6E8C] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40 whitespace-nowrap"
                      >
                        {isId ? 'Simpan Snapshot' : 'Save Snapshot'}
                      </button>
                    </div>
                  )}

                  {revisions.length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      {isId ? 'Belum ada snapshot revisi tersimpan.' : 'No saved revision snapshots yet.'}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {revisions.map((r) => (
                        <div
                          key={r.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111A2B]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold truncate">{r.label}</div>
                            <div className="text-[10px] text-slate-500 font-mono tabular-nums truncate">
                              {r.authorName} · {r.nodeCount}N / {r.linkCount}L
                              {r.projectExtrasJson ? (isId ? ' · +Data GIS' : ' · +GIS Data') : ''} ·{' '}
                              {new Date(r.createdAtMs).toLocaleString(isId ? 'id-ID' : 'en-US')}
                            </div>
                            {r.notes && <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{r.notes}</div>}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {activeRole !== 'viewer' && (
                              confirmRollbackRevId === r.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRollbackRevId(null)}
                                    className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                                  >
                                    {isId ? 'Batal' : 'Cancel'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmRollbackRevId(null);
                                      onRestoreRevision(r);
                                    }}
                                    className="px-2.5 py-1 rounded bg-[#0B6E8C] text-white dark:bg-cyan-500 dark:text-slate-950 text-[11px] font-semibold"
                                  >
                                    {isId ? 'Yakin Pulihkan' : 'Confirm'}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteRevId(null);
                                    setConfirmRollbackRevId(r.id);
                                  }}
                                  className="px-2.5 py-1 rounded-md border border-[#0B6E8C] text-[#0B6E8C] dark:text-cyan-400 hover:bg-slate-100/80 dark:hover:bg-cyan-950/40 text-[11px] font-medium whitespace-nowrap"
                                >
                                  {isId ? 'Rollback' : 'Restore'}
                                </button>
                              )
                            )}
                            {activeRole === 'owner' && onDeleteRevision && (
                              confirmDeleteRevId === r.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteRevId(null)}
                                    className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px]"
                                  >
                                    {isId ? 'Batal' : 'Cancel'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmDeleteRevId(null);
                                      onDeleteRevision(r.id);
                                    }}
                                    className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold"
                                  >
                                    {isId ? 'Hapus' : 'Delete'}
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmRollbackRevId(null);
                                    setConfirmDeleteRevId(r.id);
                                  }}
                                  className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                  title={isId ? 'Hapus revisi' : 'Delete revision'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 5: CONFLICTS & LOCKS */}
          {tab === 'conflicts' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h3 className="font-semibold text-[11px] uppercase tracking-wide text-slate-500">
                  {isId ? `Kunci Aset Aktif (${activeLocks.length})` : `Active Asset Locks (${activeLocks.length})`}
                </h3>
                {activeLocks.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    {isId ? 'Tidak ada aset yang sedang dikunci rekan.' : 'No assets currently locked by teammates.'}
                  </p>
                ) : (
                  activeLocks.map((lk) => (
                    <div
                      key={`${lk.ownerUid}-${lk.assetId}`}
                      className="flex items-center justify-between px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111A2B]"
                    >
                      <span className="font-mono font-semibold">{lk.assetId}</span>
                      <span className="text-[11px]" style={{ color: lk.color }}>
                        {lk.ownerName}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[11px] uppercase tracking-wide text-slate-500">
                    {isId ? `Log Resolusi Konflik (${conflicts.length})` : `Conflict Resolution Log (${conflicts.length})`}
                  </h3>
                  {conflicts.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearConflicts}
                      className="text-[11px] text-[#0B6E8C] dark:text-cyan-400 hover:underline"
                    >
                      {isId ? 'Bersihkan' : 'Clear'}
                    </button>
                  )}
                </div>
                {conflicts.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    {isId ? 'Tidak ada konflik topologi atau edit bersamaan.' : 'No topology or concurrent edit conflicts.'}
                  </p>
                ) : (
                  conflicts.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 text-[11px]"
                    >
                      <div className="font-semibold text-amber-900 dark:text-amber-200">
                        {c.assetId} · {c.resolution}
                      </div>
                      <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                        {isId ? c.messageId : c.messageEn}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
