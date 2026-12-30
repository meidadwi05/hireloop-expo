import {normalizePhone} from '../phone';
import {Platform} from 'react-native';

import {httpClient} from '../../../core/api/http-client';
import type {OnboardingPayload} from '../onboarding.types';

export type CertificationUploadInput = {
  uri: string;
  name: string;
  mimeType: string;
  file?: Blob;
};

export type CertificationUploadResult = {
  path: string;
  originalName: string;
  mimeType: string;
  fileSize?: number;
};

export type ImageUploadInput = {uri: string; name: string; mimeType: string; file?: Blob};
export type KtpExtractedData = {
  nik?: string | null;
  full_name?: string | null;
  birth_place?: string | null;
  birth_date?: string | null;
  gender?: 'male' | 'female' | null;
  marital_status?: 'single' | 'married' | 'other' | null;
  full_address?: string | null;
  address?: string | null;
  rt_rw?: string | null;
  provinsi?: string | null;
  kota_kab?: string | null;
  kecamatan?: string | null;
  kel_desa?: string | null;
};
export type KtpUploadResult = {path: string; url: string; extracted: KtpExtractedData};
export type AvatarUploadResult = {path: string; url: string};
export type NikAvailabilityResult = {
  available: boolean;
  status?: 'active_user' | 'reused_deleted' | 'fresh' | null;
  hasBlacklist?: boolean;
  isBanned?: boolean;
  message: string;
};

export const KTP_OCR_REQUEST_TIMEOUT_MS = 130_000;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function assertUploadInput(input: ImageUploadInput) {
  if (!input.uri && !input.file) {
    throw new Error('Foto tidak ditemukan. Silakan pilih ulang foto yang akan diunggah.');
  }
  if (!input.name.trim()) {
    throw new Error('Nama file foto tidak tersedia. Silakan pilih ulang foto.');
  }
}

async function webBlobFromUri(input: ImageUploadInput): Promise<Blob> {
  try {
    const response = await fetch(input.uri);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    if (blob.size === 0) throw new Error('Blob foto kosong');
    return blob.type || !input.mimeType ? blob : blob.slice(0, blob.size, input.mimeType);
  } catch {
    throw new Error('Foto KTP gagal diproses oleh browser. Silakan pilih ulang foto.');
  }
}

async function appendUpload(body: FormData, field: string, input: ImageUploadInput) {
  assertUploadInput(input);

  if (input.file) {
    if (input.file.size === 0) throw new Error('File foto kosong. Silakan pilih ulang foto.');
    body.append(field, input.file, input.name);
    return;
  }

  if (Platform.OS === 'web') {
    body.append(field, await webBlobFromUri(input), input.name);
    return;
  }

  body.append(field, {uri: input.uri, name: input.name, type: input.mimeType} as unknown as Blob);
}

