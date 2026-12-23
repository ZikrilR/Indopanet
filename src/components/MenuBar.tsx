import React, { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  FileCode2,
  Globe,
  Heart,
  HelpCircle,
  Info,
  Keyboard,
  MessageSquareWarning,
  MonitorDown,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { IndopanetLogo } from './IndopanetLogo';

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
  isPwaInstalled: boolean;
  onInstallPwa: () => void;
  onOpenHelpIndopanet: () => void;
  onOpenShortcuts: () => void;
  onOpenAbout: () => void;
  onOpenScripts: () => void;
  onOpenDonateModal?: () => void;
  onOpenFeedbackModal?: () => void;
}

export const MenuBar: React.FC<MenuBarProps> = React.memo(({
  projectName,
  activeLocalFileName,
  isDirty,
  lang,
  darkMode,
  onToggleLang,
  onToggleDarkMode,
  onOpenWelcome,
  onOpenLocalProjects,
  isPwaInstalled,
  onInstallPwa,
  onOpenHelpIndopanet,
  onOpenShortcuts,
  onOpenAbout,
  onOpenScripts,
  onOpenDonateModal,
  onOpenFeedbackModal,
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

  const cleanName = projectName.replace(/\.(ejsdb|idpnet\.json|indopanet\.json|json|inp)$/i, '');
  const fileLabel = activeLocalFileName || `${cleanName}.idpnet.json`;

  return (
    <header className="h-10 shrink-0 bg-[#F8FAFC] dark:bg-[#08101C] border-t-2 border-t-[#0B6E8C] dark:border-t-cyan-400 border-b border-slate-200/95 dark:border-slate-800/95 px-2 sm:px-3 flex items-center justify-between gap-2 sm:gap-4 z-[620] select-none">
      {/* Zone 1: Brand + Active Local File */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenWelcome}
          aria-label={lang === 'id' ? 'Indopanet Beranda' : 'Indopanet Home'}
          className="flex items-center gap-1.5 sm:gap-2 text-slate-950 dark:text-slate-50 hover:opacity-85 transition-opacity duration-150 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <IndopanetLogo className="w-5 h-6 shrink-0" />
          <span className="font-display text-sm sm:text-[15px] font-bold tracking-tight">Indopanet</span>
        </button>

        <span
          aria-hidden="true"
          className="hidden sm:inline text-slate-300 dark:text-slate-700 text-xs font-light select-none"
        >
          /
        </span>

        <button
          type="button"
          onClick={onOpenLocalProjects}
          title={fileLabel}
          className="hidden sm:flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors duration-150 truncate max-w-[200px] md:max-w-[300px] lg:max-w-[360px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <FileCode2 className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400 shrink-0" />
          <span className="truncate font-mono text-[11px]">{fileLabel}</span>
          {isDirty && (
            <span
              title={lang === 'id' ? 'Perubahan belum disimpan' : 'Unsaved changes'}
              className="text-[#0E7490] dark:text-cyan-400 text-xs leading-none font-bold"
            >
              •
            </span>
          )}
        </button>
      </div>

      {/* Zone 2 & 3: Utility Links + Primary Desktop Download Action */}
      <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        <div className="relative" ref={helpContainerRef}>
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            aria-label={lang === 'id' ? 'Bantuan' : 'Help'}
            aria-expanded={helpOpen}
            className="flex items-center gap-1.5 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{lang === 'id' ? 'Bantuan' : 'Help'}</span>
          </button>

          {helpOpen && (
            <div className="ipn-menu-enter-right absolute right-0 mt-1.5 w-[min(16rem,calc(100vw-1rem))] bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-slate-700/80 rounded-lg shadow-[0_14px_32px_-10px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.75)] py-1 z-[720]">
              <button
                type="button"
                onClick={() => {
                  onOpenHelpIndopanet();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs font-semibold text-[#0E7490] dark:text-cyan-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors duration-150 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <BookMarked className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400" />
                  <span>help.indopanet</span>
                </span>
                <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                  {lang === 'id' ? 'Panduan Lengkap' : 'Full Guide'}
                </span>
              </button>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  onOpenWelcome();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors duration-150 flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400" />
                {lang === 'id' ? 'Halaman Selamat Datang' : 'Welcome page'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenScripts();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors duration-150 flex items-center gap-2"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400" />
                {lang === 'id' ? 'Dokumentasi Scripting API' : 'Scripting API'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenShortcuts();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors duration-150 flex items-center gap-2"
              >
                <Keyboard className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400" />
                {lang === 'id' ? 'Pintasan Keyboard' : 'Keyboard shortcuts'}
              </button>
              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  onOpenAbout();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors duration-150 flex items-center gap-2"
              >
                <Info className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400" />
                <span>{lang === 'id' ? 'Tentang & Lisensi (© ZeecDev)' : 'About & MIT License'}</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenDonateModal}
          title={lang === 'id' ? 'Dukung Pengembangan Indopanet' : 'Support Indopanet Development'}
          aria-label={lang === 'id' ? 'Donasi' : 'Donate'}
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <Heart className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
          <span className="hidden lg:inline">{lang === 'id' ? 'Donasi' : 'Donate'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenFeedbackModal}
          title={
            lang === 'id'
              ? 'Pelaporan Bug, Error & Saran'
              : 'Report Bugs, Errors & Feedback'
          }
          aria-label={lang === 'id' ? 'Lapor & Saran' : 'Report & Feedback'}
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <MessageSquareWarning className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400 shrink-0" />
          <span className="hidden lg:inline">{lang === 'id' ? 'Lapor & Saran' : 'Feedback'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleLang}
          aria-label={lang === 'id' ? 'Ubah Bahasa' : 'Switch Language'}
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <Globe className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px]">{lang === 'id' ? 'ID' : 'EN'}</span>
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
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          {darkMode ? <Sun className="w-3.5 h-3.5 text-cyan-400" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Primary Header Action: Install App (PWA) — hidden automatically when running in standalone mode */}
        {!isPwaInstalled && (
          <button
            type="button"
            data-testid="pwa-install-btn"
            onClick={onInstallPwa}
            aria-label={lang === 'id' ? 'Instal Aplikasi' : 'Install App'}
            title={lang === 'id' ? 'Instal Aplikasi (PWA)' : 'Install App (PWA)'}
            className="ml-0.5 sm:ml-1 flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 text-xs font-semibold text-white dark:text-slate-950 bg-[#0E7490] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-1"
          >
            <MonitorDown className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden min-[380px]:inline">
              {lang === 'id' ? 'Instal Aplikasi' : 'Install App'}
            </span>
            <span className="min-[380px]:hidden">
              {lang === 'id' ? 'Instal' : 'Install'}
            </span>
          </button>
        )}
      </div>
    </header>
  );
});
