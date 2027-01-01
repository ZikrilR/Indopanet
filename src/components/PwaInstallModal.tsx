import React, { useEffect } from 'react';
import { MonitorDown, Share, Smartphone, X } from 'lucide-react';
import { IndopanetLogo } from './IndopanetLogo';

export interface PwaInstallModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  isInstallable: boolean;
  isIOS: boolean;
  onTriggerNativeInstall: () => void;
  onClose: () => void;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  isOpen,
  lang,
  isInstallable,
  isIOS,
  onTriggerNativeInstall,
  onClose,
}) => {
  const isEn = lang === 'en';

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Install Indopanet App (PWA)' : 'Instal Aplikasi Indopanet (PWA)'}
      data-testid="pwa-install-modal"
      className="ipn-modal-backdrop-enter fixed inset-0 z-[950] bg-slate-950/55 flex items-center justify-center p-3 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <IndopanetLogo className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {isEn ? 'Install App (PWA)' : 'Instal Aplikasi (PWA)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-3.5 text-slate-700 dark:text-slate-300">
          <p className="leading-relaxed">
            {isEn
              ? 'Install Indopanet as a standalone desktop or mobile Progressive Web App (PWA) so it launches in its own window and runs locally with cached assets.'
              : 'Instal Indopanet sebagai aplikasi mandiri (PWA) di desktop atau ponsel agar terbuka di jendela terpisah tanpa bilah alamat dan berjalan 100% lokal.'}
          </p>

          {isInstallable ? (
            <div className="p-3 rounded-lg border border-slate-200 dark:border-cyan-900/60 bg-slate-50/80 dark:bg-cyan-950/25 space-y-2">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {isEn ? 'Browser install prompt is ready' : 'Dialog instalasi browser siap'}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {isEn
                  ? 'Click the button below to confirm installation directly in Chrome/Edge.'
                  : 'Klik tombol di bawah untuk langsung memunculkan konfirmasi instalasi Chrome/Edge.'}
              </p>
            </div>
          ) : isIOS ? (
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Share className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
                <span>{isEn ? 'Safari on iPhone / iPad' : 'Safari di iPhone / iPad'}</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-[11px]">
                <li>
                  {isEn
                    ? 'Tap the Share icon in Safari’s toolbar.'
                    : 'Ketuk ikon Bagikan (Share) di bilah alat Safari.'}
                </li>
                <li>
                  {isEn
                    ? 'Scroll down and choose “Add to Home Screen”.'
                    : 'Gulir ke bawah lalu pilih “Tambahkan ke Layar Utama”.'}
                </li>
                <li>
                  {isEn ? 'Tap “Add” to finish.' : 'Ketuk “Tambah” untuk menyelesaikan.'}
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                  <MonitorDown className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
                  <span>{isEn ? 'Desktop (Chrome / Edge)' : 'Desktop (Chrome / Edge)'}</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  {isEn
                    ? 'Click the Install icon on the right side of the browser address bar, or open the browser menu (⋮) → Cast, save, and share → Install Indopanet.'
                    : 'Klik ikon Instal di sisi kanan bilah alamat browser, atau buka menu browser (⋮) → Simpan & bagikan → Instal Indopanet.'}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                  <Smartphone className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
                  <span>{isEn ? 'Mobile (Android / iOS)' : 'Ponsel (Android / iOS)'}</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  {isEn
                    ? 'On Android Chrome tap menu (⋮) → Add to Home screen / Install app. On iPhone/iPad Safari tap Share → Add to Home Screen.'
                    : 'Di Chrome Android ketuk menu (⋮) → Instal aplikasi. Di Safari iPhone/iPad ketuk Bagikan → Tambahkan ke Layar Utama.'}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
          >
            {isEn ? 'Close' : 'Tutup'}
          </button>
          {isInstallable && (
            <button
              type="button"
              onClick={onTriggerNativeInstall}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold"
            >
              <MonitorDown className="w-3.5 h-3.5" />
              <span>{isEn ? 'Install Now' : 'Instal Sekarang'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
