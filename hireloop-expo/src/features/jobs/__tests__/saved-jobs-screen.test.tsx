import {render} from '@testing-library/react-native';
import React from 'react';
import {StyleSheet} from 'react-native';

import {useCandidateApplyAccess} from '../../auth/hooks/use-candidate-apply-access';
import {SavedJobsScreen} from '../components/SavedJobsScreen';
import {useSavedJobs} from '../saved-jobs-provider';
import type {CandidateJobCard} from '../jobs.types';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-linear-gradient', () => ({LinearGradient: jest.requireActual('react-native').View}));
jest.mock('expo-router', () => ({router: {push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => false)}}));
jest.mock('expo-status-bar', () => ({StatusBar: () => null}));
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({bottom: 0, left: 0, right: 0, top: 0})}));
jest.mock('../../../components/ui/CandidatePageHeader', () => ({CandidatePageHeader: () => null}));
jest.mock('../../auth/hooks/use-candidate-apply-access', () => ({useCandidateApplyAccess: jest.fn()}));
jest.mock('../saved-jobs-provider', () => ({useSavedJobs: jest.fn()}));

const job: CandidateJobCard = {
  id: 4,
  key: 'project-lowongan:4',
  source: 'project-lowongan',
  title: 'Operator Produksi',
  company: 'PT HireLoop Indonesia',
  location: 'Karawang',
  contractType: 'Kontrak',
  workMode: 'On Site',
  salaryLabel: 'Rp6.000.000 / bulan',
  urgent: false,
  active: true,
  skills: [],
  applicantsCount: 3,
  closingDate: null,
  publishedAt: null,
  updatedAt: null,
  closingLabel: 'Masih dibuka',
  publishedLabel: 'Tayang hari ini',
  updatedLabel: 'Diperbarui hari ini',
  workType: 'On Site',
  salary: 'Rp6.000.000 / bulan',
};

describe('SavedJobsScreen', () => {
  beforeEach(() => {
    jest.mocked(useSavedJobs).mockReturnValue({
      refreshSaved: jest.fn(),
      statusError: false,
      hydrated: true,
      isSaved: key => key === job.key,
      savedCount: 1,
      savedJobs: [job],
      toggleSaved: jest.fn(),
    });
    jest.mocked(useCandidateApplyAccess).mockReturnValue({
      candidate: {
        id: 1,
        full_name: 'Kandidat',
        email: 'candidate@example.com',
        avatar_url: null,
        cover_url: null,
        profile_completed_at: null,
        is_verified: true,
        prod_candidate: false,
        onboarding_finished: true,
        role: 'user',
        roles: ['user'],
        job_applications: [{
          id: 41,
          job_reference_type: 'project-lowongan',
          job_reference_id: 4,
          application_status: 'Screening',
        }],
      },
      blacklistInfo: null,
      isTier2Banned: false,
      isError: false,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
    });
  });

  it('menampilkan status Sudah Dilamar untuk lowongan tersimpan yang sudah memiliki lamaran aktif', () => {
    const screen = render(<SavedJobsScreen />);

    expect(screen.getByRole('button', {name: 'Sudah Dilamar', disabled: true})).toBeTruthy();
    expect(screen.getByText('Cari posisi, perusahaan, atau lokasi')).toBeTruthy();
    const searchStyle = StyleSheet.flatten(screen.getByTestId('jobs-search-frame').props.style);
    const filterStyle = StyleSheet.flatten(screen.getByTestId('saved-jobs-filter-anchor').props.style);

    expect(filterStyle).toMatchObject({
      alignSelf: 'flex-start',
      height: searchStyle.height,
      marginLeft: 'auto',
      width: 72,
    });
  });
});
