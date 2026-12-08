import {Redirect, Stack, router, usePathname} from 'expo-router';
import React, {useEffect} from 'react';

import {useAuth} from '../../features/auth/auth-provider';
import {SavedJobsProvider} from '../../features/jobs/saved-jobs-provider';
import {consumePendingJobRoute, normalizePendingJobRoute, savePendingJobRoute} from '../../features/jobs/pending-job-route.storage';
import {RecruitmentPushBanner} from '../../features/notifications/components/RecruitmentPushBanner';
import {FullScreenLoader} from '../../shared/components/FullScreenLoader';

export default function CandidateLayout() {
  const {status, user} = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    if ((status === 'unauthenticated' || (user && !user.onboarding_finished)) && normalizePendingJobRoute(pathname)) {
      void savePendingJobRoute(pathname);
    }
  }, [pathname, status, user]);

  useEffect(() => {
    if (status !== 'authenticated' || !user?.onboarding_finished) return;
    void consumePendingJobRoute().then(pendingRoute => {
      if (pendingRoute && pendingRoute !== pathname) router.replace(pendingRoute as never);
    });
  }, [pathname, status, user]);

  if (status === 'loading' || status === 'authenticating') {
    return <FullScreenLoader label="Memuat akun kandidat..." />;
  }
  if (status === 'unauthenticated') return <Redirect href="/(public)/login" />;
  if (user && !user.onboarding_finished) return <Redirect href="/(onboarding)/onboarding" />;
  return (
    <SavedJobsProvider>
      <Stack screenOptions={{headerShown: false}} />
      {user && <RecruitmentPushBanner key={user.id} userId={String(user.id)} />}
    </SavedJobsProvider>
  );
}
