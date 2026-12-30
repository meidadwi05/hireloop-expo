import {normalizePhone} from './phone';
import type {
  AddressDetail,
  AvailabilityStatus,
  ExperienceOption,
  OnboardingDraft,
  OnboardingPayload,
  SkillOption,
} from './onboarding.types';
import {createEmptyOnboardingDraft, emptyAddress} from './onboarding.types';
import {normalizeAvailability, normalizeEmploymentStatus, normalizeWorkSystem, supportsEducationMajor} from './onboarding.options';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function asText(...values: unknown[]): string {
  const value = values.find(item => typeof item === 'string' || typeof item === 'number');
  return value == null ? '' : String(value);
}

function asBoolean(value: unknown): boolean {
  return value === true || value === 1 || value === '1';
}

function mapAddress(value: unknown, fallback = ''): AddressDetail {
  const address = asRecord(value);
  return {
    ...emptyAddress(),
    addressLine: asText(address.address_line, fallback),
    provinceCode: asText(address.province_code),
    provinceName: asText(address.province_name),
    regencyCode: asText(address.regency_code),
    regencyName: asText(address.regency_name),
    districtCode: asText(address.district_code),
    districtName: asText(address.district_name),
    villageCode: asText(address.village_code),
    villageName: asText(address.village_name),
    postalCode: asText(address.postal_code),
  };
}

function addressPayload(address: AddressDetail): Record<string, string> {
  return {
    address_line: address.addressLine.trim(),
    province_code: address.provinceCode,
    province_name: address.provinceName,
    regency_code: address.regencyCode,
    regency_name: address.regencyName,
    district_code: address.districtCode,
    district_name: address.districtName,
    village_code: address.villageCode,
    village_name: address.villageName,
    postal_code: address.postalCode,
  };
}

function availabilityToWorkPeriod(value: AvailabilityStatus): string {
  if (value === 'actively_looking') return 'actively_looking';
  if (value === 'not_available') return 'not_available';
  return 'available';
}

export function normalizeSkillOptions(input: unknown): SkillOption[] {
  const source = Array.isArray(input) ? input : Array.isArray(asRecord(input).data) ? asRecord(input).data as unknown[] : [];
  return source.map(item => {
    const record = asRecord(item);
    return {id: Number(record.id), name: asText(record.name, record.label), type: asText(record.type) || null};
  }).filter(item => Number.isFinite(item.id) && item.name);
}

export function normalizeExperienceOptions(input: unknown): ExperienceOption[] {
  const root = asRecord(input);
  const nested = asRecord(root.data);
  const source = Array.isArray(input)
    ? input
    : Array.isArray(root.data)
      ? root.data as unknown[]
      : Array.isArray(nested.data)
        ? nested.data as unknown[]
        : [];
  return source.map(item => {
    const record = asRecord(item);
    const category = asRecord(record.category);
    const similar = Array.isArray(record.similar)
      ? record.similar.map(value => String(value)).filter(Boolean)
      : typeof record.similar === 'string'
        ? record.similar.split(',').map(value => value.trim()).filter(Boolean)
        : [];
    return {
      id: Number(record.id),
      name: asText(record.name, record.label, record.position),
      categoryId: Number.isFinite(Number(record.job_category_id ?? category.id)) ? Number(record.job_category_id ?? category.id) : null,
      categoryName: asText(category.name) || null,
      similar,
    };
  }).filter(item => Number.isFinite(item.id) && item.name);
}

