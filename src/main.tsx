import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  (window as Window & { __INDOPANET_MOUNTED__?: boolean }).__INDOPANET_MOUNTED__ = true;
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
      <Analytics />
    </ErrorBoundary>
  );
}

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  window.location.protocol !== 'file:'
) {
  window.addEventListener('load', () => {
    if (import.meta.env.PROD) {
      navigator.serviceWorker.register('./sw.js').catch(() => undefined);
    } else {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => undefined);
      if ('caches' in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((k) => k.startsWith('indopanet-'))
                .map((k) => caches.delete(k))
            )
          )
          .catch(() => undefined);
      }
    }
  });
}
