import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {fireEvent, render} from '@testing-library/react-native';
import React from 'react';

import {useCandidateApplyAccess} from '../../auth/hooks/use-candidate-apply-access';
import {jobsApi} from '../api/jobs.api';
import {JobDetailScreen} from '../components/JobDetailScreen';
import {mapCandidateJobsPage, mapJobDetail} from '../jobs.mapper';

jest.mock('expo-image-picker', () => ({}));
jest.mock('../../profile/api/profile.api', () => ({profileApi: {get: async () => ({avatarUrl: 'https://example.test/avatar.jpg', nik: ''})}}));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-router', () => ({router: {replace: jest.fn()}}));
jest.mock('../../notifications/push-notifications', () => ({offerRecruitmentPushPermission: jest.fn().mockResolvedValue(undefined)}));
jest.mock('expo-linear-gradient', () => ({LinearGradient: jest.requireActual('react-native').View}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: jest.requireActual('react-native').View}));
jest.mock('../../../components/ui/CandidatePageHeader', () => ({CandidatePageHeader: () => null}));
jest.mock('../../../shared/components/ActionFeedbackProvider', () => ({useActionFeedback: () => ({})}));
jest.mock('../../auth/hooks/use-candidate-apply-access', () => ({useCandidateApplyAccess: jest.fn()}));
jest.mock('../api/jobs.api', () => ({jobsApi: {detail: jest.fn(), apply: jest.fn()}}));
jest.mock('../components/JobApplicationRequirementsSheet', () => {
  const ReactModule = jest.requireActual<typeof import('react')>('react');
  const {Text} = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    JobApplicationRequirementsSheet: ({visible}: {visible: boolean}) => visible
      ? ReactModule.createElement(Text, null, 'Form Persyaratan Lamaran')
      : null,
  };
});

function renderDetail(jobApplications: Record<string, unknown>[], identity = {nik: true, ktp: true, avatar: true}, wajib_ktp = false, birthDate = '1995-01-01') {
  jest.mocked(jobsApi.detail).mockResolvedValue({
    ...mapJobDetail({id: 41, wajib_ktp, title: 'Operator Produksi'}, 'project-lowongan'),
    active: true,
  });
  jest.mocked(useCandidateApplyAccess).mockReturnValue({
    candidate: {
      id: 1, full_name: 'Kandidat', email: 'candidate@example.com', avatar_url: null, cover_url: null,
      profile_completed_at: null, is_verified: true, prod_candidate: false, onboarding_finished: true,
      role: 'user', roles: ['user'], job_applications: jobApplications,
    },
    blacklistInfo: null, isTier2Banned: false, isError: false, isLoading: false, isRefetching: false, refetch: jest.fn().mockResolvedValue({data: {identity, birth_date: birthDate}}),
  });

  const client = new QueryClient({defaultOptions: {queries: {retry: false, gcTime: Infinity}}});
  return render(
    <QueryClientProvider client={client}>
      <JobDetailScreen source="project-lowongan" id={41} />
    </QueryClientProvider>,
  );
}

it('filters internal jobs before displaying the count and preserves ordinary closed status', () => {
  const page = mapCandidateJobsPage({
    data: [
      {source: 'project-lowongan', job: {id: 1, status: 'published', status_lowongan: 'selection_only', is_urgent: true}},
      {source: 'project-lowongan', job: {id: 2, status: 'published', can_public_apply: false}},
      {source: 'project-lowongan', job: {id: 3, status: 'published'}},
    ],
    current_page: 1, last_page: 1, per_page: 12, total: 3, from: 1, to: 3,
  });
  expect(page.items.map(item => item.id)).toEqual([3]);
  expect(page.total).toBe(1);
  expect(mapJobDetail({status_lowongan: 'closed', can_public_apply: false}, 'project-lowongan')).toMatchObject({active: false, selectionOnly: false});
});

it('blocks old links to internal vacancies', async () => {
  jest.mocked(jobsApi.detail).mockResolvedValueOnce(mapJobDetail({id: 41, status: 'selection_only'}, 'project-lowongan'));
  const screen = renderDetail([]);
  expect(await screen.findByText('Pendaftaran Umum Ditutup (Seleksi Internal)')).toBeTruthy();
  expect(screen.queryByRole('button', {name: 'Lamar sekarang'})).toBeNull();
});

