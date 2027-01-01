import React, { useEffect } from 'react';
import { X, Heart, ExternalLink, ShieldCheck } from 'lucide-react';
import { IndopanetLogo } from './IndopanetLogo';

export interface DonateModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  onClose: () => void;
}

export const DonateModal: React.FC<DonateModalProps> = ({ isOpen, lang = 'id', onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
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
      aria-label={isId ? 'Dukung Pengembangan Indopanet' : 'Support Indopanet Development'}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[950] bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-md max-h-[92dvh] overflow-hidden text-xs flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 bg-gradient-to-r from-rose-50 via-pink-50 to-sky-50 dark:from-slate-950 dark:via-slate-900 dark:to-sky-950 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[8px] bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-xs shrink-0">
              <IndopanetLogo className="w-6 h-7" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {isId ? 'Dukung Pengembangan Indopanet' : 'Support Indopanet Development'}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {isId ? 'SocioBuzz Tribe · ZeecDev' : 'SocioBuzz Tribe · ZeecDev'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 text-slate-700 dark:text-slate-300 overflow-y-auto flex-1">
          <p className="leading-relaxed">
            {isId
              ? 'Indopanet dikembangkan secara mandiri dan terbuka untuk mendukung para insinyur hidrolika, perencana SPAM, dan akademisi di seluruh Indonesia. Aplikasi ini dibangun sepenuhnya (pure) melalui rangkaian prompt yang terus diperbarui dan dioptimalkan setiap saat. Dukungan donasi Anda sangat berarti untuk mengapresiasi pengembang yang merancang serta mengolah prompt menjadi sistem dan fitur-fitur baru, sekaligus membantu biaya perpanjangan hosting dan domain agar Indopanet tetap aktif dan gratis digunakan.'
              : 'Indopanet is independently and openly developed to empower hydraulic engineers, water supply planners, and academics across Indonesia. Built entirely (pure) through continuous prompt engineering and optimization, your donation is deeply appreciated to recognize the developer who designs and transforms prompts into new systems and features, while supporting hosting and domain renewals to keep Indopanet active and 100% free to use.'}
          </p>

          <div className="p-3 rounded-[8px] bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-[11px]">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-900 dark:text-slate-100 block mb-0.5">
                {isId ? '100% Aman & Transparan' : '100% Secure & Transparent'}
              </strong>
              <span>
                {isId
                  ? 'Tautan donasi resmi diarahkan langsung melalui platform terpercaya SocioBuzz Tribe.'
                  : 'Official donation links are routed securely through the trusted SocioBuzz Tribe platform.'}
              </span>
            </div>
          </div>

          <div className="pt-2">
            <a
              href="https://sociabuzz.com/zeecdev/tribe"
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white font-semibold rounded-[8px] shadow-md flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Heart className="w-4 h-4 fill-current" />
              <span>{isId ? 'Buka Halaman Donasi (SocioBuzz)' : 'Open Donation Page (SocioBuzz)'}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
