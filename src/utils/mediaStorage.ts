export type AvatarMap = Record<string, string>;

export type GalleryCategory = 'Pelayanan' | 'Kegiatan' | 'Ramadhan' | 'Fasilitas';

export interface GalleryPhoto {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  dataUrl: string;
  authorName: string;
  authorUid: string;
  createdAt: number;
}

export const GALLERY_CATEGORIES: readonly GalleryCategory[] = [
  'Pelayanan',
  'Kegiatan',
  'Ramadhan',
  'Fasilitas',
];

const AVATARS_STORAGE_KEY = 'ks_user_avatars_v1';
const GALLERY_STORAGE_KEY = 'ks_clinic_gallery_v1';

/**
 * Compresses an uploaded image File into a crisp JPEG data URL using HTML5 Canvas.
 * Supports optional center square crop for profile avatars.
 */
export function compressImageToDataUrl(
  file: File,
  options: { maxDim: number; quality?: number; squareCrop?: boolean }
): Promise<string> {
  const { maxDim, quality = 0.78, squareCrop = false } = options;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung di perangkat ini.'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Perangkat tidak mendukung pemrosesan gambar.'));
            return;
          }

          if (squareCrop) {
            const side = Math.min(img.naturalWidth, img.naturalHeight);
            const sx = (img.naturalWidth - side) / 2;
            const sy = (img.naturalHeight - side) / 2;
            const out = Math.min(maxDim, side || maxDim);
            canvas.width = out;
            canvas.height = out;
            ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out);
          } else {
            const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
            const scale = maxSide > maxDim ? maxDim / maxSide : 1;
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          }

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        } catch {
          reject(new Error('Gagal memproses ukuran gambar.'));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function loadStoredAvatars(): AvatarMap {
  try {
    const raw = localStorage.getItem(AVATARS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as AvatarMap) : {};
  } catch {
    return {};
  }
}

export function saveStoredAvatars(map: AvatarMap): boolean {
  try {
    localStorage.setItem(AVATARS_STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function loadStoredGallery(): GalleryPhoto[] {
  try {
    const raw = localStorage.getItem(GALLERY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GalleryPhoto[]) : [];
  } catch {
    return [];
  }
}

export function saveStoredGallery(items: GalleryPhoto[]): boolean {
  try {
    localStorage.setItem(GALLERY_STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch {
    return false;
  }
}
