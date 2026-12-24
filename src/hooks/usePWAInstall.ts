import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __INDOPANET_DEFERRED_INSTALL_PROMPT__?: BeforeInstallPromptEvent | null;
  }
}

export function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneMq =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  return standaloneMq || (window.navigator as unknown as { standalone?: boolean }).standalone === true;
}

function detectIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && (window.navigator.maxTouchPoints || 0) > 1;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__INDOPANET_DEFERRED_INSTALL_PROMPT__ ?? null : null
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandaloneMode());
  const [isIOS, setIsIOS] = useState<boolean>(() => detectIOSDevice());

  useEffect(() => {
    setIsInstalled(detectStandaloneMode());
    setIsIOS(detectIOSDevice());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEv = e as BeforeInstallPromptEvent;
      window.__INDOPANET_DEFERRED_INSTALL_PROMPT__ = promptEv;
      setDeferredPrompt(promptEv);
    };

    const handleAppInstalled = () => {
      window.__INDOPANET_DEFERRED_INSTALL_PROMPT__ = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayModeChange = () => {
      setIsInstalled(detectStandaloneMode());
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt ?? window.__INDOPANET_DEFERRED_INSTALL_PROMPT__ ?? null;
    if (!promptEvent) return 'unavailable';
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    window.__INDOPANET_DEFERRED_INSTALL_PROMPT__ = null;
    setDeferredPrompt(null);
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    return outcome;
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}
