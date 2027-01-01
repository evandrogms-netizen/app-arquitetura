import { Capacitor } from '@capacitor/core';

export const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export type DriveAuthResult =
  | { ok: true; accessToken: string; expiresAt: number }
  | {
      ok: false;
      reason: 'not_configured' | 'offline' | 'cancelled' | 'native_unsupported' | 'error';
      message?: string;
    };

/**
 * Interface limpa para permitir plugar login nativo/Custom Tabs
 * no empacotamento Android (Capacitor) sem alterar a lógica de sincronização.
 */
export interface DriveAuthProvider {
  isConfigured(): boolean;
  requestAccessToken(interactive: boolean): Promise<DriveAuthResult>;
  revokeToken(token: string): Promise<void>;
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (resp: GoogleTokenResponse) => void;
    error_callback?: () => void;
  }) => {
    requestAccessToken: (opts?: { prompt?: string }) => void;
  };
  revoke: (token: string, done: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

let gsiLoadPromise: Promise<boolean> | null = null;

function loadGoogleIdentityScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.google?.accounts?.oauth2) return Promise.resolve(true);
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GSI_SCRIPT_SRC}"]`,
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.oauth2)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.oauth2));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

function getClientId(): string {
  const value = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  return typeof value === 'string' ? value.trim() : '';
}

export const webDriveAuthProvider: DriveAuthProvider = {
  isConfigured() {
    return getClientId().length > 0;
  },

  async requestAccessToken(interactive: boolean): Promise<DriveAuthResult> {
    if (Capacitor.isNativePlatform()) {
      return {
        ok: false,
        reason: 'native_unsupported',
        message:
          'No aplicativo do celular, suas plantas ficam salvas direto no aparelho. Você pode enviar a Prancha pelo botão Compartilhar ou abrir o TraçoLab no navegador para conectar ao Google Drive.',
      };
    }

    const clientId = getClientId();
    if (!clientId) {
      return { ok: false, reason: 'not_configured' };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, reason: 'offline' };
    }

    const loaded = await loadGoogleIdentityScript();
    if (!loaded || !window.google?.accounts?.oauth2) {
      return { ok: false, reason: 'offline' };
    }

    const oauth2 = window.google.accounts.oauth2;

    return new Promise<DriveAuthResult>((resolve) => {
      try {
        const client = oauth2.initTokenClient({
          client_id: clientId,
          scope: DRIVE_FILE_SCOPE,
          callback: (resp) => {
            if (resp.access_token) {
              const expiresInMs = (resp.expires_in ?? 3500) * 1000;
              resolve({
                ok: true,
                accessToken: resp.access_token,
                expiresAt: Date.now() + expiresInMs,
              });
            } else if (resp.error === 'popup_closed_by_user' || resp.error === 'access_denied') {
              resolve({ ok: false, reason: 'cancelled' });
            } else {
              resolve({ ok: false, reason: 'error', message: resp.error });
            }
          },
          error_callback: () => {
            resolve({ ok: false, reason: 'cancelled' });
          },
        });

        client.requestAccessToken({ prompt: interactive ? 'consent' : '' });
      } catch {
        resolve({ ok: false, reason: 'error' });
      }
    });
  },

  async revokeToken(token: string): Promise<void> {
    if (!token || typeof window === 'undefined' || !window.google?.accounts?.oauth2) {
      return;
    }
    await new Promise<void>((resolve) => {
      window.google!.accounts!.oauth2!.revoke(token, () => resolve());
    });
  },
};
