process.env.EXPO_PUBLIC_API_URL ??= 'https://example.test/api';

jest.mock(
  '@react-native-async-storage/async-storage',
  () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-asset', () => ({
  Asset: {loadAsync: jest.fn().mockResolvedValue([])},
}));
