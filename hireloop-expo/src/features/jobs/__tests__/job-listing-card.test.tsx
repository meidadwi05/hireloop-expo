import {fireEvent, render, waitFor} from '@testing-library/react-native';
import React from 'react';
import {StyleSheet} from 'react-native';

import {currentAge} from '../components/UnderageModal';
import {JobListingCard} from '../components/JobListingCard';
import {getJobsIconLayout} from '../jobs-header.layout';
import type {CandidateJobCard} from '../jobs.types';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({children}: {children: React.ReactNode}) => children,
}));

const job: CandidateJobCard = {
  id: 4,
  key: 'project-lowongan:4',
  source: 'project-lowongan',
  title: 'Operator Produksi',
  company: 'PT HireLoop Indonesia',
  location: 'Karawang, Jawa Barat',
  contractType: 'Kontrak',
  workMode: 'On Site',
  salaryLabel: 'Rp6.000.000 - Rp7.000.000 / bulan',
  urgent: true,
  active: true,
  skills: ['Quality Control', 'Adaptability', 'Kolaborasi', 'Komunikasi', 'Safety', 'Audit', '5S'],
  applicantsCount: 3,
  closingDate: '2026-11-30',
  publishedAt: null,
  updatedAt: null,
  closingLabel: 'Berakhir 30 November 2026',
  publishedLabel: 'Tayang 5 hari yang lalu',
  updatedLabel: 'Diperbarui 2 hari yang lalu',
  workType: 'On Site',
  salary: 'Rp6.000.000 - Rp7.000.000 / bulan',
};

const iconLayout = getJobsIconLayout(390);

describe('JobListingCard', () => {
  it('renders API-backed vacancy fields and keeps both actions available', () => {
    const onApply = jest.fn();
    const onOpen = jest.fn();
    const screen = render(
      <JobListingCard
        iconLayout={iconLayout}
        job={job}
        saved={false}
        onApply={onApply}
        onOpen={onOpen}
        onShare={jest.fn()}
        onToggleSaved={jest.fn()}
      />,
    );

    expect(screen.getByText('Operator Produksi')).toBeTruthy();
    expect(screen.getByText('PT HireLoop Indonesia')).toBeTruthy();
    expect(screen.getByText('Dibutuhkan Segera')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('Safety')).toBeTruthy();
    expect(screen.getByText('+2 lainnya')).toBeTruthy();
    expect(screen.queryByText('Audit')).toBeNull();

    const detailButtonStyle = StyleSheet.flatten(screen.getByTestId('job-listing-detail-button').props.style);
    const detailTextStyle = StyleSheet.flatten(screen.getByText('Lihat Detail').props.style);
    expect(detailButtonStyle.alignItems).toBe('center');
    expect(detailButtonStyle.justifyContent).toBe('center');
    expect(detailTextStyle.fontFamily).toBe('PlusJakartaSans_700Bold');
    expect(detailTextStyle.fontSize).toBe(12.5);

    fireEvent.press(screen.getByText('Lamar sekarang'));
    fireEvent.press(screen.getByText('Lihat Detail'));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('labels session-only bookmark state accessibly', () => {
    const screen = render(
      <JobListingCard
        iconLayout={iconLayout}
        job={job}
        saved={false}
        onApply={jest.fn()}
        onOpen={jest.fn()}
        onShare={jest.fn()}
        onToggleSaved={jest.fn()}
      />,
    );

    expect(screen.getByLabelText('Simpan lowongan untuk sesi ini')).toBeTruthy();
  });

  it('mengubah tombol apply menjadi Akun Terblokir untuk blacklist Tier 2', () => {
    const onApply = jest.fn();
    const onOpen = jest.fn();
    const screen = render(
      <JobListingCard
        applyBlocked
        iconLayout={iconLayout}
        job={job}
        saved={false}
        onApply={onApply}
        onOpen={onOpen}
        onShare={jest.fn()}
        onToggleSaved={jest.fn()}
      />,
    );

    const button = screen.getByTestId('job-listing-apply-button');
    expect(screen.getByText('Akun Terblokir')).toBeTruthy();
    fireEvent.press(button);
    expect(onApply).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });
});

it('uses the latest birth date after profile updates and ignores stale data on failure', async () => {
  const onApply = jest.fn();
  const refresh = jest.fn()
    .mockResolvedValueOnce({isError: true, data: {birth_date: '2020-01-01'}})
    .mockResolvedValueOnce({isError: false, data: {birth_date: '1999-01-01'}});
  const screen = render(<JobListingCard iconLayout={iconLayout} job={job} birthDate="2020-01-01" refreshCandidate={refresh}
    saved={false} onApply={onApply} onOpen={jest.fn()} onShare={jest.fn()} onToggleSaved={jest.fn()} />);
  fireEvent.press(screen.getByText('Lamar sekarang'));
  expect(await screen.findByText('Gagal Memeriksa Profil')).toBeTruthy();
  expect(onApply).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('OK'));
  fireEvent.press(screen.getByText('Lamar sekarang'));
  await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
});

it('counts completed calendar months for the age comparison', () => {
  expect(currentAge('2008-01-10', new Date(2025, 8, 10))).toBe('17 tahun 8 bulan');
  expect(currentAge('2008-01-10', new Date(2025, 8, 9))).toBe('17 tahun 7 bulan');
});

it('keeps Lamar enabled and shows an age popup only after tapping', () => {
  const onApply = jest.fn();
  const screen = render(<JobListingCard iconLayout={iconLayout} job={job} birthDate="2020-01-01"
    saved={false} onApply={onApply} onOpen={jest.fn()} onShare={jest.fn()} onToggleSaved={jest.fn()} />);
  const message = 'Usia minimal untuk lowongan ini adalah 18 tahun 1 bulan.';
  expect(screen.queryByText(message)).toBeNull();
  fireEvent.press(screen.getByRole('button', {name: 'Lamar sekarang', disabled: false}));
  expect(screen.getByText(message)).toBeTruthy();
  expect(onApply).not.toHaveBeenCalled();
  expect(screen.getByText('Persyaratan Usia Belum Sesuai')).toBeTruthy();
  expect(screen.getByText('Minimal')).toBeTruthy();
  fireEvent.press(screen.getByText('Saya Mengerti'));
  expect(screen.queryByText(message)).toBeNull();
  expect(screen.getByRole('button', {name: 'Lamar sekarang', disabled: false})).toBeTruthy();
});

it('does not block ordinary postings based on the project age floor', () => {
  const onApply = jest.fn();
  const screen = render(<JobListingCard iconLayout={iconLayout} job={{...job, source: 'job-posting'}} birthDate="2020-01-01"
    saved={false} onApply={onApply} onOpen={jest.fn()} onShare={jest.fn()} onToggleSaved={jest.fn()} />);
  fireEvent.press(screen.getByText('Lamar sekarang'));
  expect(onApply).toHaveBeenCalledTimes(1);
});
