import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import {Alert, AppState, Linking, Platform} from 'react-native';

import {toAppApiError} from '../../core/api/api-error';
import {notificationsApi} from './api/notifications.api';
import type {CandidateNotification, CandidateNotificationMeta, NotificationLevel, RecruitmentPushStatus} from './notifications.types';

export type PushNotificationCleanup = () => void;

const TOKEN_STORAGE_KEY = 'hireloop.native-push-token';
const PERMISSION_OFFER_KEY = 'hireloop.native-push-permission-offered';
const RECRUITMENT_CHANNEL = 'recruitment-interview';
const RECRUITMENT_CATEGORY = 'candidate-recruitment';
const LEGACY_INTERVIEW_CATEGORY = 'recruitment-interview';
let syncForSession: (() => Promise<void>) | undefined;
let registration: Promise<void> | undefined;
let offeringPermission = false;
let pushStatus: RecruitmentPushStatus = 'unsupported';
const statusListeners = new Set<() => void>();

Notifications.setNotificationHandler({
  handleNotification: async notification => ({
    shouldPlaySound: false,
    shouldSetBadge: true,
    shouldShowBanner: !isRecruitmentPushData(notification.request.content.data),
    shouldShowList: true,
  }),
});

function isRecruitmentPushData(data: Record<string, unknown> | undefined): boolean {
  const category = data?.native_category;
  return category === RECRUITMENT_CATEGORY || category === LEGACY_INTERVIEW_CATEGORY;
}

function asLevel(value: unknown): NotificationLevel {
  return value === 'success' || value === 'warning' || value === 'error' ? value : 'info';
}

export function notificationFromPush(notification: Notifications.Notification): CandidateNotification {
  const request = notification.request;
  const data = (request.content.data ?? {}) as CandidateNotificationMeta;
  return {
    id: typeof data.notification_id === 'string' ? data.notification_id : request.identifier,
    type: typeof data.type === 'string' ? data.type : 'system',
    level: asLevel(data.level),
    title: request.content.title || (typeof data.title === 'string' ? data.title : 'HireLoop'),
    body: request.content.body || (typeof data.body === 'string' ? data.body : 'Ada pembaruan untuk akun Anda.'),
    isRead: false,
    createdAt: new Date().toISOString(),
    meta: data,
  };
}

function supportsPush(): boolean {
  return Device.isDevice && Constants.appOwnership !== 'expo' && Platform.OS !== 'web';
}

export function getRecruitmentPushStatus(): RecruitmentPushStatus {
  return pushStatus;
}

export function subscribeToRecruitmentPushStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => {statusListeners.delete(listener);};
}

function setPushStatus(status: RecruitmentPushStatus): void {
  if (pushStatus === status) return;
  pushStatus = status;
  statusListeners.forEach(listener => listener());
}

export async function enableRecruitmentPush(): Promise<void> {
  if (!supportsPush() || !syncForSession) return;
  const session = syncForSession;
  try {
    await prepareRecruitmentChannel();
    const current = await Notifications.getPermissionsAsync();
    if (syncForSession !== session) return;
    if (!current.granted && !current.canAskAgain) {
      await Linking.openSettings();
      return;
    }
    const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
    if (syncForSession !== session) return;
    if (!permission.granted) {
      setPushStatus('permission-required');
      return;
    }
    await registration;
    if (getRecruitmentPushStatus() !== 'registered') await session();
  } catch (error) {
    console.warn('[PushNotifications] Failed to enable recruitment notifications.', error);
    if (syncForSession === session) setPushStatus('permission-error');
  }
}

async function prepareRecruitmentChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(RECRUITMENT_CHANNEL, {
      importance: Notifications.AndroidImportance.HIGH,
      name: 'Pembaruan Rekrutmen',
      sound: 'default',
    });
  }
}

async function retryOnce<T>(
  operation: () => Promise<T>,
  isTransient: (error: unknown) => boolean,
  isActive: () => boolean,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isActive() || !isTransient(error)) throw error;
    await new Promise<void>(resolve => setTimeout(resolve, 1500));
    if (!isActive()) throw error;
    return operation();
  }
}

