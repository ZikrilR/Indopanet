import React, { useEffect, useState } from 'react';
import {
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
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  buildCloudShareUrl,
  CollabAssetLock,
  CollabConflict,
  CollabMemberRecord,
  CollabRole,
  ProjectRevisionMeta,
  RemotePresence,
  SpatialComment,
} from '../engine/cloudCollabSync';
import { CloudProjectSummary } from '../services/firebaseCollabService';

export interface CloudCollabModalProps {
  open: boolean;
  onClose: () => void;
  lang: 'id' | 'en';
  firebaseAvailable: boolean;
  user: User | null;
  authBusy: boolean;
  syncBusy: boolean;
  activeProjectId: string | null;
  activeProjectName: string;
  activeRole: CollabRole;
  activeIsPublic: boolean;
  autoSyncEnabled: boolean;
  liveCursorEnabled: boolean;
  lastSyncedLabel: string | null;
  ownedProjects: CloudProjectSummary[];
  joinedProjects: Array<{
    projectId: string;
    name: string;
    role: 'editor' | 'viewer';
    ownerId: string;
  }>;
  members: CollabMemberRecord[];
  presences: RemotePresence[];
  activeLocks: CollabAssetLock[];
  comments: SpatialComment[];
  revisions: ProjectRevisionMeta[];
  conflicts: CollabConflict[];
  selectedAssetId: string | null;
  errorMessage: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleAutoSync: (enabled: boolean) => void;
  onToggleLiveCursor: (enabled: boolean) => void;
  onPublishCurrentProject: () => void;
  onManualSyncNow: () => void;
  onDisconnectProject: () => void;
  onOpenCloudProject: (projectId: string) => void;
  onTogglePublic: (isPublic: boolean) => void;
  onRefreshProjects: () => void;
  onAddMember: (uid: string, displayName: string, role: 'editor' | 'viewer') => void;
  onRemoveMember: (uid: string) => void;
  onAddComment: (text: string, anchorSelectedAsset: boolean) => void;
  onToggleCommentStatus: (commentId: string, nextStatus: 'open' | 'resolved') => void;
  onDeleteComment: (commentId: string) => void;
  onFocusComment: (comment: SpatialComment) => void;
  onCreateRevision: (label: string, notes: string) => void;
  onRestoreRevision: (rev: ProjectRevisionMeta) => void;
  onClearConflicts: () => void;
  onDeleteCloudProject?: (projectId: string) => void;
  initialTab?: CollabTab;
  focusedCommentId?: string | null;
  pendingJoinProjectId?: string | null;
}

export type CollabTab = 'status' | 'projects' | 'comments' | 'revisions' | 'conflicts';

