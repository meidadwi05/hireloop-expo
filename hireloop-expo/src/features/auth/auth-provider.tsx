import {Alert, Button, Text, View} from 'react-native';
import {useQueryClient} from '@tanstack/react-query';
import React, {createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState} from 'react';

import {tokenStorage} from '../../api/tokenStorage';
import {subscribeUnauthorized} from '../../core/api/http-client';
import {authApi} from './api/auth.api';
import {completeGoogleLogin as completeGoogleSession, startGoogleLogin} from './google-auth.service';
import type {CandidateUser, LoginInput} from './auth.types';
import {
  clearLocalPushToken,
  clearStoredPushToken,
  offerRecruitmentPushPermission,
  registerPushNotifications,
  revokePushNotifications,
} from '../notifications/push-notifications';

export type AuthStatus = 'loading' | 'authenticating' | 'authenticated' | 'unauthenticated';

type AuthContextValue = {
  status: AuthStatus;
  user: CandidateUser | null;
  login: (input: LoginInput) => Promise<void>;
  loginWithGoogle: (remember: boolean) => Promise<boolean>;
  completeGoogleLogin: (code: string) => Promise<void>;
  finishPasswordChange: () => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<CandidateUser | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: PropsWithChildren) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<CandidateUser | null>(null);
  const [retry, setRetry] = useState(false);
  const authenticatedUserId = user?.id;
  const pushReady = user?.onboarding_finished === true;

  const clearSession = useCallback(() => {
    setRetry(false);
    clearLocalPushToken();
    setUser(null);
    setStatus('unauthenticated');
    queryClient.clear();
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    try {
      if (!(await tokenStorage.get())) {
        clearSession();
        return null;
      }
      const nextUser = await authApi.getCurrentUser();
      if (!nextUser.roles.includes('user')) {
        await tokenStorage.remove();
        clearSession();
        return null;
      }
      setRetry(false);
      setUser(nextUser);
      setStatus('authenticated');
      return nextUser;
    } catch {
      // The interceptor handles rejected tokens. Keep transient failures retryable.
      setRetry(true);
      return null;
    }
  }, [clearSession]);

  useEffect(() => {
    void Promise.resolve().then(refreshUser);
    return subscribeUnauthorized(replaced => {
      clearSession();
      Alert.alert('Sesi berakhir', replaced
        ? 'Akun Anda masuk di perangkat mobile lain. Silakan masuk kembali.'
        : 'Silakan masuk kembali untuk melanjutkan.');
    });
  }, [clearSession, refreshUser]);

  useEffect(() => {
    if (status !== 'authenticated' || !authenticatedUserId || !pushReady) return undefined;

    let disposed = false;
    let unsubscribe: () => void = () => undefined;
    void registerPushNotifications()
      .then(cleanup => {
        if (disposed) cleanup();
        else {
          unsubscribe = cleanup;
          void offerRecruitmentPushPermission().catch(error => {
            console.warn('[PushNotifications] Permission offer failed.', error);
          });
        }
      })
      .catch(error => console.warn('[PushNotifications] Initialization failed.', error));

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, [authenticatedUserId, pushReady, status]);

  const login = useCallback(async (input: LoginInput) => {
    setStatus('authenticating');
    try {
      const nextUser = await authApi.login(input);
      setUser(nextUser);
      setStatus('authenticated');
    } catch (error) {
      setUser(null);
      setStatus('unauthenticated');
      throw error;
    }
  }, []);

  const completeGoogleLogin = useCallback(async (code: string) => {
    setStatus('authenticating');
    try {
      const nextUser = await completeGoogleSession(code);
      setUser(nextUser);
      setStatus('authenticated');
    } catch (error) {
      setUser(null);
      setStatus('unauthenticated');
      throw error;
    }
  }, []);

  const loginWithGoogle = useCallback(async (remember: boolean) => {
    setStatus('authenticating');
    try {
      const result = await startGoogleLogin(remember);
      if (result.status === 'redirecting') return false;
      if (result.status === 'cancelled') {
        setStatus('unauthenticated');
        return false;
      }

      const nextUser = await completeGoogleSession(result.code);
      setUser(nextUser);
      setStatus('authenticated');
      return true;
    } catch (error) {
      setUser(null);
      setStatus('unauthenticated');
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    await revokePushNotifications().catch(clearLocalPushToken);
    await authApi.logout().catch(() => tokenStorage.remove());
    clearSession();
  }, [clearSession]);

  const finishPasswordChange = useCallback(async () => {
    await Promise.all([
      tokenStorage.remove().catch(() => undefined),
      clearStoredPushToken().catch(clearLocalPushToken),
    ]);
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({status, user, login, loginWithGoogle, completeGoogleLogin, finishPasswordChange, logout, refreshUser}),
    [status, user, login, loginWithGoogle, completeGoogleLogin, finishPasswordChange, logout, refreshUser],
  );
  if (retry && status === 'loading') {
    return (
      <View style={{flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: '#fff'}}>
        <Text>Sesi belum dapat diperiksa. Periksa koneksi internet Anda.</Text>
        <Button title="Coba lagi" onPress={() => {
          setRetry(false);
          void refreshUser();
        }} />
      </View>
    );
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  return context;
}
