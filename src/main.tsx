import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource-variable/manrope';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Als Homescreen-App auf iOS die ganze Bildschirmhöhe nutzen (siehe index.css)
const standalone =
  (navigator as Navigator & { standalone?: boolean }).standalone === true ||
  matchMedia('(display-mode: standalone)').matches;
if (standalone && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
  const root = document.documentElement;
  root.classList.add('standalone');
  const fit = () => {
    const portrait = matchMedia('(orientation: portrait)').matches;
    const full = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    root.style.setProperty('--app-h', `${Math.max(full, window.innerHeight)}px`);
  };
  fit();
  addEventListener('resize', fit);
  addEventListener('orientationchange', fit);
}

// Browser bitten, die Daten nicht bei Speicherknappheit zu löschen
void navigator.storage?.persist?.().catch(() => {});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Nur im Dev-Modus: Datenbank für Tests erreichbar
if (import.meta.env.DEV) {
  void import('./db').then(({ db }) => ((window as unknown as { __db: unknown }).__db = db));
}