export const CloudCollabModal: React.FC<CloudCollabModalProps> = ({
  open,
  onClose,
  lang,
  firebaseAvailable,
  user,
  authBusy,
  syncBusy,
  activeProjectId,
  activeProjectName,
  activeRole,
  activeIsPublic,
  autoSyncEnabled,
  liveCursorEnabled,
  lastSyncedLabel,
  ownedProjects,
  joinedProjects,
  members,
  presences,
  activeLocks,
  comments,
  revisions,
  conflicts,
  selectedAssetId,
  errorMessage,
  onSignIn,
  onSignOut,
  onToggleAutoSync,
  onToggleLiveCursor,
  onPublishCurrentProject,
  onManualSyncNow,
  onDisconnectProject,
  onOpenCloudProject,
  onTogglePublic,
  onRefreshProjects,
  onAddMember,
  onRemoveMember,
  onAddComment,
  onToggleCommentStatus,
  onDeleteComment,
  onFocusComment,
  onCreateRevision,
  onRestoreRevision,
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
  const [commentText, setCommentText] = useState('');
  const [anchorToSelected, setAnchorToSelected] = useState(true);
  const [revLabel, setRevLabel] = useState('');
  const [revNotes, setRevNotes] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
  const copyText = (key: string, val: string) => {
    void navigator.clipboard?.writeText(val).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const peersCount = presences.filter((p) => p.userId !== user?.uid).length;
  const openCommentsCount = comments.filter((c) => c.status === 'open').length;

  return (
    <div
      className="fixed inset-0 z-[920] bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Kolaborasi Cloud (Opsional)' : 'Cloud Collaboration (Optional)'}
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden text-slate-800 dark:text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-[#EEF3F8] dark:bg-[#0B1422]">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeProjectId ? (
              <Cloud className="w-4 h-4 text-[#0E7490] dark:text-cyan-400 shrink-0" />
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
                    ? 'bg-[#0E7490] text-white dark:bg-cyan-500 dark:text-slate-950'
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
            <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-[11px]">
              {errorMessage}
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
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-[#0E7490] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-50 whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{authBusy ? (isId ? 'Memproses...' : 'Signing in...') : isId ? 'Masuk Google' : 'Sign in with Google'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#111A2B] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{user.displayName || user.email}</p>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        <span className="truncate max-w-[200px]">UID: {user.uid}</span>
                        <button
                          type="button"
                          onClick={() => copyText('uid', user.uid)}
                          className="p-0.5 hover:text-[#0E7490] dark:hover:text-cyan-400"
                          title={isId ? 'Salin UID untuk undangan tim' : 'Copy UID for team invite'}
                        >
                          {copiedKey === 'uid' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        </button>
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
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-[#0E7490] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-50"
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
                              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0E7490] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40 text-[11px] font-medium"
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
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid sm:grid-cols-2 gap-2.5">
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
                            className="accent-[#0E7490]"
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
                            onChange={(e) => onToggleLiveCursor(e.target.checked)}
                            className="accent-[#0E7490]"
                          />
                        </label>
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
                    <div className="text-[11px] px-2.5 py-1.5 rounded bg-sky-50 dark:bg-cyan-950/40 border border-sky-200 dark:border-cyan-800/60 text-[#0E7490] dark:text-cyan-300 font-mono">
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
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold bg-[#0E7490] hover:bg-[#0B5E75] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-50 whitespace-nowrap"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{authBusy ? (isId ? 'Memproses...' : 'Signing in...') : isId ? 'Masuk Google' : 'Sign in with Google'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Join by ID */}
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={joinIdInput}
                      onChange={(e) => setJoinIdInput(e.target.value)}
                      placeholder={isId ? 'Masukkan ID proyek cloud rekan...' : 'Enter teammate cloud project ID...'}
                      className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111A2B] text-xs font-mono"
                    />
                    <button
                      type="button"
                      disabled={!joinIdInput.trim() || syncBusy}
                      onClick={() => {
                        onOpenCloudProject(joinIdInput.trim());
                        setJoinIdInput('');
                      }}
                      className="px-3 py-1.5 rounded-md font-medium bg-[#0E7490] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40"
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
                    <h3 className="font-semibold text-[11px] uppercase tracking-wide text-slate-500">
                      {isId ? `Proyek Cloud Saya (${ownedProjects.length})` : `My Cloud Projects (${ownedProjects.length})`}
                    </h3>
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
                                ? 'border-[#0E7490] bg-sky-50/70 dark:bg-cyan-950/30'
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
                                onClick={() => onOpenCloudProject(p.id)}
                                className="px-2.5 py-1 rounded text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-[#0E7490]"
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
                              onClick={() => onOpenCloudProject(jp.projectId)}
                              className="px-2.5 py-1 rounded text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-[#0E7490]"
                            >
                              {isId ? 'Buka' : 'Open'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Member Management (Owner only) */}
                  {activeProjectId && activeRole === 'owner' && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-[11px] uppercase tracking-wide text-slate-500">
                          {isId ? 'Kelola Anggota & Akses' : 'Manage Members & Access'}
                        </h3>
                        <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={activeIsPublic}
                            onChange={(e) => onTogglePublic(e.target.checked)}
                            className="accent-[#0E7490]"
                          />
                          <span>{isId ? 'Tautan baca publik (read-only)' : 'Public read-only link'}</span>
                        </label>
                      </div>
                      <div className="grid sm:grid-cols-[1fr_1fr_92px_auto] gap-1.5">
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
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                        <button
                          type="button"
                          disabled={!memberUidInput.trim()}
                          onClick={() => {
                            onAddMember(
                              memberUidInput.trim(),
                              memberNameInput.trim() || memberUidInput.trim().slice(0, 8),
                              memberRoleInput
                            );
                            setMemberUidInput('');
                            setMemberNameInput('');
                          }}
                          className="flex items-center justify-center gap-1 px-2.5 py-1 rounded bg-[#0E7490] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40 text-[11px]"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{isId ? 'Tambah' : 'Add'}</span>
                        </button>
                      </div>
                      {members.length > 0 && (
                        <div className="space-y-1">
                          {members.map((m) => (
                            <div
                              key={m.uid}
                              className="flex items-center justify-between px-2.5 py-1.5 rounded bg-slate-50 dark:bg-[#111A2B] border border-slate-200 dark:border-slate-800"
                            >
                              <div className="min-w-0">
                                <span className="font-medium">{m.displayName}</span>
                                <span className="ml-2 text-[10px] font-mono text-slate-500">
                                  {m.role.toUpperCase()} · {m.uid.slice(0, 10)}…
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemoveMember(m.uid)}
                                className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                                title={isId ? 'Hapus akses' : 'Remove member'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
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
                          className="accent-[#0E7490]"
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
                        className="px-3 py-1 rounded-md font-medium bg-[#0E7490] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40"
                      >
                        {isId ? 'Pin Komentar' : 'Pin Comment'}
                      </button>
                    </div>
                  </div>

                  {comments.length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      {isId ? 'Belum ada komentar spasial.' : 'No spatial comments yet.'}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {comments.map((c) => (
                        <div
                          key={c.id}
                          className={`p-2.5 rounded-lg border transition-shadow ${
                            c.id === focusedCommentId
                              ? 'border-[#0E7490] ring-2 ring-[#0E7490]/35 dark:ring-cyan-400/40 bg-sky-50/70 dark:bg-cyan-950/35'
                              : c.status === 'resolved'
                                ? 'border-slate-200 dark:border-slate-800 opacity-65'
                                : 'border-sky-200 dark:border-cyan-900/60 bg-sky-50/40 dark:bg-cyan-950/20'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-semibold">{c.authorName}</span>
                                {c.assetId && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-mono text-[10px]">
                                    {c.assetId}
                                  </span>
                                )}
                                <span className="text-[10px] text-slate-500 font-mono">
                                  {c.lat.toFixed(4)}, {c.lng.toFixed(4)}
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
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-[#0E7490] dark:text-cyan-400"
                                title={isId ? 'Fokus di peta' : 'Focus on map'}
                              >
                                <MapPin className="w-3.5 h-3.5" />
                              </button>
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

          {/* TAB 4: REVISIONS */}
          {tab === 'revisions' && (
            <div className="space-y-3">
              {!activeProjectId ? (
                <p className="text-slate-500">
                  {isId ? 'Hubungkan ke proyek cloud untuk menyimpan & memulihkan revisi.' : 'Connect to a cloud project to save & restore revisions.'}
                </p>
              ) : (
                <>
                  {activeRole !== 'viewer' && (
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
                        className="px-3 py-1.5 rounded-md font-medium bg-[#0E7490] text-white dark:bg-cyan-500 dark:text-slate-950 disabled:opacity-40 whitespace-nowrap"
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
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#111A2B]"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{r.label}</div>
                            <div className="text-[10px] text-slate-500 font-mono truncate">
                              {r.authorName} · {r.nodeCount}N / {r.linkCount}L ·{' '}
                              {new Date(r.createdAtMs).toLocaleString(isId ? 'id-ID' : 'en-US')}
                            </div>
                            {r.notes && <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{r.notes}</div>}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRestoreRevision(r)}
                            className="px-2.5 py-1 rounded-md border border-[#0E7490] text-[#0E7490] dark:text-cyan-400 hover:bg-sky-50 dark:hover:bg-cyan-950/40 text-[11px] font-medium whitespace-nowrap"
                          >
                            {isId ? 'Rollback' : 'Restore'}
                          </button>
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
                      className="text-[11px] text-[#0E7490] dark:text-cyan-400 hover:underline"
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
