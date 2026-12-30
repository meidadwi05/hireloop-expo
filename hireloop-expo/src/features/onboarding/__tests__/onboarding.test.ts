import {mapCurrentOnboarding, normalizeExperienceOptions, toOnboardingPayload, toProductionPersonalPayload} from '../onboarding.mapper';
import {onboardingReducer} from '../onboarding.reducer';
import {birthDateLimits, validBirthDate, calculateAge, validatePersonalStep, validateWorkStep} from '../onboarding.schemas';
import {createEmptyOnboardingDraft, emptyAddress, type OnboardingDraft, type OnboardingState} from '../onboarding.types';

function completeDraft(): OnboardingDraft {
  const address = {
    ...emptyAddress(),
    addressLine: 'Jl. Contoh No. 1',
    provinceCode: '31',
    provinceName: 'DKI Jakarta',
    regencyCode: '3171',
    regencyName: 'Jakarta Selatan',
    districtCode: '3171010',
    districtName: 'Tebet',
    villageCode: '3171010001',
    villageName: 'Tebet Barat',
    postalCode: '12810',
  };
  return {
    ...createEmptyOnboardingDraft('Azka Pratama'),
    nik: '3275010101900001',
    ktpPath: 'ktp/example.jpg',
    avatarPath: 'avatars/example.jpg',
    gender: 'male',
    birthPlace: 'Jakarta',
    birthDate: '1993-05-10',
    maritalStatus: 'single',
    phone: '+62 812-3456-7890',
    identityAddress: address,
    domicileAddress: address,
    domicileSameAsIdentity: true,
    educations: [{id: 'education-1', educationLevel: 'S1', schoolName: 'Universitas Indonesia', majorId: 17, majorName: 'Manajemen', startDate: '2012-08-01', endDate: '2016-07-01', ongoing: false}],
    hasNoExperience: true,
    skills: [{skillId: 12, customName: null, name: 'Kanban'}],
    certifications: [{id: 'certification-1', type: 'certification', name: 'Data Analytics', issuer: 'Google', issuedDate: '2025-01-01', expiredDate: '', noExpiry: true, credentialId: 'CERT-1', remotePath: '/uploads/cert-1.pdf'}],
    availability: 'available',
    acceptedTerms: true,
    acceptedMatching: true,
  };
}

