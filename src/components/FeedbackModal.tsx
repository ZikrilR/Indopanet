import React, { useEffect } from 'react';
import { X, Mail, MessageSquarePlus, Bug, Lightbulb } from 'lucide-react';
import { IndopanetLogo } from './IndopanetLogo';

export interface FeedbackModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  onClose: () => void;
}

const FEEDBACK_EMAIL = 'indopanet@gmail.com';

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, lang = 'id', onClose }) => {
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

  const mailSubject = isId
    ? '[Indopanet] Laporan Bug / Saran Pengembangan'
    : '[Indopanet] Bug Report / Feedback';
  const mailtoHref = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(mailSubject)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Pelaporan & Saran' : 'Report & Feedback'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[950] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="bg-white/98 dark:bg-slate-900/98 backdrop-blur-md border border-sky-200/90 dark:border-sky-800/80 rounded-xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-hidden text-xs flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-4 bg-gradient-to-r from-cyan-50 via-sky-50 to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-cyan-950/60 border-b border-sky-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-sky-200/80 dark:border-sky-800/80 flex items-center justify-center shadow-xs shrink-0">
              <IndopanetLogo className="w-6 h-7" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {isId ? 'Pelaporan & Saran' : 'Report & Feedback'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {FEEDBACK_EMAIL}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-md shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 text-slate-700 dark:text-slate-300 overflow-y-auto flex-1">
          <p className="leading-relaxed">
            {isId
              ? 'Gunakan halaman ini untuk melaporkan bug, error, maupun ketidaksesuaian fitur yang Anda temukan saat menggunakan Indopanet. Anda juga dapat menyampaikan masukan atau saran pengembangan fitur baru langsung kepada pengembang.'
              : 'Use this channel to report bugs, errors, or feature discrepancies you encounter while using Indopanet. You are also welcome to share suggestions and ideas for future improvements directly with the developer.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
            <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-slate-950/60 border border-sky-200/80 dark:border-slate-800 flex items-start gap-2">
              <Bug className="w-4 h-4 text-[#0E7490] dark:text-cyan-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <strong className="text-slate-900 dark:text-slate-100 block mb-0.5">
                  {isId ? 'Bug & Error' : 'Bugs & Errors'}
                </strong>
                <span className="text-slate-600 dark:text-slate-400">
                  {isId
                    ? 'Kendala simulasi, tampilan, atau fitur tidak sesuai.'
                    : 'Simulation issues, display glitches, or mismatched behavior.'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-sky-50/70 dark:bg-slate-950/60 border border-sky-200/80 dark:border-slate-800 flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <strong className="text-slate-900 dark:text-slate-100 block mb-0.5">
                  {isId ? 'Saran Fitur' : 'Suggestions'}
                </strong>
                <span className="text-slate-600 dark:text-slate-400">
                  {isId
                    ? 'Usulan peningkatan alur kerja maupun fitur baru.'
                    : 'Ideas for workflow improvements or new features.'}
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <MessageSquarePlus className="w-4 h-4 text-[#0E7490] dark:text-cyan-400 shrink-0" />
            <span className="leading-snug">
              {isId ? (
                <>
                  Sertakan tangkapan layar atau langkah kejadian jika tersedia agar tim pengembang dapat menindaklanjuti lebih cepat ke{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {FEEDBACK_EMAIL}
                  </span>
                  .
                </>
              ) : (
                <>
                  Include screenshots or steps to reproduce if possible so we can investigate faster at{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {FEEDBACK_EMAIL}
                  </span>
                  .
                </>
              )}
            </span>
          </div>

          <div className="pt-1">
            <a
              href={mailtoHref}
              onClick={onClose}
              className="w-full py-2.5 px-4 bg-[#0E7490] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold rounded-xl shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-1"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>{isId ? 'Kirim Email ke Pengembang' : 'Send Email to Developer'}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
