import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'hireloop:pending-job-route';
const JOB_ROUTE_PATTERN = /^\/jobs\/(job-posting|project-lowongan)\/([1-9]\d*)\/?$/;

export function normalizePendingJobRoute(value: string | null | undefined): string | null {
  if (!value) return null;
  const path = value.split('?')[0]?.split('#')[0] ?? '';
  const match = JOB_ROUTE_PATTERN.exec(path);
  if (!match) return null;
  return `/jobs/${match[1]}/${match[2]}`;
}

export async function savePendingJobRoute(value: string): Promise<void> {
  const route = normalizePendingJobRoute(value);
  if (route) await AsyncStorage.setItem(STORAGE_KEY, route);
}

export async function consumePendingJobRoute(): Promise<string | null> {
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  await AsyncStorage.removeItem(STORAGE_KEY);
  return normalizePendingJobRoute(stored);
}
