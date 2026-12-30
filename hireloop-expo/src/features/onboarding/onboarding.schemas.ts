import {validPhone} from './phone';
import {z} from 'zod';

import type {OnboardingDraft} from './onboarding.types';
import {isNoFormalEducation} from './onboarding.options';

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!isoDatePattern.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const optionalIsoDate = z.string().refine(value => !value || isValidIsoDate(value), 'Tanggal tidak valid');

export function calculateAge(birthDate: string, today = new Date()): number | null {
  if (!isValidIsoDate(birthDate)) return null;
  const [year, month, day] = birthDate.split('-').map(Number);
  let age = today.getFullYear() - year;
  const monthDifference = today.getMonth() + 1 - month;
  if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < day)) age -= 1;
  return age >= 0 ? age : null;
}

const minAge = 14;
const maxAge = 100;
export const birthDateMessage = `Usia harus antara ${minAge} sampai ${maxAge} tahun`;

export function validBirthDate(value: string, today = new Date()) {
  const age = calculateAge(value, today);
  return age !== null && age >= minAge && age <= maxAge;
}

export function birthDateLimits(today = new Date()) {
  function cutoff(years: number) {
    const year = today.getFullYear() - years;
    const month = today.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(today.getDate(), lastDay), 12);
  }
  const minimumDate = cutoff(maxAge + 1);
  minimumDate.setDate(minimumDate.getDate() + 1);
  return {minimumDate, maximumDate: cutoff(minAge)};
}

const addressSchema = z.object({
  addressLine: z.string().trim().min(1, 'Detail alamat wajib diisi'),
  provinceCode: z.string().min(1, 'Provinsi wajib dipilih'),
  provinceName: z.string(),
  regencyCode: z.string().min(1, 'Kota/kabupaten wajib dipilih'),
  regencyName: z.string(),
  districtCode: z.string().min(1, 'Kecamatan wajib dipilih'),
  districtName: z.string(),
  villageCode: z.string().min(1, 'Kelurahan/desa wajib dipilih'),
  villageName: z.string(),
  postalCode: z.string(),
});

export const educationSchema = z.object({
  id: z.string(),
  educationLevel: z.string().trim().min(1, 'Tingkat pendidikan wajib dipilih'),
  schoolName: z.string().trim(),
  majorId: z.number().int().positive().nullable(),
  majorName: z.string().trim(),
  startDate: optionalIsoDate,
  endDate: optionalIsoDate,
  ongoing: z.boolean(),
}).superRefine((education, context) => {
  if (isNoFormalEducation(education.educationLevel)) return;
  if (!education.ongoing && education.startDate && education.endDate && education.endDate < education.startDate) {
    context.addIssue({code: 'custom', path: ['endDate'], message: 'Tanggal selesai harus setelah tanggal mulai'});
  }
});

export const experienceSchema = z.object({
  id: z.string(),
  experienceListId: z.number().nullable(),
  position: z.string().trim().min(1, 'Posisi wajib diisi'),
  companyName: z.string().trim().min(1, 'Nama perusahaan wajib diisi'),
  startDate: z.string().refine(isValidIsoDate, 'Tanggal mulai tidak valid'),
  endDate: z.string(),
  current: z.boolean(),
  workSystem: z.enum(['on_site', 'remote', 'hybrid'], {message: 'Sistem kerja wajib dipilih'}),
  employmentStatus: z.enum(['full_time', 'paruh_waktu', 'kontrak', 'freelance', 'internship', 'outsourcing', 'kasual'], {message: 'Status pekerjaan wajib dipilih'}),
  location: z.string(),
  description: z.string(),
}).superRefine((experience, context) => {
  if (!experience.current && !isValidIsoDate(experience.endDate)) {
    context.addIssue({code: 'custom', path: ['endDate'], message: 'Tanggal selesai wajib diisi'});
  }
  if (!experience.current && experience.endDate < experience.startDate) {
    context.addIssue({code: 'custom', path: ['endDate'], message: 'Tanggal selesai harus setelah tanggal mulai'});
  }
});

