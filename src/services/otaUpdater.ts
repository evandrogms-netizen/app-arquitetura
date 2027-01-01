import { Capacitor } from '@capacitor/core';
import type { BundleInfo } from '@capgo/capacitor-updater';

export const OTA_VERSION_URL =
  'https://evandrogms-netizen.github.io/app-arquitetura/version.json';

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

/**
 * Procura por novidades no GitHub Pages gratuito e baixa em segundo plano no APK.
 * Nunca trava o app nem gera erro se estiver sem internet ou no navegador.
 */
const OTA_FETCH_TIMEOUT_MS = 10_000;

export async function checkForAppUpdate(): Promise<ReadyAppUpdate | null> {
  if (!Capacitor.isNativePlatform()) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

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
    if (!res.ok) return null;

    const remote = (await res.json()) as RemoteAppVersion;
    if (!remote?.version || !remote?.url) return null;

    const currentVersion = getCurrentAppVersion();
    if (!isNewerVersion(currentVersion, remote.version)) return null;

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

    return {
      version: remote.version,
      notes: remote.notes,
      bundle,
    };
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }
  }
}

export async function applyReadyAppUpdate(bundle: BundleInfo): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
  await CapacitorUpdater.set(bundle);
}