export function mapCurrentOnboarding(input: unknown, fallbackName = ''): OnboardingDraft {
  const root = asRecord(input);
  const data = asRecord(root.data ?? root);
  const user = asRecord(data.user ?? data);
  const seeker = asRecord(data.job_seeker ?? user.job_seeker);
  const draft = createEmptyOnboardingDraft(asText(user.full_name, fallbackName));
  const educations = Array.isArray(seeker.educations) ? seeker.educations : [];
  const experiences = Array.isArray(seeker.pengalaman_kerja)
    ? seeker.pengalaman_kerja
    : Array.isArray(seeker.work_experiences) ? seeker.work_experiences : [];
  const skills = Array.isArray(seeker.skills) ? seeker.skills : [];
  const certifications = Array.isArray(seeker.certifications) ? seeker.certifications : [];

  return {
    ...draft,
    email: asText(user.email),
    nik: asText(seeker.nik, seeker.nik_ktp, user.nik, data.nik),
    ktpPath: asText(seeker.ktp_path, user.ktp_path, data.ktp_path),
    ktpUrl: asText(seeker.ktp_url, user.ktp_url, data.ktp_url),
    avatarPath: asText(seeker.avatar_path, user.avatar_path, data.avatar_path),
    avatarUrl: asText(seeker.avatar_url, user.avatar_url, user.google_avatar),
    fullName: asText(user.full_name, seeker.full_name, fallbackName),
    gender: ['male', 'female'].includes(asText(seeker.gender)) ? asText(seeker.gender) as OnboardingDraft['gender'] : '',
    birthPlace: asText(seeker.birth_place),
    birthDate: asText(seeker.birth_date).split('T')[0],
    maritalStatus: ['single', 'married', 'other'].includes(asText(seeker.marital_status))
      ? asText(seeker.marital_status) as OnboardingDraft['maritalStatus'] : '',
    phone: asText(seeker.phone, user.phone, data.phone),
    identityAddress: mapAddress(seeker.ktp_address_detail, asText(seeker.ktp_address)),
    domicileAddress: mapAddress(seeker.domicile_address_detail, asText(seeker.address)),
    domicileSameAsIdentity: asBoolean(seeker.same_as_ktp),
    educations: educations.map((item, index) => {
      const record = asRecord(item);
      const major = asRecord(record.major);
      return {
        id: asText(record.id, `education-${index}`),
        educationLevel: asText(record.education_level),
        schoolName: asText(record.school_name),
        majorId: Number.isFinite(Number(record.major_id ?? major.id)) ? Number(record.major_id ?? major.id) : null,
        majorName: asText(major.name, record.major_name, record.major),
        startDate: asText(record.start_date).split('T')[0],
        endDate: asText(record.end_date).split('T')[0],
        ongoing: asBoolean(record.ongoing) || Boolean(record.start_date && !record.end_date),
      };
    }),
    experiences: experiences.map((item, index) => {
      const record = asRecord(item);
      const rawWorkSystem = asText(record.sistem_kerja, record.work_system);
      const rawEmploymentStatus = asText(record.status_pekerjaan, record.employment_status);
      const directWorkSystem = normalizeWorkSystem(rawWorkSystem);
      const directEmploymentStatus = normalizeEmploymentStatus(rawEmploymentStatus);
      return {
        id: asText(record.id, `experience-${index}`),
        experienceListId: Number.isFinite(Number(record.experience_list_id)) ? Number(record.experience_list_id) : null,
        position: asText(record.posisi, record.position),
        companyName: asText(record.nama_perusahaan, record.company_name),
        startDate: asText(record.tanggal_mulai, record.start_date).split('T')[0],
        endDate: asText(record.tanggal_berakhir, record.end_date).split('T')[0],
        current: asBoolean(record.masih_bekerja ?? record.current),
        workSystem: directWorkSystem || normalizeWorkSystem(rawEmploymentStatus),
        employmentStatus: directEmploymentStatus || normalizeEmploymentStatus(rawWorkSystem),
        location: asText(record.location, record.lokasi),
        description: asText(record.deskripsi, record.description),
      };
    }),
    hasNoExperience: asBoolean(seeker.no_pengalaman_kerja),
    skills: skills.map(item => {
      const record = asRecord(item);
      const skill = asRecord(record.skill);
      const customName = asText(record.custom_name);
      const skillId = Number(record.skill_id ?? skill.id ?? record.id);
      const name = asText(record.name, record.skill_name, skill.name, customName);
      return {skillId: Number.isFinite(skillId) && !customName ? skillId : null, customName: customName || null, name};
    }).filter(item => item.name),
    certifications: certifications.map((item, index) => {
      const record = asRecord(item);
      const media = Array.isArray(record.media) ? asRecord(record.media[0]) : {};
      return {
        id: asText(record.id, `certification-${index}`),
        type: 'certification' as const,
        name: asText(record.name),
        issuer: asText(record.issuer),
        issuedDate: asText(record.issued_date).split('T')[0],
        expiredDate: asText(record.expired_date).split('T')[0],
        noExpiry: asBoolean(record.no_expiry),
        credentialId: asText(record.credential_id),
        remotePath: asText(media.path, record.path),
        originalName: asText(media.original_name, record.original_name),
        mimeType: asText(media.mime_type, record.mime_type),
        fileSize: Number(media.size ?? record.file_size) || undefined,
      };
    }),
    availability: normalizeAvailability(seeker.availability ?? seeker.work_period_status),
  };
}

