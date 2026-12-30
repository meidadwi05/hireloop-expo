import AsyncStorage from '@react-native-async-storage/async-storage';
import {saveOnboardingDraft} from '../onboarding.storage';
import {createEmptyOnboardingDraft} from '../onboarding.types';

jest.mock('@react-native-async-storage/async-storage', () => ({setItem: jest.fn()}));

it('never stores a pending photo or its URI in the local draft', async () => {
  const input = {uri: 'file:///private-photo.jpg', name: 'ktp.jpg', mimeType: 'image/jpeg'};
  await saveOnboardingDraft(1, 2, {...createEmptyOnboardingDraft(), previewKtp: {input, nik: '1234567890123456'}});
  const json = jest.mocked(AsyncStorage.setItem).mock.calls[0][1];
  expect(json).not.toContain(input.uri);
  expect(JSON.parse(json).step).toBe(1);
  expect(JSON.parse(json).draft.previewKtp).toBeUndefined();
});
