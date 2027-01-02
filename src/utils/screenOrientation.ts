import { Capacitor } from '@capacitor/core';

export type ScreenMode = 'portrait' | 'landscape';

type ScreenOrientationWithLock = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
};

/**
 * Alterna a orientação da tela para paisagem ('landscape') ou retrato ('portrait').
 * No Android/iOS nativo usa @capacitor/screen-orientation; na web tenta Fullscreen + Screen Orientation API.
 */
export async function lockScreenOrientation(mode: ScreenMode): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { ScreenOrientation } = await import('@capacitor/screen-orientation');
      await ScreenOrientation.lock({ orientation: mode });
      return true;
    } catch {
      return false;
    }
  }

  try {
    if (mode === 'landscape') {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && rootEl.requestFullscreen) {
        await rootEl.requestFullscreen().catch(() => {});
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen().catch(() => {});
    }
    const orientation = screen.orientation as ScreenOrientationWithLock | undefined;
    if (orientation?.lock) {
      await orientation.lock(mode);
      return true;
    }
  } catch {
    // Fallback silencioso caso o navegador exija virar o celular manualmente.
  }
  return false;
}

/**
 * Destrava a orientação da tela e sai de tela cheia ao fechar o modo 3D.
 */
export async function unlockScreenOrientation(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { ScreenOrientation } = await import('@capacitor/screen-orientation');
      await ScreenOrientation.unlock();
    } catch {
      // Ignora se não suportado no aparelho atual.
    }
    return;
  }

  try {
    const orientation = screen.orientation as ScreenOrientationWithLock | undefined;
    orientation?.unlock?.();
  } catch {
    // Ignora caso o navegador não suporte desbloqueio programático.
  }
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
  } catch {
    // Ignora se já saiu da tela cheia.
  }
}
