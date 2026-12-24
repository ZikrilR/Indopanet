import React, { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  ExternalLink,
  FileCode2,
  GitBranch,
  Globe,
  Heart,
  HelpCircle,
  Info,
  Keyboard,
  MessageSquareWarning,
  MonitorDown,
  Moon,
  Plus,
  Sparkles,
  Sun,
} from 'lucide-react';
import { IndopanetLogo } from './IndopanetLogo';
import { ScenarioRecord } from '../engine/types';

export const GITHUB_REPO_URL = 'https://github.com/ZikrilR/indopanet';

const GithubIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
  </svg>
);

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
  scenariosEnabled?: boolean;
  scenarios?: ScenarioRecord[];
  activeScenarioId?: string | null;
  onToggleScenarios?: () => void;
  onSelectScenario?: (id: string | null) => void;
  onCreateScenario?: () => void;
  onOpenBottomComparison?: () => void;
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
  scenariosEnabled = false,
  scenarios = [],
  activeScenarioId = null,
  onToggleScenarios,
  onSelectScenario,
  onCreateScenario,
  onOpenBottomComparison,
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
    <header className="h-10 shrink-0 bg-white dark:bg-[#0B1422] border-t-2 border-t-[#0B6E8C] dark:border-t-cyan-400 border-b border-slate-200 dark:border-slate-800 px-2 sm:px-3 flex items-center justify-between gap-2 sm:gap-4 z-[620] select-none">
      {/* Zone 1: Brand + Active Local File */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenWelcome}
          aria-label={lang === 'id' ? 'Indopanet Beranda' : 'Indopanet Home'}
          className="flex items-center gap-1.5 sm:gap-2 text-slate-950 dark:text-slate-50 hover:opacity-85 transition-opacity duration-150 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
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
          className="hidden sm:flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors duration-150 truncate max-w-[200px] md:max-w-[300px] lg:max-w-[360px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
        >
          <FileCode2 className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
          <span className="truncate font-mono text-[11px]">{fileLabel}</span>
          {isDirty && (
            <span
              title={lang === 'id' ? 'Perubahan belum disimpan' : 'Unsaved changes'}
              className="text-[#0B6E8C] dark:text-cyan-400 text-xs leading-none font-bold"
            >
              •
            </span>
          )}
        </button>

        {onToggleScenarios && (
          <>
            <span
              aria-hidden="true"
              className="hidden sm:inline h-4 w-px bg-slate-200 dark:bg-slate-800 shrink-0"
            />
            {scenariosEnabled ? (
              <div
                data-testid="header-scenario-switcher"
                className="flex items-center gap-1 h-6.5 px-1.5 rounded-md border border-[#0B6E8C]/35 dark:border-cyan-500/40 bg-[#0B6E8C]/[0.06] dark:bg-cyan-500/10 shrink-0"
              >
                <button
                  type="button"
                  data-testid="header-scenario-toggle"
                  onClick={onToggleScenarios}
                  title={lang === 'id' ? 'Nonaktifkan mode skenario' : 'Turn off scenario mode'}
                  aria-label={lang === 'id' ? 'Nonaktifkan skenario' : 'Disable scenarios'}
                  className="flex items-center text-[#0B6E8C] dark:text-cyan-400 hover:opacity-75 transition-opacity"
                >
                  <GitBranch className="w-3.5 h-3.5 shrink-0" />
                </button>
                <select
                  aria-label={lang === 'id' ? 'Pilih cabang skenario' : 'Select scenario branch'}
                  value={activeScenarioId ?? 'main'}
                  onChange={(e) =>
                    onSelectScenario?.(e.target.value === 'main' ? null : e.target.value)
                  }
                  className="max-w-[96px] sm:max-w-[140px] text-[11px] font-medium bg-transparent text-slate-900 dark:text-cyan-200 focus:outline-none cursor-pointer truncate tabular-nums"
                >
                  <option value="main">{lang === 'id' ? 'Utama (Base)' : 'Main (Base)'}</option>
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (×{s.demandMultiplier})
                    </option>
                  ))}
                </select>
                {onCreateScenario && (
                  <button
                    type="button"
                    onClick={onCreateScenario}
                    title={lang === 'id' ? 'Buat cabang skenario baru' : 'Create scenario branch'}
                    aria-label={lang === 'id' ? 'Buat cabang skenario baru' : 'Create scenario branch'}
                    className="p-0.5 text-[#0B6E8C] dark:text-cyan-400 hover:bg-[#0B6E8C]/10 dark:hover:bg-cyan-400/15 rounded transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                )}
                {onOpenBottomComparison && (
                  <button
                    type="button"
                    onClick={onOpenBottomComparison}
                    className="hidden md:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-[#0B6E8C] dark:text-cyan-300 hover:underline whitespace-nowrap tabular-nums"
                  >
                    {lang === 'id' ? 'Bandingkan' : 'Compare'} ({scenarios.length})
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                data-testid="header-scenario-toggle"
                onClick={onToggleScenarios}
                title={lang === 'id' ? 'Aktifkan cabang skenario' : 'Enable scenario branches'}
                aria-label={lang === 'id' ? 'Aktifkan skenario' : 'Enable scenarios'}
                className="flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
              >
                <GitBranch className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
                <span className="hidden md:inline">
                  {lang === 'id' ? 'Skenario' : 'Scenarios'}
                </span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Zone 2 & 3: Utility Links + Primary Desktop Download Action */}
      <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        <div className="relative" ref={helpContainerRef}>
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            aria-label={lang === 'id' ? 'Bantuan' : 'Help'}
            aria-expanded={helpOpen}
            className="flex items-center gap-1.5 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{lang === 'id' ? 'Bantuan' : 'Help'}</span>
          </button>

          {helpOpen && (
            <div className="ipn-menu-enter-right absolute right-0 mt-1.5 w-[min(16rem,calc(100vw-1rem))] bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_6px_18px_-4px_rgba(15,23,42,0.16)] dark:shadow-[0_10px_24px_-4px_rgba(0,0,0,0.65)] py-1 z-[720]">
              <button
                type="button"
                onClick={() => {
                  onOpenHelpIndopanet();
                  setHelpOpen(false);
                }}
                className="w-full text-left px-3 py-2 text-xs font-semibold text-[#0B6E8C] dark:text-cyan-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors duration-150 flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <BookMarked className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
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
                <Sparkles className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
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
                <BookOpen className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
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
                <Keyboard className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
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
                <Info className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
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
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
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
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
        >
          <MessageSquareWarning className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
          <span className="hidden lg:inline">{lang === 'id' ? 'Lapor & Saran' : 'Feedback'}</span>
        </button>

        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          title={lang === 'id' ? 'Repositori GitHub Indopanet' : 'Indopanet GitHub Repository'}
          aria-label={lang === 'id' ? 'Buka Repositori GitHub Indopanet' : 'Open Indopanet GitHub Repository'}
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
        >
          <GithubIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden lg:inline">GitHub</span>
        </a>

        <button
          type="button"
          onClick={onToggleLang}
          aria-label={lang === 'id' ? 'Ubah Bahasa' : 'Switch Language'}
          className="flex items-center gap-1 px-1.5 sm:px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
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
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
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
            className="ml-0.5 sm:ml-1 flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 text-xs font-semibold text-white dark:text-slate-950 bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-1"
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

export interface HeaderBrandClusterProps {
  projectName: string;
  activeLocalFileName: string | null;
  isDirty: boolean;
  lang: 'id' | 'en';
  onOpenWelcome: () => void;
  onOpenLocalProjects: () => void;
  scenariosEnabled?: boolean;
  scenarios?: ScenarioRecord[];
  activeScenarioId?: string | null;
  onToggleScenarios?: () => void;
  onSelectScenario?: (id: string | null) => void;
  onCreateScenario?: () => void;
  onOpenBottomComparison?: () => void;
}

export const HeaderBrandCluster: React.FC<HeaderBrandClusterProps> = React.memo(({
  projectName,
  activeLocalFileName,
  isDirty,
  lang,
  onOpenWelcome,
  onOpenLocalProjects,
  scenariosEnabled = false,
  scenarios = [],
  activeScenarioId = null,
  onToggleScenarios,
  onSelectScenario,
  onCreateScenario,
  onOpenBottomComparison,
}) => {
  const cleanName = projectName.replace(/\.(ejsdb|idpnet\.json|indopanet\.json|json|inp)$/i, '');
  const fileLabel = activeLocalFileName || `${cleanName}.idpnet.json`;

  return (
    <div className="flex items-center gap-1.5 min-w-0 shrink-0">
      <button
        type="button"
        onClick={onOpenWelcome}
        title={lang === 'id' ? 'Indopanet — Beranda' : 'Indopanet — Home'}
        aria-label={lang === 'id' ? 'Indopanet Beranda' : 'Indopanet Home'}
        className="flex items-center gap-1.5 text-slate-950 dark:text-slate-50 hover:opacity-85 transition-opacity duration-150 whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
      >
        <IndopanetLogo className="w-5 h-6 shrink-0" />
        <span className="font-display text-[13.5px] font-bold tracking-tight hidden sm:inline">
          Indopanet
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenLocalProjects}
        title={fileLabel}
        className="hidden 2xl:flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors duration-150 truncate max-w-[170px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
      >
        <FileCode2 className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
        <span className="truncate font-mono">{fileLabel}</span>
        {isDirty && (
          <span
            title={lang === 'id' ? 'Perubahan belum disimpan' : 'Unsaved changes'}
            className="text-[#0B6E8C] dark:text-cyan-400 text-xs leading-none font-bold"
          >
            •
          </span>
        )}
      </button>

      {onToggleScenarios && (
        scenariosEnabled ? (
          <div
            data-testid="header-scenario-switcher"
            className="flex items-center gap-1 h-6.5 px-1.5 rounded-md border border-[#0B6E8C]/35 dark:border-cyan-500/40 bg-[#0B6E8C]/[0.06] dark:bg-cyan-500/10 shrink-0"
          >
            <button
              type="button"
              data-testid="header-scenario-toggle"
              onClick={onToggleScenarios}
              title={lang === 'id' ? 'Nonaktifkan mode skenario' : 'Turn off scenario mode'}
              aria-label={lang === 'id' ? 'Nonaktifkan skenario' : 'Disable scenarios'}
              className="flex items-center text-[#0B6E8C] dark:text-cyan-400 hover:opacity-75 transition-opacity"
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
            </button>
            <select
              aria-label={lang === 'id' ? 'Pilih cabang skenario' : 'Select scenario branch'}
              value={activeScenarioId ?? 'main'}
              onChange={(e) =>
                onSelectScenario?.(e.target.value === 'main' ? null : e.target.value)
              }
              className="max-w-[84px] sm:max-w-[116px] text-[11px] font-medium bg-transparent text-slate-900 dark:text-cyan-200 focus:outline-none cursor-pointer truncate tabular-nums"
            >
              <option value="main">{lang === 'id' ? 'Utama' : 'Main'}</option>
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (×{s.demandMultiplier})
                </option>
              ))}
            </select>
            {onCreateScenario && (
              <button
                type="button"
                onClick={onCreateScenario}
                title={lang === 'id' ? 'Buat cabang skenario baru' : 'Create scenario branch'}
                aria-label={lang === 'id' ? 'Buat cabang skenario baru' : 'Create scenario branch'}
                className="p-0.5 text-[#0B6E8C] dark:text-cyan-400 hover:bg-[#0B6E8C]/10 dark:hover:bg-cyan-400/15 rounded transition-colors"
              >
                <Plus className="w-3 h-3" />
              </button>
            )}
            {onOpenBottomComparison && (
              <button
                type="button"
                onClick={onOpenBottomComparison}
                title={lang === 'id' ? 'Bandingkan skenario' : 'Compare scenarios'}
                className="hidden 2xl:inline-flex items-center px-1 text-[10px] font-semibold text-[#0B6E8C] dark:text-cyan-300 hover:underline whitespace-nowrap tabular-nums"
              >
                ({scenarios.length})
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            data-testid="header-scenario-toggle"
            onClick={onToggleScenarios}
            title={lang === 'id' ? 'Aktifkan cabang skenario' : 'Enable scenario branches'}
            aria-label={lang === 'id' ? 'Aktifkan skenario' : 'Enable scenarios'}
            className="flex items-center gap-1 p-1 lg:px-1.5 lg:py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
          >
            <GitBranch className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
            <span className="hidden 2xl:inline text-[11px]">
              {lang === 'id' ? 'Skenario' : 'Scenarios'}
            </span>
          </button>
        )
      )}
    </div>
  );
});

export interface HeaderUtilityClusterProps {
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

export const HeaderUtilityCluster: React.FC<HeaderUtilityClusterProps> = React.memo(({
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const cleanName = projectName.replace(/\.(ejsdb|idpnet\.json|indopanet\.json|json|inp)$/i, '');
  const fileLabel = activeLocalFileName || `${cleanName}.idpnet.json`;

  return (
    <div className="flex items-center gap-0.5 shrink-0">
      <button
        type="button"
        onClick={onToggleLang}
        title={lang === 'id' ? 'Ubah Bahasa (ID/EN)' : 'Switch Language (ID/EN)'}
        aria-label={lang === 'id' ? 'Ubah Bahasa' : 'Switch Language'}
        className="flex items-center gap-1 px-1 min-[420px]:px-1.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
      >
        <Globe className="w-3.5 h-3.5 hidden min-[420px]:inline shrink-0" />
        <span className="font-mono font-semibold">{lang === 'id' ? 'ID' : 'EN'}</span>
      </button>

      <button
        type="button"
        onClick={onToggleDarkMode}
        title={
          darkMode
            ? lang === 'id'
              ? 'Mode Terang'
              : 'Light mode'
            : lang === 'id'
              ? 'Mode Gelap'
              : 'Dark mode'
        }
        aria-label={
          darkMode
            ? lang === 'id'
              ? 'Mode Terang'
              : 'Light mode'
            : lang === 'id'
              ? 'Mode Gelap'
              : 'Dark mode'
        }
        className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
      >
        {darkMode ? <Sun className="w-3.5 h-3.5 text-cyan-400" /> : <Moon className="w-3.5 h-3.5" />}
      </button>

      {!isPwaInstalled && (
        <button
          type="button"
          data-testid="pwa-install-btn"
          onClick={onInstallPwa}
          aria-label={lang === 'id' ? 'Instal Aplikasi' : 'Install App'}
          title={lang === 'id' ? 'Instal Aplikasi (PWA)' : 'Install App (PWA)'}
          className="hidden 2xl:flex items-center gap-1 ml-0.5 px-2 py-1 text-[11px] font-semibold text-white dark:text-slate-950 bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
        >
          <MonitorDown className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'id' ? 'Instal' : 'Install'}</span>
        </button>
      )}

      <a
        href={GITHUB_REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="header-github-link"
        title={lang === 'id' ? 'Repositori GitHub Indopanet' : 'Indopanet GitHub Repository'}
        aria-label={lang === 'id' ? 'Buka Repositori GitHub Indopanet' : 'Open Indopanet GitHub Repository'}
        className="hidden sm:flex items-center justify-center p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
      >
        <GithubIcon className="w-4 h-4" />
      </a>

      <div className="relative" ref={menuRef}>
        <button
          type="button"
          data-testid="header-help-menu-btn"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={lang === 'id' ? 'Menu & Bantuan' : 'Menu & Help'}
          title={lang === 'id' ? 'Bantuan, Proyek, Donasi & Masukan' : 'Help, Project, Donate & Feedback'}
          aria-expanded={menuOpen}
          className={`flex items-center justify-center p-1 lg:p-1.5 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
            menuOpen
              ? 'bg-slate-200/80 dark:bg-slate-800 text-[#0B6E8C] dark:text-cyan-300'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {menuOpen && (
          <div className="ipn-menu-enter-right absolute right-0 mt-1.5 w-[min(16.5rem,calc(100vw-1rem))] bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_6px_18px_-4px_rgba(15,23,42,0.16)] dark:shadow-[0_10px_24px_-4px_rgba(0,0,0,0.65)] py-1 z-[720]">
            <button
              type="button"
              onClick={() => {
                onOpenLocalProjects();
                setMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 mb-1"
            >
              <span className="flex items-center gap-2 min-w-0">
                <FileCode2 className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
                <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200 truncate">
                  {fileLabel}
                </span>
              </span>
              {isDirty && (
                <span className="text-[#0B6E8C] dark:text-cyan-400 text-xs font-bold shrink-0">•</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenHelpIndopanet();
                setMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 text-xs font-semibold text-[#0B6E8C] dark:text-cyan-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2">
                <BookMarked className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
                <span>help.indopanet</span>
              </span>
              <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                {lang === 'id' ? 'Panduan' : 'Guide'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenWelcome();
                setMenuOpen(false);
              }}
              className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
              {lang === 'id' ? 'Halaman Selamat Datang' : 'Welcome page'}
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenScripts();
                setMenuOpen(false);
              }}
              className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
              {lang === 'id' ? 'Dokumentasi Scripting API' : 'Scripting API'}
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenShortcuts();
                setMenuOpen(false);
              }}
              className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2"
            >
              <Keyboard className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
              {lang === 'id' ? 'Pintasan Keyboard' : 'Keyboard shortcuts'}
            </button>

            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

            {onOpenDonateModal && (
              <button
                type="button"
                onClick={() => {
                  onOpenDonateModal();
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2"
              >
                <Heart className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                {lang === 'id' ? 'Dukung Indopanet (Donasi)' : 'Support Indopanet (Donate)'}
              </button>
            )}
            {onOpenFeedbackModal && (
              <button
                type="button"
                onClick={() => {
                  onOpenFeedbackModal();
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2"
              >
                <MessageSquareWarning className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
                {lang === 'id' ? 'Lapor Bug & Saran' : 'Report Bug & Feedback'}
              </button>
            )}
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="help-menu-github-link"
              onClick={() => setMenuOpen(false)}
              className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2">
                <GithubIcon className="w-3.5 h-3.5 text-slate-700 dark:text-slate-200 shrink-0" />
                <span>{lang === 'id' ? 'Repositori GitHub' : 'GitHub Repository'}</span>
              </span>
              <ExternalLink className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
            </a>
            {!isPwaInstalled && (
              <button
                type="button"
                onClick={() => {
                  onInstallPwa();
                  setMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs font-medium text-[#0B6E8C] dark:text-cyan-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2"
              >
                <MonitorDown className="w-3.5 h-3.5" />
                {lang === 'id' ? 'Instal Aplikasi (PWA)' : 'Install App (PWA)'}
              </button>
            )}

            <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
            <button
              type="button"
              onClick={() => {
                onOpenAbout();
                setMenuOpen(false);
              }}
              className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-center gap-2"
            >
              <Info className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
              <span>{lang === 'id' ? 'Tentang & Lisensi (© ZeecDev)' : 'About & MIT License'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