export const personalStepSchema = z.object({
  nik: z.string().regex(/^(?:\d{16})?$/, 'NIK harus terdiri dari tepat 16 digit angka'),
  ktpPath: z.string(),
  avatarPath: z.string().trim().min(1, 'Pas foto profil wajib diunggah'),
  fullName: z.string().trim().min(1, 'Nama lengkap wajib diisi').min(3, 'Nama lengkap minimal 3 karakter'),
  gender: z.enum(['male', 'female'], {message: 'Jenis kelamin wajib dipilih'}),
  birthPlace: z.string().trim().min(1, 'Tempat lahir wajib diisi'),
  birthDate: z.string().min(1, 'Tanggal lahir wajib diisi').refine(isValidIsoDate, 'Tanggal lahir tidak valid').refine(value => validBirthDate(value), birthDateMessage),
  maritalStatus: z.enum(['single', 'married', 'other'], {message: 'Status pernikahan wajib dipilih'}),
  phone: z.string().refine(validPhone, 'Tolong masukkan nomor HP yang valid'),
  identityAddress: addressSchema,
  domicileAddress: addressSchema,
  domicileSameAsIdentity: z.boolean(),
  educations: z.array(educationSchema).min(1, 'Tambahkan minimal satu pendidikan'),
});

export const workStepSchema = z.object({
  experiences: z.array(experienceSchema),
  hasNoExperience: z.boolean(),
  skills: z.array(z.object({
    skillId: z.number().nullable(),
    customName: z.string().trim().min(2, 'Keahlian minimal 2 karakter').max(100, 'Keahlian maksimal 100 karakter').nullable(),
    name: z.string().min(1),
  }).refine(skill => Boolean(skill.skillId) !== Boolean(skill.customName), 'Pilih satu keahlian atau masukkan sendiri')).min(1, 'Pilih minimal satu keahlian'),
  certifications: z.array(z.object({
    id: z.string(),
    type: z.enum(['document', 'certification']),
    name: z.string().trim().min(1, 'Nama dokumen wajib diisi'),
    issuer: z.string().trim(),
    issuedDate: optionalIsoDate,
    expiredDate: optionalIsoDate,
    noExpiry: z.boolean(),
    credentialId: z.string().max(255, 'ID kredensial maksimal 255 karakter'),
    remotePath: z.string().min(1, 'Dokumen wajib diunggah'),
    originalName: z.string().optional(),
    mimeType: z.string().optional(),
    fileSize: z.number().optional(),
  }).superRefine((certification, context) => {
    if (certification.type === 'certification' && !certification.issuer) context.addIssue({code: 'custom', path: ['issuer'], message: 'Penerbit wajib diisi'});
    if (certification.type === 'certification' && !isValidIsoDate(certification.issuedDate)) context.addIssue({code: 'custom', path: ['issuedDate'], message: 'Tanggal terbit wajib diisi'});
    if (!certification.noExpiry && certification.expiredDate && certification.expiredDate < certification.issuedDate) {
      context.addIssue({code: 'custom', path: ['expiredDate'], message: 'Tanggal kedaluwarsa harus setelah tanggal terbit'});
    }
  })),
  availability: z.enum(['available', 'actively_looking'], {message: 'Status ketersediaan kerja wajib dipilih'}),
  acceptedTerms: z.literal(true, {message: 'Persetujuan wajib dicentang'}),
  acceptedMatching: z.literal(true, {message: 'Persetujuan wajib dicentang'}),
}).superRefine((data, context) => {
  if (!data.hasNoExperience && data.experiences.length === 0) {
    context.addIssue({code: 'custom', path: ['experiences'], message: 'Tambahkan pengalaman atau pilih belum memiliki pengalaman'});
  }
});

export function validatePersonalStep(draft: OnboardingDraft, production = false) {
  const result = personalStepSchema.safeParse(draft.domicileSameAsIdentity
    ? {...draft, domicileAddress: draft.identityAddress}
    : draft);
  const issues = (result.error?.issues ?? []).filter(issue =>
    !draft.domicileSameAsIdentity || issue.path[0] !== 'domicileAddress');
  if (draft.previewKtp && draft.previewKtp.nik !== draft.nik) {
    issues.unshift({code: 'custom', path: ['nik'], message: 'NIK harus sesuai dengan foto KTP yang dipilih.'});
  }
  if (production && !draft.nik) {
    issues.unshift({code: 'custom', path: ['nik'], message: 'Masukkan 16 digit NIK untuk pendaftaran kandidat produksi.'});
  }
  return issues.length ? {success: false as const, error: new z.ZodError(issues)} : result;
}

export function validateWorkStep(draft: OnboardingDraft) {
  return workStepSchema.safeParse(draft);
}

export function firstValidationMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Periksa kembali data yang diisi.';
}
