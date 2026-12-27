import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type {AxiosAdapter} from 'axios';

import {httpClient, subscribeUnauthorized} from '../../../core/api/http-client';
import {tokenStorage} from '../../../api/tokenStorage';

jest.mock('react-native', () => ({Platform: {OS: 'ios'}}));
jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => items.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => {items.set(key, value);},
    deleteItemAsync: async (key: string) => {items.delete(key);},
  };
});

// Reload only the storage module to simulate losing the app's in-memory session.
function reopen() {
  let storage!: typeof tokenStorage;
  jest.isolateModules(() => {
    storage = jest.requireActual<typeof import('../../../api/tokenStorage')>('../../../api/tokenStorage').tokenStorage;
  });
  return storage;
}

beforeEach(async () => {
  await tokenStorage.remove();
  await AsyncStorage.setItem('hireloop_install_initialized', '1');
});

it.each([true, false])('preserves remember=%s through refresh and restart', async remember => {
  await tokenStorage.set('previous', true);
  await tokenStorage.set('session', remember);
  await tokenStorage.replace('new-token');
  expect(await tokenStorage.get()).toBe('new-token');
  expect(await reopen().get()).toBe(remember ? 'new-token' : null);
});

it('drops leftover iOS credentials on reinstall', async () => {
  await SecureStore.setItemAsync('hireloop_candidate_token', 'old');
  await AsyncStorage.clear();
  expect(await reopen().get()).toBeNull();
  expect(await SecureStore.getItemAsync('hireloop_candidate_token')).toBeNull();
});

function failingRequest(status: number, code?: string) {
  const adapter: AxiosAdapter = async config => {
    if (!status) throw new Error('offline');
    throw {config, response: {status, data: {code}}};
  };
  return httpClient.get('/auth/me', {adapter});
}

it.each([0, 500, 502, 503])('retains credentials on transient error %i', async status => {
  await tokenStorage.set('remembered', true);
  await expect(failingRequest(status)).rejects.toBeDefined();
  expect(await reopen().get()).toBe('remembered');
});

it.each(['SESSION_REPLACED', 'EXPIRED'])('clears credentials and reports %s', async code => {
  const notify = jest.fn();
  const unsubscribe = subscribeUnauthorized(notify);
  try {
    await tokenStorage.set('remembered', true);
    await expect(failingRequest(401, code)).rejects.toBeDefined();
    expect(notify).toHaveBeenCalledWith(code === 'SESSION_REPLACED');
    expect(await tokenStorage.get()).toBeNull();
    expect(await reopen().get()).toBeNull();
  } finally {
    unsubscribe();
  }
});
