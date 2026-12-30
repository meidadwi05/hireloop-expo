import {fireEvent, render, waitFor} from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';
import {StyleSheet} from 'react-native';

import {PersonalDataStep} from '../components/PersonalDataStep';
import {createEmptyOnboardingDraft} from '../onboarding.types';

jest.mock('../components/AddressFields', () => {
  const ReactModule = jest.requireActual<typeof import('react')>('react');
  const {Text, View} = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    AddressFields: ({label, afterAddressLine}: {label: string; afterAddressLine?: React.ReactNode}) => ReactModule.createElement(
      View,
      {testID: `address-fields-${label}`},
      ReactModule.createElement(Text, null, label),
      afterAddressLine,
    ),
  };
});

jest.mock('@expo/vector-icons/Ionicons', () => () => null);

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('../api/onboarding.api', () => ({
  onboardingApi: {
    uploadKtp: jest.fn(),
    uploadAvatar: jest.fn(),
    checkNik: jest.fn().mockResolvedValue({available: true, status: 'fresh', message: 'NIK tersedia.'}),
  },
}));

jest.mock('../ktp-ocr', () => ({
  resolveKtpAddress: jest.fn(),
}));

describe('card upload identitas onboarding', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValue({granted: true});
    (ImagePicker.launchCameraAsync as jest.Mock).mockResolvedValue({canceled: true, assets: null});
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({canceled: true, assets: null});
  });

  it('menampilkan card KTP dan foto profil sebelum informasi pribadi', () => {
    const dispatch = jest.fn();
    const screen = render(
      <PersonalDataStep
        draft={createEmptyOnboardingDraft('Andi Permana')}
        dispatch={dispatch}
        majorOptions={[]}
        onNext={jest.fn()}
        runAction={jest.fn()}
      />,
    );

    expect(screen.getByTestId('identity-upload-cards')).toBeTruthy();
    expect(screen.getByTestId('ktp-upload-card')).toBeTruthy();
    expect(screen.getByText('Foto KTP')).toBeTruthy();
    expect(screen.getByText('Ambil Foto KTP')).toBeTruthy();
    expect(screen.getByTestId('ktp-photo-trigger')).toBeTruthy();
    expect(screen.getByTestId('profile-photo-card')).toBeTruthy();
    expect(screen.getByText('Foto Profil')).toBeTruthy();
    expect(screen.getByText('Ambil Foto Profil')).toBeTruthy();
    expect(screen.getByText('Isi data diri otomatis dari foto KTP')).toBeTruthy();
    expect(screen.getByText('Pas foto akan digunakan pada profil Anda. Harap menggunakan background polos dengan baju formal.')).toBeTruthy();
    expect(screen.getAllByText('JPG, JPEG, PNG, atau WebP · maksimal 7 MB')).toHaveLength(2);
    expect(screen.getByTestId('avatar-photo-trigger')).toBeTruthy();
    expect(screen.queryByText('Pilih dari Galeri')).toBeNull();
    expect(screen.getByTestId('personal-information-card')).toBeTruthy();
  });

  it.each([
    {ktpPath: 'ktp/saved.jpg', ktpUrl: '', stored: false},
    {ktpPath: '', ktpUrl: 'https://example.test/ktp.jpg', stored: false},
    {ktpPath: '', ktpUrl: '', stored: true},
  ])('mengunci KTP tersimpan tanpa mengunci foto profil %#', ({ktpPath, ktpUrl, stored}) => {
    const screen = render(
      <PersonalDataStep
        storedKtp={stored}
        draft={{...createEmptyOnboardingDraft('Andi'), ktpPath, ktpUrl}}
        dispatch={jest.fn()} majorOptions={[]} onNext={jest.fn()} runAction={jest.fn()}
      />,
    );
    expect(screen.getByText('Foto KTP tidak dapat diubah.')).toBeTruthy();
    expect(screen.queryByTestId('ktp-photo-trigger')).toBeNull();
    expect(screen.queryByTestId('ktp-camera-trigger')).toBeNull();
    expect(screen.getByTestId('avatar-photo-trigger')).toBeTruthy();
  });

  it('allows removing an unsaved preview and leaves the camera available', () => {
    const dispatch = jest.fn();
    const input = {uri: 'file:///ktp.jpg', name: 'ktp.jpg', mimeType: 'image/jpeg'};
    const nik = '1234567890123456';
    const screen = render(<PersonalDataStep
      draft={{...createEmptyOnboardingDraft('Andi'), nik, previewKtp: {input, nik}}}
      dispatch={dispatch} majorOptions={[]} onNext={jest.fn()} runAction={jest.fn()}
    />);
    expect(screen.getByTestId('ktp-camera-trigger')).toBeTruthy();
    expect(screen.getByLabelText('Pratinjau KTP')).toBeTruthy();
    fireEvent.press(screen.getByText('Hapus pratinjau'));
    expect(dispatch).toHaveBeenCalledWith({type: 'set-field', field: 'previewKtp', value: undefined});
    expect(dispatch).toHaveBeenCalledWith({type: 'set-field', field: 'nik', value: ''});
  });

  it('membuka galeri ketika ikon KTP ditekan', async () => {
    const screen = render(
      <PersonalDataStep
        draft={createEmptyOnboardingDraft('Andi Permana')}
        dispatch={jest.fn()}
        majorOptions={[]}
        onNext={jest.fn()}
        runAction={jest.fn()}
      />,
    );

    fireEvent.press(screen.getByTestId('ktp-photo-trigger'));

    await waitFor(() => expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1));
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  });

  it('membuka galeri ketika ikon foto profil ditekan', async () => {
    const screen = render(
      <PersonalDataStep
        draft={createEmptyOnboardingDraft('Andi Permana')}
        dispatch={jest.fn()}
        majorOptions={[]}
        onNext={jest.fn()}
        runAction={jest.fn()}
      />,
    );

    fireEvent.press(screen.getByTestId('avatar-photo-trigger'));

    await waitFor(() => expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1));
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  });

  it('tetap membuka kamera ketika tombol ambil foto KTP dan profil ditekan', async () => {
    const screen = render(
      <PersonalDataStep
        draft={createEmptyOnboardingDraft('Andi Permana')}
        dispatch={jest.fn()}
        majorOptions={[]}
        onNext={jest.fn()}
        runAction={jest.fn()}
      />,
    );

    fireEvent.press(screen.getByTestId('ktp-camera-trigger'));

    await waitFor(() => expect(ImagePicker.launchCameraAsync).toHaveBeenCalledTimes(1));
    expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId('avatar-camera-trigger'));

    await waitFor(() => expect(ImagePicker.launchCameraAsync).toHaveBeenCalledTimes(2));
    expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(2);
    expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
  });

  it('menampilkan NIK opsional sebagai field lokal 16 digit', () => {
    const dispatch = jest.fn();
    const screen = render(
      <PersonalDataStep
        draft={createEmptyOnboardingDraft('Andi Permana')}
        dispatch={dispatch}
        majorOptions={[]}
        onNext={jest.fn()}
        runAction={jest.fn()}
      />,
    );

    const nikInput = screen.getByLabelText('Nomor Induk Kependudukan (NIK)');
    fireEvent.changeText(nikInput, '3275-0101-0190-0001-extra');

    expect(dispatch).toHaveBeenCalledWith({type: 'set-field', field: 'nik', value: '3275010101900001'});
  });

  it('mengurangi radius card dan menempatkan checkbox di slot alamat domisili', () => {
    const screen = render(
      <PersonalDataStep
        draft={createEmptyOnboardingDraft('Andi Permana')}
        dispatch={jest.fn()}
        majorOptions={[]}
        onNext={jest.fn()}
        runAction={jest.fn()}
      />,
    );

    const cardStyle = StyleSheet.flatten(screen.getByTestId('personal-information-card').props.style);
    expect(cardStyle.borderRadius).toBe(22);
    expect(screen.getByTestId('same-address-after-domicile')).toBeTruthy();
    expect(screen.getByTestId('address-fields-Alamat Domisili').findByProps({testID: 'same-address-after-domicile'})).toBeTruthy();
  });
});

it('hides only KTP controls when the candidate has no KTP', () => {
  const screen = render(<PersonalDataStep draft={createEmptyOnboardingDraft('Andi')} dispatch={jest.fn()}
    majorOptions={[]} onNext={jest.fn()} runAction={jest.fn()} />);
  fireEvent.press(screen.getByText('Tidak memiliki KTP'));
  expect(screen.queryByTestId('ktp-photo-trigger')).toBeNull();
  expect(screen.getByTestId('avatar-photo-trigger')).toBeTruthy();
  expect(screen.getByLabelText('Nomor Induk Kependudukan (NIK)')).toBeTruthy();
  fireEvent.press(screen.getByText('Tidak memiliki KTP'));
  expect(screen.getByTestId('ktp-photo-trigger')).toBeTruthy();
});
