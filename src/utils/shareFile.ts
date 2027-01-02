import { Capacitor } from '@capacitor/core';

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('read_failed'));
    reader.readAsDataURL(blob);
  });
}

export function downloadDataUrl(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  link.click();
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, fileName);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface NativeShareOptions {
  base64Data: string;
  fileName: string;
  title: string;
  text: string;
  dialogTitle: string;
}

/**
 * Compartilha um arquivo em base64 no Android/iOS nativo via Cache + Share.
 * Retorna true se o compartilhamento nativo foi usado, ou false na web.
 */
export async function shareNativeBase64File(
  options: NativeShareOptions,
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const saved = await Filesystem.writeFile({
    path: options.fileName,
    data: options.base64Data,
    directory: Directory.Cache,
  });
  await Share.share({
    title: options.title,
    text: options.text,
    url: saved.uri,
    dialogTitle: options.dialogTitle,
  });
  return true;
}

export type NativeSaveOutcome =
  | 'saved-gallery'
  | 'saved-documents'
  | 'shared'
  | 'downloaded';

/**
 * Salva um arquivo diretamente no armazenamento do celular Android (Capacitor):
 * - 'gallery' → Pictures/TraçoLab (ExternalStorage, fallback Documents/TraçoLab, fallback Share)
 * - 'documents' → Documents/TraçoLab (Documents, fallback Share)
 * Na web, faz download normal pelo navegador.
 */
export async function saveBlobToDeviceFolder(
  blob: Blob,
  fileName: string,
  target: 'gallery' | 'documents',
  shareMeta: { title: string; text: string; dialogTitle: string },
): Promise<NativeSaveOutcome> {
  if (!Capacitor.isNativePlatform()) {
    downloadBlob(blob, fileName);
    return 'downloaded';
  }

  const base64Data = await blobToBase64(blob);
  const { Filesystem, Directory } = await import('@capacitor/filesystem');

  if (target === 'gallery') {
    const attempts: Array<{ dir: typeof Directory[keyof typeof Directory]; path: string }> = [
      { dir: Directory.ExternalStorage, path: `Pictures/TraçoLab/${fileName}` },
      { dir: Directory.Documents, path: `TraçoLab/${fileName}` },
    ];
    for (const attempt of attempts) {
      try {
        await Filesystem.writeFile({
          path: attempt.path,
          data: base64Data,
          directory: attempt.dir,
          recursive: true,
        });
        return 'saved-gallery';
      } catch {
        // Tenta próximo diretório ou fallback para Share.
      }
    }
  } else {
    try {
      await Filesystem.writeFile({
        path: `TraçoLab/${fileName}`,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true,
      });
      return 'saved-documents';
    } catch {
      // Fallback para Share abaixo.
    }
  }

  await shareNativeBase64File({ base64Data, fileName, ...shareMeta });
  return 'shared';
}

/**
 * Salva ou compartilha um Blob em qualquer plataforma (Web: download/Web Share; APK: Share nativo).
 */
export async function saveOrShareBlob(
  blob: Blob,
  fileName: string,
  shareMeta: { title: string; text: string; dialogTitle: string },
  preferShareOnWeb = false,
): Promise<'shared' | 'downloaded'> {
  if (Capacitor.isNativePlatform()) {
    const base64Data = await blobToBase64(blob);
    await shareNativeBase64File({ base64Data, fileName, ...shareMeta });
    return 'shared';
  }

  if (preferShareOnWeb) {
    const file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' });
    if (
      typeof navigator !== 'undefined' &&
      'share' in navigator &&
      (!('canShare' in navigator) || navigator.canShare({ files: [file] }))
    ) {
      await navigator.share({
        title: shareMeta.title,
        text: shareMeta.text,
        files: [file],
      });
      return 'shared';
    }
  }

  downloadBlob(blob, fileName);
  return 'downloaded';
}
