import { useEffect } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export function vibrate(milliseconds: number) {
  navigator.vibrate?.(milliseconds);
}

/** Sin animaciones: porque lo pide el sistema o por el ajuste de la app (App.tsx lo marca). */
export const motionOff = () =>
  document.documentElement.dataset.animations === 'off' ||
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** Evita que la pantalla se apague. En Android lo hace también MainActivity. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const request = async () => {
      try {
        if (document.visibilityState === 'visible' && 'wakeLock' in navigator)
          lock = await navigator.wakeLock.request('screen');
      } catch {
        // El navegador puede negarlo (batería baja); el contador sigue funcionando.
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}

/** Botón «atrás» de Android: cierra la hoja abierta o deja la app en segundo plano. */
export function connectBackButton() {
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener('backButton', () => {
    if (history.state?.sheet) history.back();
    else void App.minimizeApp();
  });
}