async function syncToken(isActive: () => boolean): Promise<void> {
  let failure: RecruitmentPushStatus = 'permission-error';
  try {
    await prepareRecruitmentChannel();
    const permission = await Notifications.getPermissionsAsync();
    if (!isActive()) return;
    if (!permission.granted) {
      setPushStatus('permission-required');
      return;
    }

    setPushStatus('registering');
    failure = 'token-error';
    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (typeof projectId !== 'string' || !projectId) {
      console.warn('[PushNotifications] EAS projectId is unavailable.');
      setPushStatus(failure);
      return;
    }
    const {data: token} = await retryOnce(
      () => Notifications.getExpoPushTokenAsync({projectId}),
      error => (error as {code?: string} | null)?.code === 'ERR_NOTIFICATIONS_NETWORK_ERROR',
      isActive,
    );
    const previousToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    if (!isActive()) return;

    failure = 'server-error';
    await retryOnce(
      () => notificationsApi.registerDeviceToken(token, previousToken ?? undefined),
      error => {
        const {status} = toAppApiError(error);
        return status === null || status === 429 || status >= 500;
      },
      isActive,
    );
    await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
    if (isActive()) setPushStatus('registered');
  } catch (error) {
    console.warn(`[PushNotifications] Registration failed at ${failure}.`, error);
    if (isActive()) setPushStatus(failure);
  }
}

export async function registerPushNotifications(): Promise<PushNotificationCleanup> {
  if (!supportsPush()) return () => undefined;
  const sync = async () => {
    if (syncForSession !== sync) return;
    if (registration) return registration;
    registration = syncToken(() => syncForSession === sync)
      .finally(() => {registration = undefined;});
    return registration;
  };
  syncForSession = sync;
  setPushStatus('checking');
  const appState = AppState.addEventListener('change', state => {
    if (state === 'active') void sync();
  });
  const tokenListener = Notifications.addPushTokenListener(sync);
  void Promise.resolve(registration).then(sync);
  return () => {
    if (syncForSession === sync) clearLocalPushToken();
    appState.remove();
    tokenListener.remove();
  };
}

export async function offerRecruitmentPushPermission(): Promise<void> {
  if (!supportsPush() || offeringPermission) return;
  offeringPermission = true;
  const session = syncForSession;
  try {
    await prepareRecruitmentChannel();
    const permission = await Notifications.getPermissionsAsync();
    if (permission.granted || !permission.canAskAgain
        || await AsyncStorage.getItem(PERMISSION_OFFER_KEY)) return;
    if (!session || syncForSession !== session) return;
    await AsyncStorage.setItem(PERMISSION_OFFER_KEY, '1');
    Alert.alert(
      'Aktifkan notifikasi rekrutmen?',
      'HireLoop dapat memberi tahu Anda saat status lamaran, jadwal seleksi, atau hasil rekrutmen diperbarui.',
      [
        {text: 'Nanti', style: 'cancel'},
        {text: 'Aktifkan', onPress: () => {
          if (syncForSession === session) void enableRecruitmentPush();
        }},
      ],
    );
  } finally {
    offeringPermission = false;
  }
}

export async function revokePushNotifications(): Promise<void> {
  clearLocalPushToken();
  await registration;
  const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
  if (supportsPush()) {
    Notifications.clearLastNotificationResponse();
    void Notifications.dismissAllNotificationsAsync().catch(() => undefined);
  }
  if (!token) return;
  await notificationsApi.revokeDeviceToken(token);
  await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
}

export async function clearStoredPushToken(): Promise<void> {
  clearLocalPushToken();
  await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
  if (supportsPush()) {
    Notifications.clearLastNotificationResponse();
    await Notifications.dismissAllNotificationsAsync().catch(() => undefined);
  }
}

export function clearLocalPushToken(): void {
  syncForSession = undefined;
  setPushStatus('unsupported');
}

/** @deprecated Compatibility aliases for callers shipped before recruitment push was generalized. */
export const enableInterviewPush = enableRecruitmentPush;
export const getInterviewPushStatus = getRecruitmentPushStatus;
export const offerInterviewPushPermission = offerRecruitmentPushPermission;
export const subscribeToInterviewPushStatus = subscribeToRecruitmentPushStatus;
