import { applySavedDisplayScale } from './lib/displayScale';
applySavedDisplayScale();
import { installLegacyColorMixPolyfill } from './lib/legacyCssCompat';
installLegacyColorMixPolyfill();

try {
  const savedFont = localStorage.getItem('noor_font_family') || 'Vazirmatn';
  const mapFont: Record<string, string> = {
    Vazirmatn: "'Vazirmatn', system-ui, sans-serif",
    BNazanin: "'BNazaninWeb', 'Parastoo', 'Vazirmatn', serif",
    Nastaliq: "'Gulzar', 'Mirza', 'Parastoo', serif",
    Parastoo: "'Parastoo', 'Vazirmatn', serif",
    Samim: "'Samim', 'Vazirmatn', sans-serif",
    AmiriQuran: "'Amiri', 'Amiri Quran', 'Parastoo', serif",
  };
  document.documentElement.style.setProperty('--app-font', mapFont[savedFont] || mapFont.Vazirmatn);
  const savedScale = localStorage.getItem('noor_font_scale') || 'normal';
  const sizeMap: Record<string, string> = { normal: '16px', medium: '17.5px', senior: '19.5px' };
  document.documentElement.style.fontSize = sizeMap[savedScale] || '16px';
} catch {}

import { StrictMode } from 'react';
import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { installGlobalErrorTelemetry } from './lib/errorTelemetry';

installGlobalErrorTelemetry();
import './index.css';

if ('serviceWorker' in navigator) {
  if (Capacitor.isNativePlatform()) {
    // On Native Android/iOS, assets are bundled inside the APK. Unregister any legacy SW so upgrades never serve stale JS/cities.
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.filter((k) => k.startsWith('noor-')).map((k) => caches.delete(k))))
        .catch(() => {});
    }
  } else {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);

try { document.getElementById('noor-celestial-splash')?.remove(); } catch {}
