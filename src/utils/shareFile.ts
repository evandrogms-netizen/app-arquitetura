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

const GALLERY_ALBUM_NAME = 'TraçoLab';

async function saveImageToNativeGallery(
  blob: Blob,
  fileName: string,
  base64Data: string,
): Promise<boolean> {
  try {
    const { Media } = await import('@capacitor-community/media');
    const albumsPath = await Media.getAlbumsPath().catch(() => null);
    let albumsRes = await Media.getAlbums();
    const matchAlbum = () =>
      albumsRes.albums.find(
        (a) =>
          a.name === GALLERY_ALBUM_NAME &&
          (!albumsPath?.path || a.identifier.startsWith(albumsPath.path)),
      ) ?? albumsRes.albums.find((a) => a.name === GALLERY_ALBUM_NAME);

    let album = matchAlbum();
    if (!album) {
      await Media.createAlbum({ name: GALLERY_ALBUM_NAME });
      albumsRes = await Media.getAlbums();
      album = matchAlbum();
    }
    if (!album?.identifier) return false;

    const mime = blob.type || 'image/png';
    const dataUrl = `data:${mime};base64,${base64Data}`;
    const baseName = fileName.replace(/\.[^/.]+$/, '');

    await Media.savePhoto({
      path: dataUrl,
      albumIdentifier: album.identifier,
      fileName: baseName,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Salva um arquivo diretamente no armazenamento do celular Android (Capacitor):
 * - 'gallery' → Galeria real (MediaStore / álbum "TraçoLab" via @capacitor-community/media).
 *   Só retorna 'saved-gallery' quando realmente gravado na Galeria!
 *   Fallback honesto: 'saved-documents' (Documents/TraçoLab) ou 'shared' (compartilhamento).
 * - 'documents' → Documents/TraçoLab (fallback 'shared').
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

  if (target === 'gallery') {
    const savedInGallery = await saveImageToNativeGallery(blob, fileName, base64Data);
    if (savedInGallery) {
      return 'saved-gallery';
    }
  }

  try {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    await Filesystem.writeFile({
      path: `TraçoLab/${fileName}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });
    return 'saved-documents';
  } catch {
    // Fallback final para compartilhamento nativo.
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
