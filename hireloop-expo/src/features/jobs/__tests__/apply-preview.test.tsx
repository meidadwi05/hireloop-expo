import React from 'react';
import {fireEvent, render} from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import {CompleteIdentityModal} from '../components/CompleteIdentityModal';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-image-picker', () => ({launchImageLibraryAsync: jest.fn()}));
jest.mock('../../onboarding/api/onboarding.api', () => ({onboardingApi: {}}));
jest.mock('../../profile/api/profile.api', () => ({profileApi: {
  get: async () => ({avatarUrl: 'https://example.test/profile.jpg', nik: '1234567890123456'}),
}}));

it('previews the existing profile photo and restores it after cancelling a replacement', async () => {
  const screen = render(<CompleteIdentityModal visible hasNik onClose={jest.fn()} onSaved={jest.fn()}
    identity={{nik: false, ktp: true, avatar: false, requireNik: true, requireKtp: true}} />);
  expect(await screen.findByText('1234567890123456')).toBeTruthy();
  expect(screen.queryByLabelText('NIK')).toBeNull();
  const preview = () => screen.getByLabelText('Pratinjau foto profil').props.source.uri;
  expect(preview()).toBe('https://example.test/profile.jpg');
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
    canceled: false, assets: [{uri: 'file:///new.jpg', width: 100, height: 100, mimeType: 'image/jpeg'}],
  });
  fireEvent.press(screen.getByRole('button', {name: 'Pilih dari Galeri'}));
  const cancel = await screen.findByText('Batalkan pilihan');
  expect(preview()).toBe('file:///new.jpg');
  fireEvent.press(cancel);
  expect(preview()).toBe('https://example.test/profile.jpg');
});

it('does not allow a missing required photo to be skipped', () => {
  const screen = render(<CompleteIdentityModal visible onClose={jest.fn()} onSaved={jest.fn()}
    identity={{nik: true, ktp: false, avatar: true, requireNik: true, requireKtp: true}} />);
  expect(screen.getByRole('button', {name: 'Pilih dari Galeri', disabled: false})).toBeTruthy();
  expect(screen.queryByLabelText('Pratinjau foto profil')).toBeNull();
  expect(screen.queryByText('Upload KTP')).toBeNull();
  expect(screen.getByRole('button', {name: 'Simpan dan Lanjutkan', disabled: true})).toBeTruthy();
});
