import { Capacitor } from '@capacitor/core';
import type { BundleInfo } from '@capgo/capacitor-updater';

export const OTA_VERSION_URL =
  'https://evandrogms-netizen.github.io/app-arquitetura/version.json';

export const APK_DOWNLOAD_URL =
  'https://github.com/evandrogms-netizen/app-arquitetura/releases/latest/download/TracoLab.apk';

export interface RemoteAppVersion {
  version: string;
  url: string;
  notes?: string;
  publishedAt?: string;
}

export interface ReadyAppUpdate {
  version: string;
  notes?: string;
  bundle: BundleInfo;
}

export type OtaCheckPhase = 'checking' | 'downloading';

export type OtaCheckResult =
  | { status: 'ready'; update: ReadyAppUpdate }
  | { status: 'up-to-date'; version: string }
  | { status: 'new-apk-available'; version: string; notes?: string }
  | { status: 'offline'; message: string }
  | { status: 'error'; message: string };

function parseSemver(version: string): [number, number, number] | null {
  if (typeof version !== 'string') return null;
  const cleaned = version.trim().replace(/^v/i, '');
  const parts = cleaned.split('.');
  if (parts.length < 2 || parts.length > 3) return null;

  const nums = parts.map((p) => {
    if (!/^\d+$/.test(p)) return NaN;
    return Number(p);
  });
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;

  return [nums[0], nums[1], nums[2] ?? 0];
}

/**
 * Compara versões numéricas (ex.: "1.0.1" > "1.0.0").
 * Retorna false para versões iguais, menores ou inválidas.
 */
export function isNewerVersion(
  currentVersion: string,
  remoteVersion: string,
): boolean {
  const curr = parseSemver(currentVersion);
  const rem = parseSemver(remoteVersion);
  if (!curr || !rem) return false;

  for (let i = 0; i < 3; i++) {
    if (rem[i] > curr[i]) return true;
    if (rem[i] < curr[i]) return false;
  }
  return false;
}

export function getCurrentAppVersion(): string {
  try {
    return typeof __APP_VERSION__ === 'string' && __APP_VERSION__
      ? __APP_VERSION__
      : '1.0.0';
  } catch {
    return '1.0.0';
  }
}

export async function notifyNativeAppReady(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Silencioso se o plugin não responder no ambiente atual.
  }
}

const OTA_FETCH_TIMEOUT_MS = 10_000;

/**
 * Verifica atualizações com retorno detalhado para feedback visual na tela.
 * No Android/iOS nativo, baixa o bundle e já agenda via CapacitorUpdater.next()
 * para aplicar na próxima abertura mesmo se o usuário não tocar no aviso.
 */
export async function checkForAppUpdateDetailed(
  onPhase?: (phase: OtaCheckPhase) => void,
): Promise<OtaCheckResult> {
  const currentVersion = getCurrentAppVersion();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      message: 'Sem internet agora. Conecte ao Wi-Fi para procurar novidades.',
    };
  }

  onPhase?.('checking');

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? globalThis.setTimeout(() => controller.abort(), OTA_FETCH_TIMEOUT_MS)
    : null;

  try {
    const res = await fetch(`${OTA_VERSION_URL}?t=${Date.now()}`, {
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!res.ok) {
      return {
        status: 'error',
        message: 'Não deu para verificar novidades agora. Tente em instantes.',
      };
    }

    const remote = (await res.json()) as RemoteAppVersion;
    if (!remote?.version || !remote?.url) {
      return { status: 'up-to-date', version: currentVersion };
    }

    if (!isNewerVersion(currentVersion, remote.version)) {
      return { status: 'up-to-date', version: currentVersion };
    }

    if (!Capacitor.isNativePlatform()) {
      return {
        status: 'new-apk-available',
        version: remote.version,
        notes: remote.notes,
      };
    }

    onPhase?.('downloading');
    const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
    const listed = await CapacitorUpdater.list().catch(() => ({
      bundles: [] as BundleInfo[],
    }));
    const existing = listed.bundles.find(
      (b) =>
        b.version === remote.version &&
        b.status !== 'error' &&
        b.status !== 'downloading',
    );
    const bundle =
      existing ??
      (await CapacitorUpdater.download({
        url: remote.url,
        version: remote.version,
      }));

    // Agenda automaticamente para aplicar na próxima abertura mesmo sem toque.
    await CapacitorUpdater.next({ id: bundle.id }).catch(() => {});

    return {
      status: 'ready',
      update: {
        version: remote.version,
        notes: remote.notes,
        bundle,
      },
    };
  } catch {
    return {
      status: 'error',
      message: 'Não deu para procurar atualização agora. Confira sua internet.',
    };
  } finally {
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }
  }
}

/**
 * Procura por novidades no GitHub Pages gratuito e baixa em segundo plano no APK.
 * Nunca trava o app nem gera erro se estiver sem internet ou no navegador.
 */
export async function checkForAppUpdate(): Promise<ReadyAppUpdate | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const result = await checkForAppUpdateDetailed();
  return result.status === 'ready' ? result.update : null;
}

export async function applyReadyAppUpdate(bundle: BundleInfo): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
  await CapacitorUpdater.set(bundle);
}
