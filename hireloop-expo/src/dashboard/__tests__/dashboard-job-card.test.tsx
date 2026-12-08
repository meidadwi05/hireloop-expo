import {fireEvent, render} from '@testing-library/react-native';
import React from 'react';
import {StyleSheet} from 'react-native';

import {JobCard} from '../DashboardHome';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-router', () => ({router: {push: jest.fn()}}));
jest.mock('expo-linear-gradient', () => {
  const ReactModule = jest.requireActual<typeof import('react')>('react');
  const {View: NativeView} = jest.requireActual<typeof import('react-native')>('react-native');
  return {LinearGradient: (props: object) => ReactModule.createElement(NativeView, props)};
});

jest.mock('../../features/dashboard/hooks/use-dashboard-home', () => ({
  useDashboardHome: jest.fn(),
}));

describe('dashboard job card', () => {
  it('mengikuti struktur visual lowongan terbaru tanpa mengubah tombol utama', () => {
    const onApply = jest.fn();
    const onOpen = jest.fn();
    const onShare = jest.fn();
    const onToggleSaved = jest.fn();
    const screen = render(
      <JobCard
        job={{
          id: 1,
          key: 'job-posting:1',
          source: 'job-posting',
          title: 'Lowongan Operator Produksi',
          company: 'PT Dummy Project Indonesia',
          location: 'Karawang, Jawa Barat',
          contractType: 'Kontrak',
          workMode: 'On Site',
          salaryLabel: 'Rp 6.000.000 â€“ Rp 7.000.000',
          active: true,
          applicantsCount: 1,
          closingDate: '2026-11-30',
          publishedAt: null,
          updatedAt: null,
          closingLabel: 'Berakhir 30 November 2026',
          workType: 'On Site',
          salary: 'Rp 6.000.000 – Rp 7.000.000',
          urgent: true,
          skills: ['Analisis metrik produk', 'Dukungan produksi', 'Analisis proses bisnis', 'Adaptability', 'Teamwork', 'Quality Control'],
          publishedLabel: 'Tayang 5 hari yang lalu',
          updatedLabel: 'Diperbarui 5 hari yang lalu',
        }}
        width={360}
        saved={false}
        onApply={onApply}
        onOpen={onOpen}
        onShare={onShare}
        onToggleSaved={onToggleSaved}
      />,
    );

    expect(screen.getByText('Lowongan Operator Produksi')).toBeTruthy();
    expect(screen.getByText('PT Dummy Project Indonesia')).toBeTruthy();
    expect(screen.getByText('Aktif')).toBeTruthy();
    expect(screen.getByText('Dibutuhkan Segera')).toBeTruthy();
    expect(screen.getByText('Karawang, Jawa Barat')).toBeTruthy();
    expect(screen.getByText('Kontrak')).toBeTruthy();
    expect(screen.getByText('On Site')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('Total Pelamar')).toBeTruthy();
    expect(screen.getByText('Berakhir 30 November 2026')).toBeTruthy();
    expect(screen.getByText('Tayang 5 hari yang lalu')).toBeTruthy();
    expect(screen.getByText('Diperbarui 5 hari yang lalu')).toBeTruthy();
    expect(screen.getByText('Teamwork')).toBeTruthy();
    expect(screen.getByText('+1 lainnya')).toBeTruthy();
    expect(screen.queryByText('Quality Control')).toBeNull();
    expect(screen.getByText('Lamar sekarang')).toBeTruthy();
    expect(screen.getByText(/Lihat Detail/)).toBeTruthy();

    const cardStyle = StyleSheet.flatten(screen.getByTestId('dashboard-job-card').props.style);
    const timestampsStyle = StyleSheet.flatten(screen.getByTestId('dashboard-job-timestamps').props.style);
    const buttonStyle = StyleSheet.flatten(screen.getByTestId('dashboard-job-apply-button').props.style);
    const detailButtonStyle = StyleSheet.flatten(screen.getByTestId('dashboard-job-detail-button').props.style);
    const detailTextStyle = StyleSheet.flatten(screen.getByText(/Lihat Detail/).props.style);

    expect(cardStyle.borderColor).toBe('#EDF1F7');
    expect(timestampsStyle.marginBottom).toBe(12);
    expect(buttonStyle.overflow).toBe('hidden');
    expect(buttonStyle.minHeight).toBe(47);
    expect(screen.getByTestId('dashboard-job-apply-gradient').props.colors).toEqual(['#0865FF', '#003F9F']);
    expect(detailButtonStyle.alignItems).toBe('center');
    expect(detailButtonStyle.justifyContent).toBe('center');
    expect(detailButtonStyle.minHeight).toBe(47);
    expect(detailTextStyle.fontFamily).toBe('PlusJakartaSans_700Bold');
    expect(detailTextStyle.fontSize).toBe(12.5);

    const pressEvent = () => ({stopPropagation: jest.fn()});
    fireEvent.press(screen.getByTestId('dashboard-job-apply-button'), pressEvent());
    fireEvent.press(screen.getByText(/Lihat Detail/), pressEvent());
    fireEvent.press(screen.getByLabelText('Simpan lowongan'), pressEvent());
    fireEvent.press(screen.getByLabelText('Bagikan lowongan'), pressEvent());

    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onToggleSaved).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it('menampilkan tombol merah Akun Terblokir tanpa menonaktifkan detail card', () => {
    const onApply = jest.fn();
    const onOpen = jest.fn();
    const screen = render(
      <JobCard
        applyBlocked
        job={{
          id: 1,
          key: 'job-posting:1',
          source: 'job-posting',
          title: 'Operator Produksi',
          company: 'PT HireLoop Indonesia',
          location: 'Karawang',
          contractType: 'Kontrak',
          workMode: 'On Site',
          salaryLabel: 'Rp6.000.000 / bulan',
          urgent: false,
          active: true,
          skills: [],
          applicantsCount: 0,
          closingDate: null,
          publishedAt: null,
          updatedAt: null,
          closingLabel: 'Masih dibuka',
          publishedLabel: 'Tayang hari ini',
          updatedLabel: 'Diperbarui hari ini',
          workType: 'On Site',
          salary: 'Rp6.000.000 / bulan',
        }}
        width={360}
        saved={false}
        onApply={onApply}
        onOpen={onOpen}
        onShare={jest.fn()}
        onToggleSaved={jest.fn()}
      />,
    );

    const applyButton = screen.getByTestId('dashboard-job-apply-button');
    const buttonStyle = StyleSheet.flatten(applyButton.props.style);
    expect(buttonStyle.overflow).toBe('hidden');
    expect(screen.getByTestId('dashboard-job-apply-gradient').props.colors).toEqual(['#E33B5B', '#C81E43']);
    expect(screen.getByText('Akun Terblokir')).toBeTruthy();

    fireEvent.press(applyButton);
    fireEvent.press(screen.getByTestId('dashboard-job-detail-button'), {stopPropagation: jest.fn()});
    expect(onApply).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