describe('onboarding domain', () => {
  test.each([
    ['2012-12-31', false], ['2012-12-30', true],
    ['1926-12-30', true], ['1925-12-31', true], ['1925-12-30', false],
  ] as const)('checks calendar boundaries for %s', (value, expected) => {
    const today = new Date(2026, 11, 30);
    const {minimumDate, maximumDate} = birthDateLimits(today);
    const selected = new Date(value + 'T12:00:00');
    expect(selected >= minimumDate && selected <= maximumDate).toBe(expected);
    expect(validBirthDate(value, today)).toBe(expected);
  });

  test('clamps the calendar cutoff on leap days', () => {
    expect(birthDateLimits(new Date(2024, 1, 29)).maximumDate).toEqual(new Date(2010, 1, 28, 12));
  });
  test('reports all missing personal fields even when production NIK is absent', () => {
    const result = validatePersonalStep(createEmptyOnboardingDraft(), true);
    const paths = result.error?.issues.map(issue => issue.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['nik', 'avatarPath', 'fullName', 'birthDate', 'birthPlace', 'gender', 'maritalStatus', 'phone', 'educations', 'identityAddress.provinceCode', 'domicileAddress.villageCode']));
  });

  test('uses the KTP address only when requested', () => {
    const draft = {...completeDraft(), domicileAddress: emptyAddress()};
    expect(validatePersonalStep(draft).success).toBe(true);
    expect(validatePersonalStep({...draft, domicileSameAsIdentity: false}).success).toBe(false);
  });

  test('reports missing consents, skills, availability and long credentials together', () => {
    const draft = completeDraft();
    draft.certifications[0].credentialId = 'x'.repeat(256);
    const result = validateWorkStep({...draft, acceptedMatching: false, acceptedTerms: false, availability: '', skills: []});
    expect(result.error?.issues.map(issue => issue.path.join('.'))).toEqual(expect.arrayContaining(['acceptedMatching', 'acceptedTerms', 'availability', 'skills', 'certifications.0.credentialId']));
  });

  test('reads account fields and normalizes name for final submission', () => {
    const draft = mapCurrentOnboarding({data: {full_name: '  Andi   Putra ', nik: '1234567890123456', avatar_path: 'photo.jpg'}});
    expect(draft).toMatchObject({nik: '1234567890123456', avatarPath: 'photo.jpg'});
    expect(toOnboardingPayload({...completeDraft(), fullName: draft.fullName}).full_name).toBe('Andi Putra');
  });

  test('clears work history on opt-out and ignores stale entries on restore and submit', () => {
    const {experiences} = mapCurrentOnboarding({job_seeker: {pengalaman_kerja: [{company_name: 'ABC'}]}});
    expect(experiences).toHaveLength(1);
    const draft = {...completeDraft(), experiences};
    const state: OnboardingState = {step: 2, submitting: false, draft: {...draft, hasNoExperience: false}};
    expect(onboardingReducer(state, {type: 'set-field', field: 'hasNoExperience', value: true}).draft.experiences).toEqual([]);
    expect(onboardingReducer(state, {type: 'hydrate', draft}).draft.experiences).toEqual([]);
    expect(toOnboardingPayload(draft).pengalaman_kerja).toEqual([]);
  });

  test.each([1, 2, 100, 101])('checks custom skill length %i', length => {
    const name = 'a'.repeat(length);
    const skills = [{skillId: null, name, customName: name}];
    expect(validateWorkStep({...completeDraft(), skills}).success).toBe(length >= 2 && length <= 100);
  });

  test('menghitung usia sebelum dan sesudah ulang tahun', () => {
    expect(calculateAge('2000-10-22', new Date(2026, 9, 21))).toBe(25);
    expect(calculateAge('2000-10-20', new Date(2026, 9, 21))).toBe(26);
  });

  test('memvalidasi langkah personal dan pekerjaan yang lengkap', () => {
    const draft = completeDraft();
    expect(validatePersonalStep(draft).success).toBe(true);
    expect(validateWorkStep(draft).success).toBe(true);
  });

  test('menolak langkah kerja tanpa pengalaman maupun pilihan belum berpengalaman', () => {
    const draft = {...completeDraft(), hasNoExperience: false, experiences: []};
    expect(validateWorkStep(draft).success).toBe(false);
  });

  test('menerima sertifikasi kosong sesuai kontrak web/backend', () => {
    const draft = {...completeDraft(), certifications: []};
    expect(validateWorkStep(draft).success).toBe(true);
  });

  test('menerima detail pendidikan opsional selama tingkat pendidikan tersedia', () => {
    const draft = {
      ...completeDraft(),
      educations: [{id: 'education-optional', educationLevel: 'SMA/SMK', schoolName: '', majorId: null, majorName: '', startDate: '', endDate: '', ongoing: false}],
    };
    expect(validatePersonalStep(draft).success).toBe(true);
  });

  test('menolak nama kurang dari tiga karakter dan telepon lebih dari dua puluh digit', () => {
    expect(validatePersonalStep({...completeDraft(), fullName: 'AB'}).success).toBe(false);
    expect(validatePersonalStep({...completeDraft(), phone: '1'.repeat(21)}).success).toBe(false);
  });

  test('reducer menyinkronkan domisili dan melakukan upsert pendidikan', () => {
    const draft = completeDraft();
    let state: OnboardingState = {step: 1, draft: {...draft, domicileSameAsIdentity: true}, submitting: false};
    const nextAddress = {...draft.identityAddress, addressLine: 'Alamat baru'};
    state = onboardingReducer(state, {type: 'set-address', target: 'identityAddress', address: nextAddress});
    expect(state.draft.domicileAddress.addressLine).toBe('Alamat baru');
    state = onboardingReducer(state, {type: 'set-education', education: {...draft.educations[0], schoolName: 'UI'}});
    expect(state.draft.educations).toHaveLength(1);
    expect(state.draft.educations[0].schoolName).toBe('UI');
  });

  test('mapper menormalisasi nomor dan membentuk payload backend', () => {
    const payload = toOnboardingPayload(completeDraft());
    expect(payload.phone).toBe('6281234567890');
    expect(payload.same_as_ktp).toBe(true);
    expect(payload.domicile_address_detail).toBeNull();
    expect(payload.no_pengalaman_kerja).toBe(true);
    expect(payload.skills[0]).toMatchObject({skill_id: 12, name: 'Kanban'});
    expect(payload.educations[0]).toMatchObject({major_id: 17, major_name: 'Manajemen'});
    expect(payload).not.toHaveProperty('pengalaman_mesin');
  });

  test('mapper current onboarding memakai field backend', () => {
    const draft = mapCurrentOnboarding({data: {user: {full_name: 'Azka', email: 'azka@example.com'}, job_seeker: {gender: 'male', birth_date: '1993-05-10T00:00:00Z', no_pengalaman_kerja: 1, educations: [{id: 4, education_level: 'S1', major_id: 17, major: {id: 17, name: 'Manajemen'}}]}}});
    expect(draft.fullName).toBe('Azka');
    expect(draft.email).toBe('azka@example.com');
    expect(draft.birthDate).toBe('1993-05-10');
    expect(draft.hasNoExperience).toBe(true);
    expect(draft.educations[0]).toMatchObject({majorId: 17, majorName: 'Manajemen'});
  });

  test('normalizes experience-list and maps production step 1 field names', () => {
    expect(normalizeExperienceOptions({data: [{id: 7, label: 'Operator Produksi', similar: ['Operator Mesin'], category: {id: 2, name: 'Produksi'}}]})).toEqual([{
      id: 7,
      name: 'Operator Produksi',
      categoryId: 2,
      categoryName: 'Produksi',
      similar: ['Operator Mesin'],
    }]);
    const payload = toProductionPersonalPayload(completeDraft());
    expect(payload).toMatchObject({
      nama_lengkap: 'Azka Pratama',
      jenis_kelamin: 'Laki-laki',
      status_pernikahan: 'Belum Menikah',
      pendidikan_terakhir: 'S1',
    });
  });

  test('memulihkan nilai pengalaman legacy yang tertukar oleh response lama', () => {
    const draft = mapCurrentOnboarding({data: {job_seeker: {pengalaman_kerja: [{
      posisi: 'Designer', nama_perusahaan: 'HireLoop', tanggal_mulai: '2025-01-01',
      sistem_kerja: 'contract', status_pekerjaan: 'onsite',
    }]}}});

    expect(draft.experiences[0]).toMatchObject({workSystem: 'on_site', employmentStatus: 'kontrak'});
  });
});

test('allows an empty identity but rejects a partial NIK', () => {
  const draft = {...completeDraft(), nik: '', ktpPath: ''};
  expect(validatePersonalStep(draft).success).toBe(true);
  expect(validatePersonalStep(draft, true).success).toBe(false);
  expect(validatePersonalStep({...completeDraft(), ktpPath: ''}, true).success).toBe(true);
  expect(toOnboardingPayload(draft)).toMatchObject({nik: null, ktp_path: null});
  expect(validatePersonalStep({...draft, nik: '123'}).success).toBe(false);
});

test.each(['08123456789', '8123456789', '+62 812-3456-789'])('normalizes %s for Laravel', phone => {
  const draft = {...completeDraft(), phone};
  expect(validatePersonalStep(draft).success).toBe(true);
  expect(toOnboardingPayload(draft).phone).toBe('628123456789');
});

test.each(['081234567', '021234567890', '6281234567890123'])('rejects %s', phone => {
  expect(validatePersonalStep({...completeDraft(), phone}).success).toBe(false);
});