export const onboardingApi = {
  async getCurrent(): Promise<unknown> {
    const response = await httpClient.get('/onboarding/me');
    return response.data;
  },

  async submitStep(step: 1 | 2 | 3, payload: Record<string, unknown>): Promise<unknown> {
    const response = await httpClient.post(`/onboarding/step-${step}`, payload);
    return response.data;
  },

  async chooseCategory(payload: Record<string, unknown>): Promise<unknown> {
    const response = await httpClient.post('/onboarding/choose-category', payload);
    return response.data;
  },

  async submitProductionStep(step: 1 | 2 | 3 | 4, payload: Record<string, unknown>): Promise<unknown> {
    const response = await httpClient.post(`/prod-candidate/onboarding/step-${step}`, payload);
    return response.data;
  },

  async complete(payload: OnboardingPayload): Promise<unknown> {
    const response = await httpClient.post('/onboarding/step-3', payload);
    return response.data;
  },

  async uploadCertification(input: CertificationUploadInput): Promise<CertificationUploadResult> {
    const body = new FormData();
    await appendUpload(body, 'file', input);
    const response = await httpClient.post('/prod-candidate/onboarding/certification-media', body);
    const root = record(response.data);
    const data = record(root.data ?? root);
    const path = String(data.path ?? data.file_path ?? data.url ?? '');
    if (!path) throw new Error('Server tidak mengembalikan lokasi file sertifikat.');
    return {
      path,
      originalName: String(data.original_name ?? data.name ?? input.name),
      mimeType: String(data.mime_type ?? input.mimeType),
      fileSize: Number(data.file_size ?? 0) || undefined,
    };
  },

  async uploadKtp(input: ImageUploadInput, mode: 'submit' | 'preview' = 'preview'): Promise<KtpUploadResult> {
    const body = new FormData();
    await appendUpload(body, 'image', input);
    // Never send a previous path: the OCR endpoint deletes that file.
    body.append(mode === 'preview' ? 'preview_only' : 'defer_nik_save', '1');
    const response = await httpClient.post('/ocr/ktp', body, {
      // OCR can legitimately take longer than the shared 15-second API timeout.
      // Do not set Content-Type manually: Axios must add the multipart boundary.
      timeout: KTP_OCR_REQUEST_TIMEOUT_MS,
    });
    const root = record(response.data);
    const data = record(root.data ?? root);
    const raw = record(data.extracted) as KtpExtractedData;
    const extracted = {...raw, nik: String(raw.nik ?? '').replace(/\D/g, '')};
    if (root.success === false || extracted.nik.length !== 16) {
      throw new Error(String(root.message && root.success === false ? root.message : 'Foto KTP tidak valid. NIK tidak terbaca. Pilih foto KTP yang lebih jelas.'));
    }
    if (mode === 'preview') return {path: '', url: '', extracted};
    if (!data.ktp_path) throw new Error('Foto KTP belum tersimpan. Silakan coba lagi.');
    return {path: String(data.ktp_path), url: String(data.ktp_url ?? ''), extracted};
  },

  async uploadAvatar(input: ImageUploadInput): Promise<AvatarUploadResult> {
    const body = new FormData();
    await appendUpload(body, 'avatar', input);
    const response = await httpClient.post('/job-seeker/avatar', body);
    const root = record(response.data);
    const data = record(root.data ?? root);
    return {path: String(data.avatar_path ?? ''), url: String(data.avatar_url ?? '')};
  },

  async checkEmail(email: string): Promise<NikAvailabilityResult> {
    const response = await httpClient.get('/prod-candidate/onboarding/check-email', {params: {email}});
    const root = record(response.data);
    const data = record(root.data ?? root);
    return availabilityResult(data, data.available ? 'Email valid.' : 'Email tidak valid.');
  },

  async checkPhone(raw: string): Promise<NikAvailabilityResult & {phone: string}> {
    const phone = normalizePhone(raw);
    const response = await httpClient.get('/prod-candidate/onboarding/check-phone', {params: {phone}});
    const root = record(response.data);
    const data = record(root.data ?? root);
    return {phone, ...availabilityResult(data, data.available ? 'Nomor HP valid.' : 'Nomor HP tidak tersedia.')};
  },

  async checkNik(nik: string): Promise<NikAvailabilityResult> {
    const response = await httpClient.get('/prod-candidate/onboarding/check-nik', {params: {nik}});
    const root = record(response.data);
    const data = record(root.data ?? root);
    return availabilityResult(data, data.available ? 'NIK tersedia.' : 'NIK tidak dapat digunakan.');
  },
};

function availabilityResult(data: Record<string, unknown>, fallback: string): NikAvailabilityResult {
  const status = data.status;
  return {
    available: data.available === true && status !== 'active_user',
    status: status === 'fresh' || status === 'reused_deleted' || status === 'active_user' ? status : null,
    hasBlacklist: Boolean(data.has_blacklist),
    isBanned: Boolean(data.is_banned),
    message: String(data.message || fallback),
  };
}
