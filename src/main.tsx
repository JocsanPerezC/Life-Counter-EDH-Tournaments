import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/fredoka/index.css';
import '@/styles/base.css';
import '@/styles/board.css';
import '@/styles/sheets.css';
import '@/styles/games.css';
import '@/styles/modes.css';
import '@/styles/tournament.css';
import '@/styles/motion.css';
import { App } from '@/App';
import { connectBackButton } from '@/lib/device';

// En la app de Android los archivos ya vienen dentro; el service worker es solo para la web.
if (!Capacitor.isNativePlatform()) registerSW({ immediate: true });
connectBackButton();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
