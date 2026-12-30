import type {
  CandidateJobCard,
  CandidateJobDetail,
  CandidateJobSource,
  CandidateJobsPage,
} from './jobs.types';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function asText(...values: unknown[]): string {
  const value = values.find(item => typeof item === 'string' && item.trim());
  return typeof value === 'string' ? value.trim() : '';
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function asBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  return ['1', 'true', 'yes', 'ya'].includes(String(value ?? '').trim().toLowerCase());
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map(item => typeof item === 'string'
        ? item.trim()
        : asText(
          asRecord(item).name,
          asRecord(item).nama,
          asRecord(item).skill_name,
          asRecord(item).nama_skill,
        ))
      .filter(Boolean);
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];

    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return asStringArray(parsed);
    } catch {
      // Some existing records store a comma-separated skill list.
    }

    return trimmed.split(',').map(item => item.trim()).filter(Boolean);
  }

  return [];
}

function requirementItems(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isRequired(item: Record<string, unknown>): boolean {
  return !['opsional', 'optional'].includes(asText(item.status).toLowerCase()) && item.required !== false;
}

function humanize(value: unknown, fallback: string): string {
  const text = asText(value);
  if (!text) return fallback;

  return text
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function formatCurrency(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  const amount = asNumber(value, -1);
  if (amount < 0) return '';
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

function formatSalary(job: Record<string, unknown>, source: CandidateJobSource): string {
  if (source === 'project-lowongan' && Boolean(job.gaji_tidak_disebutkan)) {
    return 'Gaji tidak disebutkan';
  }

  const direct = asText(job.salary, job.salary_range, job.rentang_gaji);
  if (direct) return direct;

  const min = source === 'project-lowongan'
    ? formatCurrency(job.gaji_minimal)
    : formatCurrency(job.min_salary ?? job.salary_min);
  const max = source === 'project-lowongan'
    ? formatCurrency(job.gaji_maksimal)
    : formatCurrency(job.max_salary ?? job.salary_max);

  if (min && max) return `${min} - ${max} / bulan`;
  if (min) return `Mulai ${min} / bulan`;
  if (max) return `Hingga ${max} / bulan`;
  return 'Gaji tidak disebutkan';
}

function validDate(value: unknown): string | null {
  const text = asText(value);
  return text && !Number.isNaN(Date.parse(text)) ? text : null;
}

function relativeDateLabel(prefix: string, value: string | null): string {
  if (!value) return `${prefix} baru-baru ini`;
  const difference = Math.max(0, Date.now() - Date.parse(value));
  const days = Math.floor(difference / 86_400_000);
  if (days === 0) return `${prefix} hari ini`;
  if (days < 30) return `${prefix} ${days} hari yang lalu`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${prefix} ${months} bulan yang lalu`;
  return `${prefix} ${Math.floor(months / 12)} tahun yang lalu`;
}

function closingDateLabel(value: string | null): string {
  if (!value) return 'Batas akhir tidak ditentukan';
  return `Berakhir ${new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value))}`;
}

function normalizeSource(value: unknown): CandidateJobSource {
  return value === 'project-lowongan' ? 'project-lowongan' : 'job-posting';
}

export function mapJobCard(entry: unknown, index = 0): CandidateJobCard {
  const wrapper = asRecord(entry);
  const job = asRecord(wrapper.job ?? wrapper);
  const project = asRecord(job.project);
  const companyUser = asRecord(job.user);
  const source = normalizeSource(wrapper.source ?? job.source);
  const id = asNumber(job.id, index + 1);
  const skills = uniqueItems(asStringArray(job.skills ?? job.keahlian));
  const location = asText(job.location, job.lokasi_kerja, job.city) || 'Lokasi tidak ditentukan';
  const contractType = source === 'project-lowongan'
    ? humanize(job.jenis_kontrak, 'Kontrak tidak ditentukan')
    : humanize(job.work_type, 'Kontrak tidak ditentukan');
  const workMode = source === 'project-lowongan'
    ? humanize(job.pengaturan_tempat_kerja, 'Sistem kerja tidak ditentukan')
    : humanize(job.job_type_expected, 'Sistem kerja tidak ditentukan');
  const salaryLabel = formatSalary(job, source);
  const closingDate = validDate(
    source === 'project-lowongan'
      ? job.tanggal_tutup_lamaran ?? job.deadline_pemenuhan
      : job.closing_date,
  );
  const publishedAt = validDate(
    source === 'project-lowongan'
      ? job.tanggal_publish ?? job.created_at
      : job.published_at ?? job.created_at,
  );
  const updatedAt = validDate(job.updated_at);
  const status = asText(job.status_lowongan, job.status).trim().toLowerCase();
  const selectionOnly = status === 'selection_only' ||
    (source === 'project-lowongan' && status !== 'closed' && job.can_public_apply === false);
  const active = !selectionOnly && (source === 'project-lowongan'
    ? (status === '' || ['published', 'scheduled'].includes(status)) && asText(project.status_project).toLowerCase() !== 'tidak aktif'
    : status === '' || (status === 'published' && job.is_active_hiring !== false));

  return {
    id,
    requireNik: source === 'project-lowongan' && asBoolean(job.wajib_nik),
    requireKtp: source === 'project-lowongan' && asBoolean(job.wajib_ktp),
    minAge: asOptionalNumber(job.usia_minimal),
    minAgeMonths: asOptionalNumber(job.usia_minimal_bulan),
    maxAge: asOptionalNumber(job.usia_maximal ?? job.usia_maksimal),
    ageLabel: formatAgeRequirement(job.usia_minimal, job.usia_maximal ?? job.usia_maksimal, job.usia_minimal_bulan),
    key: `${source}:${id}`,
    source,
    shareCode: asText(job.share_code) || undefined,
    title: asText(job.title, job.nama_lowongan, job.posisi, job.jabatan) || 'Posisi Pekerjaan',
    company: asText(job.company_name, project.client, project.nama_project, companyUser.company_name) || 'Perusahaan HireLoop',
    location,
    contractType,
    workMode,
    salaryLabel,
    urgent: Boolean(job.is_urgent) || ['high', 'urgent'].includes(asText(job.prioritas_hiring).toLowerCase()),
    active,
    selectionOnly,
    skills,
    applicantsCount: Math.max(0, asNumber(job.applicants_count)),
    closingDate,
    publishedAt,
    updatedAt,
    closingLabel: closingDateLabel(closingDate),
    publishedLabel: relativeDateLabel('Tayang', publishedAt),
    updatedLabel: relativeDateLabel('Diperbarui', updatedAt),
    workType: workMode,
    salary: salaryLabel,
  };
}

export function mapCandidateJobsPage(payload: {
  data: unknown[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}): CandidateJobsPage {
  const items = payload.data.map(mapJobCard).filter(job => !job.selectionOnly);
  const hiddenCount = payload.data.length - items.length;
  return {
    items,
    hiddenCount,
    currentPage: payload.current_page,
    lastPage: payload.last_page,
    perPage: payload.per_page,
    total: Math.max(0, payload.total - hiddenCount),
    from: payload.from,
    to: payload.to,
  };
}

function splitTextList(value: unknown): string[] {
  if (Array.isArray(value)) return asStringArray(value);
  const text = asText(value);
  if (!text) return [];

  try {
    const parsed: unknown = JSON.parse(text);
    if (Array.isArray(parsed)) return asStringArray(parsed);
  } catch {
    // Legacy records can still contain newline, semicolon, or bullet-delimited text.
  }

  return text
    .split(/\r?\n|;|\u2022/)
    .map(item => item.replace(/^[-*]\s*/, '').trim())
    .filter(Boolean);
}

function uniqueItems(items: string[]): string[] {
  const seen = new Set<string>();
  return items.filter(item => {
    const key = item.trim().toLocaleLowerCase('id-ID');
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function splitBenefitList(value: unknown): string[] {
  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return [];
    try {
      return splitBenefitList(JSON.parse(text) as unknown);
    } catch {
      return uniqueItems(splitTextList(text));
    }
  }

  if (!Array.isArray(value)) return [];

  return uniqueItems(value.map(item => {
    if (typeof item === 'string') return item.trim();
    const record = asRecord(item);
    const name = asText(record.nama, record.name, record.label);
    const note = asText(record.keterangan, record.description, record.note);
    return name && note ? `${name} - ${note}` : name;
  }).filter(Boolean));
}

function formatGenderRequirement(value: unknown): string {
  const gender = asText(value).toLowerCase();
  if (!gender) return '';
  if (['semua', 'all', 'laki-laki / perempuan', 'laki-laki/perempuan'].includes(gender)) return 'Laki-laki / Perempuan';
  if (['laki-laki', 'laki laki', 'pria', 'male'].includes(gender)) return 'Diutamakan Laki-laki';
  if (['perempuan', 'wanita', 'female'].includes(gender)) return 'Diutamakan Perempuan';
  return asText(value);
}

function formatAgeRequirement(minValue: unknown, maxValue: unknown, monthValue: unknown): string {
  const min = asOptionalNumber(minValue);
  const max = asOptionalNumber(maxValue);
  const months = Math.max(min === 18 ? 1 : 0, Math.min(11, asOptionalNumber(monthValue) ?? 0));
  if (min !== null && months) {
    const label = `${min} tahun ${months} bulan`;
    return max ? `Usia ${label} - ${max} tahun` : `Usia minimal ${label}`;
  }
  if (min !== null && max !== null) return `Usia ${min} - ${max} tahun`;
  if (min !== null) return `Usia minimal ${min} tahun`;
  if (max !== null) return `Usia maksimal ${max} tahun`;
  return '';
}

function formatEducationRequirement(value: unknown): string {
  const education = asText(value);
  if (!education) return '';
  const labels: Record<string, string> = {
    Tidak_Sekolah: 'Tidak Bersekolah',
    PaketA: 'Paket A',
    PaketB: 'Paket B',
    PaketC: 'Paket C',
  };
  return `Pendidikan minimal ${labels[education] ?? humanize(education, education)}`;
}

function formatExperienceRequirement(value: unknown, noExperience: unknown): string {
  if (asBoolean(noExperience)) return 'Tanpa pengalaman';
  const experience = asOptionalNumber(value);
  return experience === null ? '' : `Pengalaman minimal ${experience} tahun`;
}

function productionQualifications(job: Record<string, unknown>): string[] {
  return uniqueItems([
    formatGenderRequirement(job.gender),
    formatAgeRequirement(job.usia_minimal, job.usia_maximal ?? job.usia_maksimal, job.usia_minimal_bulan),
    formatEducationRequirement(job.pendidikan_minimal),
    formatExperienceRequirement(job.pengalaman, job.tanpa_pengalaman),
  ].filter(Boolean));
}

export function mapJobDetail(payload: unknown, source: CandidateJobSource): CandidateJobDetail {
  const envelope = asRecord(payload);
  const rawJob = asRecord(envelope.data ?? payload);
  const card = mapJobCard({source, job: rawJob});
  const descriptionItems = uniqueItems(splitTextList(rawJob.description ?? rawJob.deskripsi_pekerjaan));
  const requirements = uniqueItems(splitTextList(rawJob.requirements ?? rawJob.kualifikasi));
  const additionalQualifications = source === 'project-lowongan' ? productionQualifications(rawJob) : [];
  const benefits = splitBenefitList(rawJob.benefits ?? rawJob.benefit);
  const documentRequirements = [
    ...requirementItems(rawJob.persyaratan_dokumen).flatMap(value => {
      const item = asRecord(value);
      const label = asText(value, item.dokumen, item.nama, item.label);
      return label ? [{label, group: 'dokumen' as const, required: isRequired(item)}] : [];
    }),
    ...requirementItems(rawJob.sertifikasi_list).flatMap(value => {
      const item = asRecord(value);
      const label = asText(value, item.sertifikasi, item.nama, item.label, item.dokumen);
      return label ? [{label, group: 'sertifikasi' as const, required: isRequired(item)}] : [];
    }),
  ];
  const policies = requirementItems(rawJob.kebijakan_lainnya).flatMap((value, index) => {
    const item = asRecord(value);
    const name = asText(value, item.pertanyaan, item.nama, item.label, item.question, item.isi_pernyataan, item.name);
    return name ? [{key: `policy-${index}`, name, required: isRequired(item)}] : [];
  });
  const familyDeclarationRequired = asText(rawJob.cek_hubungan_keluarga).toLowerCase() !== 'tidak' && [
    rawJob.deteksi_hubungan_ayah_ibu,
    rawJob.deteksi_hubungan_saudara,
    rawJob.deteksi_hubungan_suami_istri,
  ].some(asBoolean);
  const needsParentNames = asBoolean(rawJob.deteksi_hubungan_ayah_ibu) || asBoolean(rawJob.deteksi_hubungan_saudara);
  const familyRequirements = familyDeclarationRequired ? [
    ...(needsParentNames ? [
      {key: 'nama_ayah', label: 'Nama Lengkap Bapak', required: true},
      {key: 'nama_ibu', label: 'Nama Lengkap Ibu', required: true},
    ] : []),
    ...(asBoolean(rawJob.deteksi_hubungan_suami_istri)
      ? [{key: 'nama_pasangan', label: 'Nama Lengkap Suami/Istri', required: false}]
      : []),
  ] : [];

  return {
    ...card,
    description: descriptionItems.join('\n') || asText(rawJob.description, rawJob.deskripsi_pekerjaan) || 'Deskripsi pekerjaan belum tersedia.',
    descriptionItems,
    requirements,
    additionalQualifications,
    benefits,
    education: humanize(rawJob.education_level ?? rawJob.pendidikan_minimal, 'Tidak ditentukan'),
    experience: typeof (rawJob.min_experience ?? rawJob.pengalaman) === 'number'
      ? `${String(rawJob.min_experience ?? rawJob.pengalaman)} tahun`
      : humanize(rawJob.min_experience ?? rawJob.pengalaman, 'Tidak ditentukan'),
    documentRequirements,
    familyDeclarationRequired,
    familyRequirements,
    policies,
  };
}
