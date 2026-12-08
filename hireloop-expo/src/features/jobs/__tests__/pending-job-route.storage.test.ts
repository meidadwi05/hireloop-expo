import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  consumePendingJobRoute,
  normalizePendingJobRoute,
  savePendingJobRoute,
} from '../pending-job-route.storage';

describe('pending job route storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('accepts only candidate job detail routes', () => {
    expect(normalizePendingJobRoute('/jobs/project-lowongan/42')).toBe('/jobs/project-lowongan/42');
    expect(normalizePendingJobRoute('/jobs/job-posting/8?from=share')).toBe('/jobs/job-posting/8');
    expect(normalizePendingJobRoute('/applications/project-lowongan/42')).toBeNull();
    expect(normalizePendingJobRoute('/jobs/unknown/42')).toBeNull();
  });

  it('consumes the stored route only once', async () => {
    await savePendingJobRoute('/jobs/project-lowongan/42');
    await expect(consumePendingJobRoute()).resolves.toBe('/jobs/project-lowongan/42');
    await expect(consumePendingJobRoute()).resolves.toBeNull();
  });
});
