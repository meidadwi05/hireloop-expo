export const identityNotice = 'Silakan lengkapi NIK dan unggah KTP apabila sudah tersedia.';

export type VacancyRules = {
  requireNik?: boolean;
  requireKtp?: boolean;
  minAge?: number | null;
  minAgeMonths?: number | null;
  maxAge?: number | null;
  ageLabel?: string;
};

export function minimumAge(job: VacancyRules) {
  const years = job.minAge ?? 0;
  const months = Math.max(0, Math.min(11, job.minAgeMonths ?? 0));
  return years * 12 + months >= 217 ? {min: years, months} : {min: 18, months: 1};
}

export function ageError(birth: string | null | undefined, job: VacancyRules, today = new Date()) {
  const [year, month, day] = (birth ?? '').trim().slice(0, 10).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (!year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return 'Tanggal lahir belum tersedia di profil Anda sehingga usia tidak dapat diverifikasi.';
  }
  const {min, months} = minimumAge(job);
  if (today < new Date(year + min, month - 1 + months, day)) {
    return 'Usia minimal untuk lowongan ini adalah ' + min + ' tahun' + (months ? ' ' + months + ' bulan.' : '.');
  }
  if (job.maxAge && job.maxAge > 0 && today >= new Date(year + job.maxAge + 1, month - 1, day)) {
    return 'Usia maksimal untuk lowongan ini adalah ' + job.maxAge + ' tahun.';
  }
  return '';
}

export function missingIdentity(identity: {nik: boolean; ktp: boolean; avatar: boolean}, job: VacancyRules) {
  const nik = !!job.requireNik && !identity.nik;
  const ktp = !!job.requireKtp && !identity.ktp;
  return nik || ktp || !identity.avatar
    ? {nik, ktp, avatar: !identity.avatar, requireNik: !!job.requireNik, requireKtp: !!job.requireKtp}
    : null;
}

export type MissingIdentity = NonNullable<ReturnType<typeof missingIdentity>>;

export function identityFromError(data: Record<string, unknown> | undefined, job: VacancyRules): MissingIdentity | null {
  if (!data || !(data.requires_nik || data.requires_ktp || data.requires_avatar)) return null;
  return {
    nik: !!data.requires_nik, ktp: !!data.requires_ktp, avatar: !!data.requires_avatar,
    requireNik: !!(job.requireNik || data.requires_nik),
    requireKtp: !!(job.requireKtp || data.requires_ktp),
  };
}
