import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {Platform} from 'react-native';

const TOKEN_KEY = 'hireloop_candidate_token';
const INSTALL_KEY = 'hireloop_install_initialized';
let initialization: Promise<void> | undefined;

async function initializeKeychain() {
  if (Platform.OS !== 'ios') return;
  initialization ??= (async () => {
    if (await AsyncStorage.getItem(INSTALL_KEY)) return;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await AsyncStorage.setItem(INSTALL_KEY, '1');
  })().catch(error => {
    initialization = undefined;
    throw error;
  });
  await initialization;
}

let memoryToken: string | null = null;
let memoryPersistent: boolean | null = null;

function getWebStorage(): Storage | null {
  if (typeof globalThis.localStorage === 'undefined') {
    return null;
  }

  return globalThis.localStorage;
}

export const tokenStorage = {
  async get(): Promise<string | null> {
    await initializeKeychain();
    if (memoryToken) {
      return memoryToken;
    }

    const storedToken = Platform.OS === 'web'
      ? getWebStorage()?.getItem(TOKEN_KEY) ?? null
      : await SecureStore.getItemAsync(TOKEN_KEY);

    memoryToken = storedToken;
    memoryPersistent = storedToken !== null;
    return storedToken;
  },

  async set(token: string, persistent = true): Promise<void> {
    await initializeKeychain();
    memoryToken = token;
    memoryPersistent = persistent;

    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      if (persistent) {
        storage?.setItem(TOKEN_KEY, token);
      } else {
        storage?.removeItem(TOKEN_KEY);
      }
      return;
    }

    if (persistent) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  },

  async replace(token: string): Promise<void> {
    const persistent = memoryPersistent ?? Boolean(await this.get());
    await this.set(token, persistent);
  },

  async remove(): Promise<void> {
    memoryToken = null;
    memoryPersistent = null;

    if (Platform.OS === 'web') {
      getWebStorage()?.removeItem(TOKEN_KEY);
      return;
    }

    await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};