it('checks for status changes before opening requirements', async () => {
  const screen = renderDetail([]);
  const button = await screen.findByRole('button', {name: 'Lamar sekarang'});
  jest.mocked(jobsApi.detail).mockResolvedValueOnce(mapJobDetail({id: 41, status_lowongan: 'selection_only'}, 'project-lowongan'));
  fireEvent.press(button);
  expect(await screen.findByText('Pendaftaran Umum Ditutup (Seleksi Internal)')).toBeTruthy();
  expect(screen.queryByText('Form Persyaratan Lamaran')).toBeNull();
});

it('disables the apply button and shows the gray gradient for a matching application', async () => {
  const screen = renderDetail([{id: 5, job_reference_type: 'project-lowongan', job_reference_id: 41, application_status: 'Screening'}]);

  const button = await screen.findByRole('button', {name: 'Sudah Dilamar', disabled: true});
  expect(screen.getByTestId('job-detail-applied-gradient').props.colors).toEqual(['#667085', '#475467']);
  fireEvent.press(button);
  expect(screen.queryByText('Form Persyaratan Lamaran')).toBeNull();
});

it('keeps the apply action available for a canceled application or a different source', async () => {
  const screen = renderDetail([
    {id: 5, job_reference_type: 'project-lowongan', job_reference_id: 41, application_status: 'Dibatalkan'},
    {id: 6, job_reference_type: 'job-posting', job_reference_id: 41, application_status: 'Applied'},
  ]);

  fireEvent.press(await screen.findByRole('button', {name: 'Lamar sekarang', disabled: false}));
  expect(await screen.findByText('Form Persyaratan Lamaran')).toBeTruthy();
  expect(screen.queryByTestId('job-detail-applied-gradient')).toBeNull();
});

it('requests a missing photo before showing documents', async () => {
  const screen = renderDetail([], {nik: true, ktp: true, avatar: false});
  fireEvent.press(await screen.findByRole('button', {name: 'Lamar sekarang'}));
  expect(await screen.findByText('Ambil Foto')).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Simpan dan Lanjutkan', disabled: true})).toBeTruthy();
  expect(screen.queryByText('Form Persyaratan Lamaran')).toBeNull();
});

it('requests only the missing required KTP', async () => {
  const screen = renderDetail([], {nik: false, ktp: false, avatar: true}, true);
  fireEvent.press(await screen.findByRole('button', {name: 'Lamar sekarang'}));
  expect(await screen.findByText('Upload KTP')).toBeTruthy();
  expect((await screen.findByLabelText('Pratinjau foto profil')).props.source.uri).toBe('https://example.test/avatar.jpg');
  expect(screen.getByText('Foto Profil')).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Simpan dan Lanjutkan', disabled: true})).toBeTruthy();
  expect(screen.queryByText('Form Persyaratan Lamaran')).toBeNull();
});

it('allows applications without optional NIK and KTP', async () => {
  const screen = renderDetail([], {nik: false, ktp: false, avatar: true});
  fireEvent.press(await screen.findByRole('button', {name: 'Lamar sekarang'}));
  expect(await screen.findByText('Form Persyaratan Lamaran')).toBeTruthy();
});

it('never asks for an already stored KTP when the vacancy requires it', async () => {
  const screen = renderDetail([], {nik: true, ktp: true, avatar: false}, true);
  fireEvent.press(await screen.findByRole('button', {name: 'Lamar sekarang'}));
  expect(await screen.findByText('Ambil Foto')).toBeTruthy();
  expect(screen.queryByText('Kamera KTP')).toBeNull();
  expect(screen.queryByText('Upload KTP')).toBeNull();
});

it('shows an age popup before identity completion and leaves apply available', async () => {
  const screen = renderDetail([], {nik: false, ktp: false, avatar: false}, true, '2020-01-01');
  fireEvent.press(await screen.findByRole('button', {name: 'Lamar sekarang', disabled: false}));
  expect(await screen.findByText('Usia minimal untuk lowongan ini adalah 18 tahun 1 bulan.')).toBeTruthy();
  expect(screen.queryByText('Lengkapi Identitas & Profil')).toBeNull();
  expect(screen.queryByText('Form Persyaratan Lamaran')).toBeNull();
  expect(jobsApi.apply).not.toHaveBeenCalled();
  expect(screen.getByText('Persyaratan Usia Belum Sesuai')).toBeTruthy();
  expect(screen.getByText('Usia Anda')).toBeTruthy();
  expect(screen.getByText('18 tahun 1 bulan')).toBeTruthy();
  fireEvent.press(screen.getByText('Saya Mengerti'));
  expect(screen.getByRole('button', {name: 'Lamar sekarang', disabled: false})).toBeTruthy();
});
