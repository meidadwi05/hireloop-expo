import {File} from 'expo-file-system';
import type {ImagePickerAsset} from 'expo-image-picker';
import {Platform} from 'react-native';

import type {ImageUploadInput} from './api/onboarding.api';

export const MAX_PHOTO_MB = 7;
export const PHOTO_FORMATS = 'JPG, JPEG, PNG, atau WebP';
export type UploadTarget = 'avatar' | 'ktp';

export class PhotoValidationError extends Error {
  constructor(readonly title: string, message: string) {
    super(message);
  }
}

export function photoUploadError(target: UploadTarget, error: unknown): string {
  const message = (error as {response?: {data?: {message?: unknown}}} | null)?.response?.data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  return target === 'ktp'
    ? 'Foto KTP Tidak Valid: NIK tidak terbaca atau sudah terdaftar. Harap unggah foto yang jelas dan tidak tertutup.'
    : 'Gagal mengunggah pas foto ke server.';
}

const limits = {
  avatar: {bytes: 700 * 1024, edge: 1280, qualities: [0.88, 0.78]},
  ktp: {bytes: 1536 * 1024, edge: 2400, qualities: [0.94, 0.88]},
};

async function photoSize(uri: string) {
  return new File(uri).size;
}

export async function preparePhoto(asset: ImagePickerAsset, target: UploadTarget): Promise<ImageUploadInput> {
  const file = asset.file ?? (Platform.OS === 'web' ? await (await fetch(asset.uri)).blob() : undefined);
  const size = file?.size ?? asset.fileSize ?? await photoSize(asset.uri);
  if (!size) throw new PhotoValidationError('Foto Tidak Valid', 'Foto tidak dapat dibaca. Silakan pilih ulang foto.');
  if (size > MAX_PHOTO_MB * 1024 * 1024) {
    throw new PhotoValidationError('File Terlalu Besar', `Ukuran ${target === 'ktp' ? 'file KTP' : 'foto'} maksimal ${MAX_PHOTO_MB}MB`);
  }

  const ext = (asset.fileName || asset.uri).split(/[?#]/)[0].split('.').pop()?.toLowerCase();
  const type = (file?.type || asset.mimeType || (ext ? 'image/' + ext : '')).toLowerCase();
  const mimeType = type === 'image/jpg' ? 'image/jpeg' : type;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    throw new PhotoValidationError('Format Foto Tidak Didukung', `File${target === 'ktp' ? ' KTP' : ''} harus berupa gambar (JPG, PNG, atau WEBP)`);
  }
  const name = target + '-' + Date.now();
  const original = {uri: asset.uri, file, mimeType, name: name + '.' + (mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice(6))};
  const limit = limits[target];
  if (size <= limit.bytes) return original;

  // Keep the original if resizing increases the file size or the encoder is unavailable.
  let best: ImageUploadInput = original;
  let bestSize = size;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Older native builds may lack the encoder.
    const {manipulateAsync, SaveFormat} = require('expo-image-manipulator') as typeof import('expo-image-manipulator');
    const resize = asset.width >= asset.height ? {width: limit.edge} : {height: limit.edge};
    const actions = Math.max(asset.width, asset.height) > limit.edge ? [{resize}] : [];
    for (const compress of limit.qualities) {
      const {uri} = await manipulateAsync(asset.uri, actions, {compress, format: SaveFormat.JPEG});
      const encoded = Platform.OS === 'web' ? await (await fetch(uri)).blob() : undefined;
      const bytes = encoded?.size ?? await photoSize(uri);
      if (bytes > 0 && bytes < bestSize) {
        best = {uri, file: encoded, name: name + '.jpg', mimeType: 'image/jpeg'};
        bestSize = bytes;
      }
      if (bestSize <= limit.bytes) break;
    }
  } catch {
    // Compression is optional for files that already satisfy the server limit.
  }
  return best;
}
