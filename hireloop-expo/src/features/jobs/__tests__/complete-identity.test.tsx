import {fireEvent, render} from '@testing-library/react-native';
import React from 'react';
import {onboardingApi} from '../../onboarding/api/onboarding.api';
import {profileApi} from '../../profile/api/profile.api';
import {CompleteIdentityModal} from '../components/CompleteIdentityModal';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../../profile/api/profile.api', () => ({profileApi: {get: async () => ({nik: '', avatarUrl: 'https://example.test/profile.jpg'}), completeIdentity: jest.fn()}}));
jest.mock('../../onboarding/api/onboarding.api', () => ({onboardingApi: {uploadKtp: jest.fn()}}));
jest.mock('../../profile/components/PhotoField', () => {
  const {Text} = jest.requireActual<typeof import('react-native')>('react-native');
  return {PhotoField: ({avatar, onChange}: {avatar?: boolean; onChange: (file: unknown) => void}) =>
    avatar ? null : <Text onPress={() => onChange({uri: 'file:///ktp.jpg', name: 'ktp.jpg', mimeType: 'image/jpeg'})}>Pilih KTP</Text>};
});

it('rejects an unreadable image and blocks saving even when NIK is already stored', async () => {
  jest.mocked(onboardingApi.uploadKtp).mockResolvedValueOnce({extracted: {}, path: '', url: ''});
  const screen = render(<CompleteIdentityModal visible onClose={jest.fn()} onSaved={jest.fn()}
    identity={{nik: false, ktp: true, avatar: false, requireNik: true, requireKtp: true}} />);
  fireEvent.press(screen.getByText('Pilih KTP'));
  expect(await screen.findByText(/Foto KTP tidak valid/)).toBeTruthy();
  expect(screen.getByRole('button', {name: 'Simpan dan Lanjutkan', disabled: true})).toBeTruthy();
  expect(profileApi.completeIdentity).not.toHaveBeenCalled();
});

it('previews OCR and fills the required NIK without submitting the application', async () => {
  const onClose = jest.fn();
  const nik = '1234567890123456';
  jest.mocked(onboardingApi.uploadKtp).mockResolvedValueOnce({extracted: {nik}, path: '', url: ''});
  const screen = render(<CompleteIdentityModal visible onClose={onClose} onSaved={jest.fn()}
    identity={{nik: true, ktp: true, avatar: false, requireNik: true, requireKtp: true}} />);
  fireEvent.press(screen.getByText('Pilih KTP'));
  expect(await screen.findByDisplayValue(nik)).toBeTruthy();
  expect(screen.getByText('KTP berhasil dibaca')).toBeTruthy();
  expect(screen.getByText('Belum disimpan')).toBeTruthy();
  fireEvent.press(screen.getByText('Batal'));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Tetap Lanjutkan Edit'));
  expect(screen.getByDisplayValue(nik)).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Tutup'));
  fireEvent.press(screen.getByText('Hapus Perubahan'));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onboardingApi.uploadKtp).toHaveBeenCalledWith(expect.objectContaining({name: 'ktp.jpg'}), 'preview');
  expect(profileApi.completeIdentity).not.toHaveBeenCalled();
});
