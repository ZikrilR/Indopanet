import React, { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  FileCode2,
  Globe,
  HelpCircle,
  Info,
  Keyboard,
  MonitorDown,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';

export interface MenuBarProps {
  projectName: string;
  activeLocalFileName: string | null;
  isDirty: boolean;
  lang: 'id' | 'en';
  darkMode: boolean;
  onToggleLang: () => void;
  onToggleDarkMode: () => void;
  onOpenWelcome: () => void;
  onOpenLocalProjects: () => void;
  onOpenDesktopExeModal: () => void;
  onOpenHelpIndopanet: () => void;
  onOpenShortcuts: () => void;
  onOpenAbout: () => void;
  onOpenScripts: () => void;
}

export const MenuBar: React.FC<MenuBarProps> = ({
  projectName,
  activeLocalFileName,
  isDirty,
  lang,
  darkMode,
  onToggleLang,
  onToggleDarkMode,
  onOpenWelcome,
  onOpenLocalProjects,
  onOpenDesktopExeModal,
  onOpenHelpIndopanet,
  onOpenShortcuts,
  onOpenAbout,
  onOpenScripts,
}) => {
  const [helpOpen, setHelpOpen] = useState(false);
  const helpContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!helpOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (helpContainerRef.current && !helpContainerRef.current.contains(e.target as Node)) {
        setHelpOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [helpOpen]);

  const cleanName = projectName.replace(/\.(ejsdb|indopanet\.json|json|inp)$/i, '');
  const fileLabel = activeLocalFileName || `${cleanName}.indopanet.json`;

  return (
    <header className="h-10 shrink-0 bg-gradient-to-r from-sky-50/95 via-cyan-50/85 to-sky-100/90 dark:from-slate-950/95 dark:via-slate-900/95 dark:to-sky-950/90 backdrop-blur-md border-b border-sky-200/80 dark:border-sky-900/60 px-3 flex items-center justify-between gap-3 z-[620] select-none">
      {/* Zone 1: Brand + Active Local File */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenWelcome}
          aria-label={lang === 'id' ? 'Indopanet Beranda' : 'Indopanet Home'}
          className="flex items-center gap-2 text-slate-900 dark:text-slate-100 hover:opacity-85 transition-opacity whitespace-nowrap shrink-0"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-sky-600 dark:text-cyan-400"
          >
            <path
              d="M12 2.5C12 2.5 5 10.2 5 15a7 7 0 0 0 14 0c0-4.8-7-12.5-7-12.5Z"
              fill="currentColor"
              fillOpacity="0.18"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M9.5 15.5a2.5 2.5 0 0 0 2.5 2.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-sm font-bold tracking-tight">Indopanet</span>
        </button>

        <button
          type="button"
          onClick={onOpenLocalProjects}
          title={fileLabel}
          className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-sky-700 dark:hover:text-cyan-300 truncate max-w-[340px]"
        >
          <FileCode2 className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
          <span className="truncate font-mono text-[11px]">{fileLabel}</span>
          {isDirty && (
            <span
              title={lang === 'id' ? 'Perubahan belum disimpan' : 'Unsaved changes'}
              className="text-sky-700 dark:text-cyan-300 text-xs leading-none"
            >
              •
            </span>
          )}
        </button>
      </div>

      {/* Zone 2 & 3: Utility Links + Primary Desktop Download Action */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <div className="relative" ref={helpContainerRef}>
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-cyan-200 rounded hover:bg-sky-200/50 dark:hover:bg-sky-900/40 whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{lang === 'id' ? 'Bantuan' : 'Help'}</span>
          </button>

          {helpOpen && (
            <div className="absolute right-0 mt-1 w-64 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-sky-800/70 rounded-lg shadow-lg py-1 z-[700]">
              <button
                type="button"
                onClick={() => {
                  onOpenHelpIndopanet();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs font-semibold text-sky-700 dark:text-cyan-300 hover:bg-sky-50 dark:hover:bg-sky-900/40 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <BookMarked className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                  <span>help.indopanet</span>
                </span>
                <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                  {lang === 'id' ? 'Panduan Lengkap' : 'Full Guide'}
                </span>
              </button>
              <div className="my-1 border-t border-sky-100 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  onOpenWelcome();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-900/40 flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                {lang === 'id' ? 'Halaman Selamat Datang' : 'Welcome page'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenScripts();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-900/40 flex items-center gap-2"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                {lang === 'id' ? 'Dokumentasi Scripting API' : 'Scripting API'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenShortcuts();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-900/40 flex items-center gap-2"
              >
                <Keyboard className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                {lang === 'id' ? 'Pintasan Keyboard' : 'Keyboard shortcuts'}
              </button>
              <div className="my-1 border-t border-sky-100 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  onOpenAbout();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-900/40 flex items-center gap-2"
              >
                <Info className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                <span>{lang === 'id' ? 'Tentang & Lisensi (© ZeecDev)' : 'About & MIT License'}</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleLang}
          aria-label={lang === 'id' ? 'Ubah Bahasa' : 'Switch Language'}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-cyan-200 rounded hover:bg-sky-200/50 dark:hover:bg-sky-900/40 whitespace-nowrap"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{lang === 'id' ? 'ID' : 'EN'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={
            darkMode
              ? lang === 'id'
                ? 'Mode Terang'
                : 'Light mode'
              : lang === 'id'
                ? 'Mode Gelap'
                : 'Dark mode'
          }
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-200/50 dark:hover:bg-sky-900/40 rounded transition-colors"
        >
          {darkMode ? <Sun className="w-3.5 h-3.5 text-cyan-300" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Primary Header Action: Unduh .exe Desktop Installer Kit */}
        <button
          type="button"
          onClick={onOpenDesktopExeModal}
          aria-label={lang === 'id' ? 'Unduh .exe' : 'Download .exe'}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors whitespace-nowrap shrink-0 shadow-xs"
        >
          <MonitorDown className="w-3.5 h-3.5" />
          <span>{lang === 'id' ? 'Unduh .exe' : 'Download .exe'}</span>
        </button>
      </div>
    </header>
  );
};
