export interface RuntimeEnvOverride {
  indopanetDesktop?: {
    isElectron?: boolean;
    runtime?: string;
  };
  userAgent?: string;
  protocol?: string;
}

/**
 * Returns true when running inside the packaged Electron Desktop (.exe) app.
 * The Indopanet AI Agent is strictly Web-only and disabled/hidden on Desktop.
 */
export function isDesktopAppRuntime(override?: RuntimeEnvOverride): boolean {
  if (override) {
    if (
      override.indopanetDesktop?.isElectron === true ||
      (typeof override.indopanetDesktop?.runtime === 'string' &&
        override.indopanetDesktop.runtime.toLowerCase().includes('electron'))
    ) {
      return true;
    }
    if (override.userAgent && /Electron/i.test(override.userAgent)) {
      return true;
    }
    if (override.protocol === 'file:') {
      return true;
    }
    return false;
  }

  if (typeof window === 'undefined') {
    return false;
  }

  const w = window as Window & {
    indopanetDesktop?: {
      isElectron?: boolean;
      runtime?: string;
    };
  };

  if (
    w.indopanetDesktop?.isElectron === true ||
    (typeof w.indopanetDesktop?.runtime === 'string' &&
      w.indopanetDesktop.runtime.toLowerCase().includes('electron'))
  ) {
    return true;
  }

  if (typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent)) {
    return true;
  }

  if (window.location?.protocol === 'file:') {
    return true;
  }

  return false;
}
