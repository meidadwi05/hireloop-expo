import AsyncStorage from '@react-native-async-storage/async-storage';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {jobsApi} from '../api/jobs.api';
import {mapJobDetail} from '../jobs.mapper';
import {act, renderHook, waitFor} from '@testing-library/react-native';
import React, {PropsWithChildren} from 'react';

import {SavedJobsProvider, useSavedJobs} from '../saved-jobs-provider';
import type {CandidateJobCard} from '../jobs.types';

jest.mock('../api/jobs.api', () => ({jobsApi: {detail: jest.fn()}}));

const job: CandidateJobCard = {
  id: 21,
  key: 'job-posting:21',
  source: 'job-posting',
  title: 'Product Designer',
  company: 'HireLoop',
  location: 'Jakarta',
  contractType: 'Kontrak',
  workMode: 'Hybrid',
  salaryLabel: 'Rp 8.000.000',
  urgent: false,
  active: true,
  skills: ['Figma'],
  applicantsCount: 4,
  closingDate: '2026-11-30',
  publishedAt: '2026-10-20',
  updatedAt: '2026-10-28',
  closingLabel: 'Berakhir 30 November 2026',
  publishedLabel: 'Tayang 8 hari lalu',
  updatedLabel: 'Diperbarui hari ini',
  workType: 'Hybrid',
  salary: 'Rp 8.000.000',
};

function Wrapper({children}: PropsWithChildren) {
  const [client] = React.useState(() => new QueryClient({defaultOptions: {queries: {gcTime: Infinity}}}));
  return <QueryClientProvider client={client}><SavedJobsProvider>{children}</SavedJobsProvider></QueryClientProvider>;
}

describe('SavedJobsProvider', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  it('menyembunyikan bookmark seleksi internal dan menampilkannya kembali saat terbit', async () => {
    const project = (status: string) => mapJobDetail({id: 42, status_lowongan: status}, 'project-lowongan');
    const saved = project('published');
    await AsyncStorage.setItem('hireloop:candidate:saved-jobs:v1', JSON.stringify([saved]));
    jest.mocked(jobsApi.detail).mockResolvedValue(project('selection_only'));
    const {result} = renderHook(() => useSavedJobs(), {wrapper: Wrapper});
    await waitFor(() => expect(result.current.hydrated).toBe(true));
    expect(result.current.isSaved(saved.key)).toBe(true);
    expect(result.current.savedCount).toBe(0);
    jest.mocked(jobsApi.detail).mockResolvedValue(saved);
    await act(async () => { await result.current.refreshSaved(); });
    await waitFor(() => expect(result.current.savedCount).toBe(1));
  });

  it('menyimpan dan menghapus lowongan menggunakan key yang konsisten', async () => {
    const {result} = renderHook(() => useSavedJobs(), {wrapper: Wrapper});
    await waitFor(() => expect(result.current.hydrated).toBe(true));

    act(() => result.current.toggleSaved(job));
    expect(result.current.savedCount).toBe(1);
    expect(result.current.isSaved(job.key)).toBe(true);
    expect(result.current.savedJobs[0]).toEqual(job);

    await waitFor(() => expect(AsyncStorage.setItem).toHaveBeenCalled());

    act(() => result.current.toggleSaved(job));
    expect(result.current.savedCount).toBe(0);
    expect(result.current.isSaved(job.key)).toBe(false);
  });
});