export function isProductionOnboarding(input: unknown): boolean {
  const root = asRecord(input);
  const data = asRecord(root.data ?? root);
  const user = asRecord(data.user);
  return asBoolean(user.prod_candidate ?? data.prod_candidate);
}

export function toRegularPersonalPayload(draft: OnboardingDraft): Record<string, unknown> {
  const domicile = draft.domicileSameAsIdentity ? draft.identityAddress : draft.domicileAddress;
  return {
    full_name: draft.fullName.trim().replace(/\s+/g, ' '),
    gender: draft.gender,
    birth_place: draft.birthPlace.trim(),
    birth_date: draft.birthDate,
    marital_status: draft.maritalStatus,
    phone: normalizePhone(draft.phone),
    same_as_ktp: draft.domicileSameAsIdentity,
    ktp_address: draft.identityAddress.addressLine.trim(),
    address: domicile.addressLine.trim(),
    ktp_address_detail: addressPayload(draft.identityAddress),
    domicile_address_detail: draft.domicileSameAsIdentity ? null : addressPayload(draft.domicileAddress),
  };
}

export function toRegularEducationPayload(draft: OnboardingDraft): Record<string, unknown> {
  const primary = draft.educations[0];
  const primarySupportsMajor = supportsEducationMajor(primary?.educationLevel ?? '');
  return {
    education_level: primary?.educationLevel ?? '',
    school_name: primary?.schoolName.trim() ?? '',
    major_id: primarySupportsMajor ? primary?.majorId ?? null : null,
    major_name: primarySupportsMajor ? primary?.majorName.trim() ?? '' : '',
    start_date: primary?.startDate || null,
    end_date: primary?.ongoing ? null : primary?.endDate || null,
    ongoing: primary?.ongoing ?? false,
    educations: draft.educations.map(item => ({
      education_level: item.educationLevel,
      school_name: item.schoolName.trim(),
      major_id: supportsEducationMajor(item.educationLevel) ? item.majorId : null,
      major_name: supportsEducationMajor(item.educationLevel) ? item.majorName.trim() : '',
      start_date: item.startDate || null,
      end_date: item.ongoing ? null : item.endDate || null,
      ongoing: item.ongoing,
    })),
    skills: draft.skills.map(item => ({skill_id: item.skillId, custom_name: item.customName, name: item.name})),
  };
}

export function toProductionPersonalPayload(draft: OnboardingDraft): Record<string, unknown> {
  const primary = draft.educations[0];
  const primarySupportsMajor = supportsEducationMajor(primary?.educationLevel ?? '');
  const domicile = draft.domicileSameAsIdentity ? draft.identityAddress : draft.domicileAddress;
  const productionGender = draft.gender === 'male' ? 'Laki-laki' : draft.gender === 'female' ? 'Perempuan' : '';
  const productionMaritalStatus = draft.maritalStatus === 'single'
    ? 'Belum Menikah'
    : draft.maritalStatus === 'married'
      ? 'Menikah'
      : draft.maritalStatus === 'other'
        ? 'Lainnya'
        : '';
  return {
    nama_lengkap: draft.fullName.trim().replace(/\s+/g, ' '),
    jenis_kelamin: productionGender,
    tempat_lahir: draft.birthPlace.trim(),
    tanggal_lahir: draft.birthDate,
    status_pernikahan: productionMaritalStatus,
    nomor_handphone: normalizePhone(draft.phone),
    alamat_ktp: draft.identityAddress.addressLine.trim(),
    alamat_domisili: domicile.addressLine.trim(),
    same_as_ktp: draft.domicileSameAsIdentity,
    ktp_address_detail: addressPayload(draft.identityAddress),
    domicile_address_detail: draft.domicileSameAsIdentity ? null : addressPayload(draft.domicileAddress),
    nik: draft.nik || null,
    ktp_path: draft.ktpPath || null,
    avatar_path: draft.avatarPath || null,
    pendidikan_terakhir: primary?.educationLevel ?? '',
    nama_sekolah: primary?.schoolName.trim() ?? '',
    jurusan: primarySupportsMajor ? primary?.majorName.trim() ?? '' : '',
    tanggal_mulai_pendidikan: primary?.startDate || null,
    tanggal_selesai_pendidikan: primary?.ongoing ? null : primary?.endDate || null,
    sedang_berlangsung: primary?.ongoing ?? false,
    educations: toRegularEducationPayload(draft).educations,
  };
}

