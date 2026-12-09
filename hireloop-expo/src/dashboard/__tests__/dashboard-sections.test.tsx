import {fireEvent, render, waitFor} from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import {router} from 'expo-router';
import React from 'react';
import {processColor, StyleSheet} from 'react-native';

import type {CandidateApplication} from '../../features/applications/applications.types';
import {
  NearestInterviewCard,
  ProfileCompletionCard,
  RecentApplicationsCard,
  ShortcutGrid,
} from '../DashboardHome';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-router', () => ({router: {push: jest.fn()}}));

jest.mock('expo-linking', () => ({
  canOpenURL: jest.fn(async () => true),
  openURL: jest.fn(async () => undefined),
}));

jest.mock('../../features/dashboard/hooks/use-dashboard-home', () => ({
  useDashboardHome: jest.fn(),
}));

describe('dashboard sections', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('menampilkan card interview terdekat tanpa tab aktivitas lama', () => {
    const screen = render(
      <NearestInterviewCard
        interviews={[{
          id: 7,
          job_reference_type: 'job-posting',
          job_reference_id: 107,
          date: '2026-10-27',
          agenda: 'Interview tahap awal',
          time: '10:00',
          mode: 'online',
          location: null,
          meeting_link: 'https://zoom.us/j/7',
          role_taxonomy_name: 'Product Designer',
          candidate_name: 'Zaki',
          company_name: 'Tech Solutions Indonesia',
        }]}
      />,
    );

    expect(screen.getByText('Interview Terdekat')).toBeTruthy();
    expect(screen.getByText('Product Designer')).toBeTruthy();
    expect(screen.getByText(/Tech Solutions Indonesia/)).toBeTruthy();
    expect(screen.getByText('Online ·')).toBeTruthy();
    expect(screen.getByTestId('interview-zoom-icon')).toBeTruthy();
    expect(screen.getByText('Zoom')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId('interview-date-dot').props.style)).toMatchObject({
      position: 'absolute',
      top: 6,
      left: 5,
      backgroundColor: '#FFFFFF',
    });
    expect(screen.getByText('Gabung Interview')).toBeTruthy();
    expect(screen.getByText('Detail')).toBeTruthy();
    expect(screen.getByTestId('dashboard-interview-card-chevron')).toBeTruthy();
    expect(screen.getByTestId('dashboard-interview-join-gradient').props.colors).toEqual([
      processColor('#0145C0'),
      processColor('#00205A'),
    ]);
    expect(screen.getByText('27')).toBeTruthy();
    expect(screen.getByText('OKT')).toBeTruthy();
    expect(screen.getByText('10:00 WIB')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId('interview-date-block').props.style)).toMatchObject({
      borderRadius: 11,
      overflow: 'hidden',
      width: 72,
    });
    expect(StyleSheet.flatten(screen.getByTestId('interview-date-primary').props.style).backgroundColor).toBe('#0643AA');
    expect(StyleSheet.flatten(screen.getByTestId('interview-date-footer').props.style).backgroundColor).toBe('#D9E8FF');
    expect(screen.queryByTestId('dashboard-interview-illustration')).toBeNull();
    expect(screen.queryByText('Progress Lamaran')).toBeNull();
    expect(screen.queryByText('Pengumuman')).toBeNull();

    fireEvent.press(screen.getByTestId('dashboard-interview-card-chevron'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(candidate)/applications/[source]/[id]',
      params: {source: 'job-posting', id: '107'},
    });
  });

  it('membuka tautan interview langsung dari tombol gabung', async () => {
    const screen = render(
      <NearestInterviewCard
        interviews={[{
          id: 7,
          date: '2026-10-27',
          agenda: 'Interview tahap awal',
          time: '10:00',
          mode: 'online',
          location: null,
          meeting_link: 'https://example.test/meeting',
          role_taxonomy_name: 'Product Designer',
          candidate_name: 'Zaki',
          company_name: 'Tech Solutions Indonesia',
        }]}
      />,
    );

    expect(screen.queryByTestId('interview-zoom-icon')).toBeNull();
    fireEvent.press(screen.getByText('Gabung Interview'));

    await waitFor(() => {
      expect(Linking.canOpenURL).toHaveBeenCalledWith('https://example.test/meeting');
      expect(Linking.openURL).toHaveBeenCalledWith('https://example.test/meeting');
    });
  });

  it('menampilkan lokasi dan membuka detail lamaran untuk interview offline', () => {
    const screen = render(
      <NearestInterviewCard
        interviews={[{
          id: 8,
          job_reference_type: 'project-lowongan',
          job_reference_id: 108,
          date: '2026-12-08',
          agenda: 'sesi 1',
          time: '14:09',
          mode: 'offline',
          location: 'asd - asd asd st',
          meeting_link: null,
          address_maps_url: 'https://maps.google.com/?q=asd',
          role_taxonomy_name: 'Lowongan Operator Produksi',
          candidate_name: 'Zaki',
          company_name: 'HireLoop Recruitment',
          pic_name: 'Admin utama',
        }]}
      />,
    );

    expect(screen.queryByText('Gabung Interview')).toBeNull();
    expect(screen.queryByTestId('interview-zoom-icon')).toBeNull();
    expect(screen.getByText('asd - asd asd st')).toBeTruthy();
    expect(screen.getByText('Detail Lokasi')).toBeTruthy();

    fireEvent.press(screen.getByText('Detail Lokasi'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(candidate)/applications/[source]/[id]',
      params: {source: 'project-lowongan', id: '108'},
    });
  });

  it('menampilkan empty state saat jadwal interview belum tersedia', () => {
    const screen = render(<NearestInterviewCard interviews={[]} />);

    expect(screen.getByText('Belum ada interview mendatang')).toBeTruthy();
  });

  it('menampilkan empat pintasan outline di dalam tile biru muda', () => {
    const screen = render(<ShortcutGrid />);

    expect(screen.getByText('Profil Saya')).toBeTruthy();
    expect(screen.getByText('Lowongan Kerja')).toBeTruthy();
    expect(screen.getByText('Lamaran Saya')).toBeTruthy();
    expect(screen.getByText('Performance')).toBeTruthy();

    const firstTile = screen.getByLabelText('Buka Profil Saya');
    expect(StyleSheet.flatten(firstTile.props.style).backgroundColor).toBe('#EAF3FF');
    expect(StyleSheet.flatten(firstTile.props.style).shadowOpacity).toBe(0.06);
    expect(StyleSheet.flatten(firstTile.props.style).elevation).toBe(2);
  });

  it('menjaga label Performance satu baris pada Android lebar 360', () => {
    const screen = render(<ShortcutGrid containerWidth={360} />);

    const performanceTile = screen.getByLabelText('Buka Performance');
    const performanceLabel = screen.getByText('Performance');

    expect(StyleSheet.flatten(performanceTile.props.style)).toMatchObject({
      minHeight: 92,
      paddingHorizontal: 3,
      width: 75,
    });
    expect(performanceLabel.props.adjustsFontSizeToFit).toBe(true);
    expect(performanceLabel.props.maxFontSizeMultiplier).toBe(1.2);
    expect(performanceLabel.props.minimumFontScale).toBe(0.82);
    expect(performanceLabel.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(performanceLabel.props.style)).toMatchObject({
      fontSize: 9.25,
      lineHeight: 12,
    });
  });

  it('mengubah pintasan menjadi dua kolom saat font perangkat diperbesar', () => {
    const screen = render(<ShortcutGrid containerWidth={390} fontScale={1.3} />);

    expect(StyleSheet.flatten(screen.getByLabelText('Buka Performance').props.style)).toMatchObject({
      minHeight: 104,
      width: 160,
    });
  });

  it('membuka Profil Saya melalui route pintasan di luar tab Akun', () => {
    const onNavigate = jest.fn();
    const screen = render(<ShortcutGrid onNavigate={onNavigate} />);

    fireEvent.press(screen.getByLabelText('Buka Profil Saya'));

    expect(onNavigate).toHaveBeenCalledWith('/profile');
  });

  it('membuka halaman Performance dari pintasan dashboard', () => {
    const onNavigate = jest.fn();
    const screen = render(<ShortcutGrid onNavigate={onNavigate} />);

    fireEvent.press(screen.getByLabelText('Buka Performance'));

    expect(onNavigate).toHaveBeenCalledWith('/(candidate)/performance');
  });

  it('menampilkan card kelengkapan profil statis sesuai rancangan', () => {
    const onOpenProfile = jest.fn();
    const screen = render(<ProfileCompletionCard completion={75} onOpenProfile={onOpenProfile} />);

    expect(screen.getByText('Lengkapi Profilmu')).toBeTruthy();
    expect(screen.getByText('Lengkapi Profilmu').props.numberOfLines).toBe(1);
    expect(screen.getByText(/Lengkapi data dan pengalaman/).props.numberOfLines).toBe(3);
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('Lengkapi sekarang')).toBeTruthy();
    expect(screen.getByText('Lengkapi sekarang').props.maxFontSizeMultiplier).toBe(1.2);
    expect(screen.getByTestId('profile-completion-illustration').props.source).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId('profile-completion-illustration').props.style)).toMatchObject({
      position: 'absolute',
      right: 6,
      bottom: 0,
      width: 136,
      height: 170,
    });
    expect(StyleSheet.flatten(screen.getByTestId('profile-completion-progress').props.style)).toMatchObject({width: '100%', maxWidth: 190});
    expect(StyleSheet.flatten(screen.getByTestId('profile-completion-button').props.style)).toMatchObject({
      minHeight: 42,
      maxWidth: 170,
    });
    expect(screen.getByTestId('profile-completion-gradient').props.colors).toEqual([
      processColor('#0145C0'),
      processColor('#00205A'),
    ]);
    fireEvent.press(screen.getByText('Lengkapi sekarang'));
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
  });

  it('menjaga card kelengkapan profil responsif dengan ilustrasi menempel di bawah pada Android sempit', () => {
    const screen = render(<ProfileCompletionCard completion={90} containerWidth={320} />);

    expect(StyleSheet.flatten(screen.getByTestId('profile-completion-card').props.style)).toMatchObject({
      position: 'relative',
      minHeight: 182,
      padding: 14,
    });
    expect(StyleSheet.flatten(screen.getByTestId('profile-completion-illustration').props.style)).toMatchObject({
      position: 'absolute',
      right: 2,
      bottom: 0,
      width: 104,
      height: 130,
    });
    expect(StyleSheet.flatten(screen.getByTestId('profile-completion-progress').props.style)).toMatchObject({maxWidth: 160});
    expect(StyleSheet.flatten(screen.getByTestId('profile-completion-button').props.style)).toMatchObject({minHeight: 42, maxWidth: 148});
    expect(screen.getByText('Lengkapi Profilmu').props.numberOfLines).toBe(1);
    expect(screen.getByText(/Lengkapi data dan pengalaman/).props.numberOfLines).toBe(3);
  });

  it('menampilkan lamaran terbaru dinamis lengkap dengan perusahaan, tanggal, dan status backend', () => {
    const applications: CandidateApplication[] = [{
      applicationId: 12,
      source: 'job-posting',
      referenceId: 44,
      storageKind: 'applicant-data',
      title: 'UI/UX Designer',
      company: 'PT. Inovasi Digital',
      location: 'Jakarta',
      applicationStatus: 'in_progress',
      stageStatus: 'screening',
      currentStageIndex: 1,
      currentStageValue: 'screening',
      currentStageLabel: 'Screening',
      stages: [],
      state: 'in-progress',
      submittedAt: '2026-10-20T08:00:00Z',
      updatedAt: '2026-10-28T08:00:00Z',
      canceledAt: null,
      isTemporary: false,
      isTransferred: false,
      transferNote: null,
    }];
    const onOpen = jest.fn();
    const screen = render(<RecentApplicationsCard applications={applications} onOpen={onOpen} />);

    expect(screen.getByText('Lamaran Terbaru')).toBeTruthy();
    expect(screen.getByText('UI/UX Designer')).toBeTruthy();
    expect(screen.getByText('PT. Inovasi Digital')).toBeTruthy();
    expect(screen.getByText('Screening')).toBeTruthy();
    const companyIconStyle = StyleSheet.flatten(screen.getByTestId('recent-application-company-icon').props.style);
    expect(companyIconStyle.backgroundColor).toBe('#EDF5FF');
    expect(companyIconStyle.borderRadius).toBe(13);
    fireEvent.press(screen.getByLabelText('UI/UX Designer di PT. Inovasi Digital, Screening'));
    expect(onOpen).toHaveBeenCalledWith(applications[0]);
  });

  it('menampilkan empty state ketika kandidat belum pernah melamar', () => {
    const screen = render(<RecentApplicationsCard applications={[]} />);
    expect(screen.getByText('Belum ada lamaran')).toBeTruthy();
  });
});
