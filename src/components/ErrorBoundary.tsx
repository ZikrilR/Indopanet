import React from 'react';
import { IndopanetLogo } from './IndopanetLogo';
import { getTranslations, Language } from '../i18n/translations';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function getStoredLanguage(): Language {
  try {
    return localStorage.getItem('indopanet_lang_v1') === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
}

const CHUNK_RELOAD_KEY = 'indopanet_chunk_reload_ts';

function isDynamicImportError(message: string): boolean {
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\w-]+ failed/i.test(
    message
  );
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const tr = getTranslations(getStoredLanguage()).errorBoundary;
    return {
      hasError: true,
      message: error.message || tr.defaultMessage,
    };
  }

  componentDidCatch(error: Error) {
    if (!isDynamicImportError(error.message || '')) return;
    try {
      const now = Date.now();
      const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
      if (!last || now - last > 15_000) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
        window.location.reload();
      }
    } catch {
      // ignore storage errors
    }
  }

  handleResetAutosave = () => {
    try {
      localStorage.removeItem('indopanet_autosave_v1');
      localStorage.removeItem('indopanet_symbology_themes_v1');
      localStorage.removeItem('indopanet_boq_settings_v1');
      localStorage.removeItem('indopanet_iwa_settings_v1');
      localStorage.removeItem('indopanet_scada_polling_v1');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const tr = getTranslations(getStoredLanguage()).errorBoundary;
      return (
        <div className="min-h-dvh flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 sm:p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[8px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3">
              <IndopanetLogo className="w-7 h-8 shrink-0" />
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {tr.title}
              </h1>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 break-words">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors"
              >
                {tr.reloadApp}
              </button>
              <button
                type="button"
                onClick={this.handleResetAutosave}
                className="px-4 py-2 text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                {tr.resetAutosave}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