export function toProductionWorkPayload(draft: OnboardingDraft): Record<string, unknown> {
  const payload = toOnboardingPayload(draft);
  return {
    pengalaman_kerja: payload.pengalaman_kerja,
    no_pengalaman_kerja: payload.no_pengalaman_kerja,
    skills: payload.skills,
    sertifikasi: payload.sertifikasi,
    profile_files: payload.profile_files,
    availability: payload.availability,
    work_period_status: payload.work_period_status,
    persetujuan: payload.persetujuan,
    bersedia_posisi_sesuai: payload.bersedia_posisi_sesuai,
  };
}

export function toOnboardingPayload(draft: OnboardingDraft): OnboardingPayload {
  const domicile = draft.domicileSameAsIdentity ? draft.identityAddress : draft.domicileAddress;
  const profileFiles = draft.certifications.filter(item => item.remotePath).map(item => ({
    type: item.type,
    name: item.name,
    issuer: item.issuer,
    issued_date: item.issuedDate,
    expired_date: item.noExpiry ? null : item.expiredDate || null,
    no_expiry: item.noExpiry,
    credential_id: item.credentialId || null,
    path: item.remotePath,
    original_name: item.originalName ?? item.name,
    mime_type: item.mimeType,
    file_size: item.fileSize,
  }));

  return {
    nik: draft.nik || null,
    ktp_path: draft.ktpPath || null,
    avatar_path: draft.avatarPath || null,
    full_name: draft.fullName.trim().replace(/\s+/g, ' '),
    gender: draft.gender as Exclude<typeof draft.gender, ''>,
    birth_place: draft.birthPlace.trim(),
    birth_date: draft.birthDate,
    marital_status: draft.maritalStatus as Exclude<typeof draft.maritalStatus, ''>,
    phone: normalizePhone(draft.phone),
    same_as_ktp: draft.domicileSameAsIdentity,
    ktp_address: draft.identityAddress.addressLine.trim(),
    address: domicile.addressLine.trim(),
    ktp_address_detail: addressPayload(draft.identityAddress),
    domicile_address_detail: draft.domicileSameAsIdentity ? null : addressPayload(draft.domicileAddress),
    work_period_status: availabilityToWorkPeriod(draft.availability),
    availability: draft.availability as Exclude<typeof draft.availability, ''>,
    educations: draft.educations.map(item => ({
      education_level: item.educationLevel,
      school_name: item.schoolName.trim(),
      major_id: supportsEducationMajor(item.educationLevel) ? item.majorId : null,
      major_name: supportsEducationMajor(item.educationLevel) ? item.majorName.trim() : '',
      start_date: item.startDate,
      end_date: item.ongoing ? null : item.endDate,
      ongoing: item.ongoing,
    })),
    skills: draft.skills.map(item => ({skill_id: item.skillId, custom_name: item.customName, name: item.name})),
    pengalaman_kerja: (draft.hasNoExperience ? [] : draft.experiences).map(item => ({
      experience_list_id: item.experienceListId,
      posisi: item.position.trim(),
      nama_perusahaan: item.companyName.trim(),
      tanggal_mulai: item.startDate,
      tanggal_berakhir: item.current ? null : item.endDate,
      masih_bekerja: item.current,
      sistem_kerja: item.workSystem,
      status_pekerjaan: item.employmentStatus,
      lokasi: item.location.trim(),
      deskripsi: item.description.trim(),
    })),
    no_pengalaman_kerja: draft.hasNoExperience,
    sertifikasi: [],
    profile_files: profileFiles,
    persetujuan: true,
    bersedia_posisi_sesuai: true,
  };
}
