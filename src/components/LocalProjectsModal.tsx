import React, { useEffect } from 'react';
import {
  FileCode2,
  FolderOpen,
  HardDrive,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { LocalProjectRecord } from '../engine/types';
import { useI18n } from '../i18n/I18nContext';
import { IndopanetLogo } from './IndopanetLogo';

export interface LocalProjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  localProjects: LocalProjectRecord[];
  currentProjectId: string;
  currentProjectName: string;
  activeLocalFileName: string | null;
  onRenameCurrentProject: (name: string) => void;
  onSaveToLocalFile: () => void;
  onSaveAsLocalFile: () => void;
  onPickFromDisk: () => void;
  onLoadProject: (record: LocalProjectRecord) => void;
  onDeleteLocalProject: (projectId: string) => void;
  onNewEmptyProject: () => void;
  onImportInpClick: () => void;
}

export const LocalProjectsModal: React.FC<LocalProjectsModalProps> = ({
  isOpen,
  onClose,
  localProjects,
  currentProjectId,
  currentProjectName,
  activeLocalFileName,
  onRenameCurrentProject,
  onSaveToLocalFile,
  onSaveAsLocalFile,
  onPickFromDisk,
  onLoadProject,
  onDeleteLocalProject,
  onNewEmptyProject,
  onImportInpClick,
}) => {
  const { lang } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isId = lang === 'id';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Manajer Proyek Lokal Indopanet' : 'Indopanet Local Project Manager'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[1000] bg-slate-950/55 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#F3F6FA] dark:bg-[#0B1422] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <IndopanetLogo className="w-6 h-7 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {isId ? 'Manajer Proyek Lokal & Berkas Perangkat' : 'Local Project Manager & Device Files'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400">
                {isId
                  ? '100% Penyimpanan Lokal tanpa akun atau server eksternal · Semua fitur terbuka penuh'
                  : '100% Local-first storage with no accounts or cloud dependency · All features unlocked'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup Manajer Proyek' : 'Close Project Manager'}
            className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-sky-200/60 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-white/80 dark:bg-slate-900/80">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/50 rounded-lg p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                <span>{isId ? 'Proyek Aktif Saat Ini' : 'Current Active Project'}</span>
                {activeLocalFileName && (
                  <span className="font-mono text-[10px] text-sky-700 dark:text-cyan-300 truncate max-w-[150px]">
                    {activeLocalFileName}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={currentProjectName}
                onChange={(e) => onRenameCurrentProject(e.target.value)}
                aria-label={isId ? 'Nama Proyek Aktif' : 'Active Project Name'}
                className="w-full px-3 py-1.5 text-sm font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onSaveToLocalFile}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-md transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isId ? 'Simpan Lokal' : 'Save Local'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSaveAsLocalFile}
                  className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-700 rounded-md"
                >
                  {isId ? 'Simpan Sebagai...' : 'Save As...'}
                </button>
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/50 rounded-lg p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <HardDrive className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                  <span>{isId ? 'Berkas dari Perangkat Anda' : 'Files from Your Computer'}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {isId ? (
                    <>
                      Mendukung file proyek <span className="font-mono">.idpnet.json</span> maupun
                      model EPANET standar <span className="font-mono">.inp</span> langsung dari folder lokal.
                    </>
                  ) : (
                    <>
                      Supports <span className="font-mono">.idpnet.json</span> project files and
                      standard EPANET <span className="font-mono">.inp</span> models directly from disk.
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onNewEmptyProject();
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isId ? 'Proyek Kosong' : 'Empty Project'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPickFromDisk();
                    onClose();
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-sky-600 text-white rounded-md hover:opacity-90 transition-opacity"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{isId ? 'Buka File Proyek' : 'Open File'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onImportInpClick();
                    onClose();
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-700 rounded-md"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>{isId ? 'Impor .INP' : 'Import .INP'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {isId
                ? `Draf Tersimpan di Perangkat (${localProjects.length})`
                : `Saved Local Drafts (${localProjects.length})`}
            </h3>
            {localProjects.length === 0 ? (
              <div className="text-xs text-slate-500 py-6 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg text-center">
                {isId
                  ? 'Belum ada draf proyek tersimpan. Klik Simpan Lokal atau buat proyek baru langsung di peta Indonesia.'
                  : 'No saved local drafts yet. Click Save Local or start drawing directly on the Indonesia map.'}
              </div>
            ) : (
              <div className="divide-y divide-sky-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {localProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {proj.name}
                        {proj.id === currentProjectId && (
                          <span className="ml-2 text-[10px] font-mono text-sky-600 dark:text-cyan-400">
                            · {isId ? 'Aktif' : 'Active'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {proj.nodeCount} Node · {proj.linkCount} Link · {proj.flowUnits} ({proj.headlossFormula})
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadProject(proj);
                          onClose();
                        }}
                        className="px-2.5 py-1 text-xs font-medium bg-sky-600 text-white rounded hover:bg-sky-700"
                      >
                        {isId ? 'Buka' : 'Open'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLocalProject(proj.id)}
                        aria-label={isId ? `Hapus draf ${proj.name}` : `Delete draft ${proj.name}`}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 shrink-0">
          <span>Copyright © ZeecDev · MIT Open Source Edition</span>
          <span>
            {isId ? 'Data proyek tersimpan penuh di perangkat Anda' : 'Project data stored 100% locally on your device'}
          </span>
        </div>
      </div>
    </div>
  );
};
