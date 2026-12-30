import {ageError, identityFromError, missingIdentity} from '../../identity';
import {mapJobCard} from '../jobs.mapper';

test('honors vacancy months above the global minimum', () => {
  const job = mapJobCard({source: 'project-lowongan', usia_minimal: 20, usia_minimal_bulan: 3});
  expect(job.ageLabel).toBe('Usia minimal 20 tahun 3 bulan');
  expect(ageError('2006-01-10', job, new Date(2026, 3, 9))).toContain('20 tahun 3 bulan');
  expect(ageError('2006-01-10', job, new Date(2026, 3, 10))).toBe('');
});

test('checks the exact calendar boundary and formats age', () => {
  const job = mapJobCard({source: 'project-lowongan', usia_minimal: 18, usia_maximal: 30, wajib_nik: true, wajib_ktp: false});
  expect(job.ageLabel).toBe('Usia 18 tahun 1 bulan - 30 tahun');
  expect(ageError('2008-01-10', job, new Date(2026, 1, 9))).toContain('18 tahun 1 bulan');
  expect(ageError('2008-01-10', job, new Date(2026, 1, 10))).toBe('');
  expect(ageError('2007-01-10', {minAge: 19}, new Date(2026, 0, 10))).toBe('');
  expect(ageError(null, job)).toContain('Tanggal lahir');
  expect(ageError('1990-01-01', job, new Date(2026, 0, 1))).toContain('maksimal');
});

test.each([[false, false], [true, false], [false, true], [true, true]])('requests missing NIK=%s and KTP=%s', (nik, ktp) => {
  const job = mapJobCard({source: 'project-lowongan', wajib_nik: nik, wajib_ktp: ktp});
  expect(missingIdentity({nik: false, ktp: false, avatar: false}, job)).toMatchObject({nik, ktp, avatar: true});
  expect(missingIdentity({nik: true, ktp: true, avatar: true}, job)).toBeNull();
});

test('uses 422 flags to request only missing data', () => {
  expect(identityFromError({requires_profile_completion: true, requires_ktp: true}, {requireNik: true}))
    .toMatchObject({nik: false, ktp: true, avatar: false, requireNik: true, requireKtp: true});
});
