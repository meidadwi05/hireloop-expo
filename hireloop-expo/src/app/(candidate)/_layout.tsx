import {Redirect, Stack} from 'expo-router';
import React from 'react';

import {useAuth} from '../../features/auth/auth-provider';
import {SavedJobsProvider} from '../../features/jobs/saved-jobs-provider';
import {RecruitmentPushBanner} from '../../features/notifications/components/RecruitmentPushBanner';
import {FullScreenLoader} from '../../shared/components/FullScreenLoader';

export default function CandidateLayout() {
  const {status, user} = useAuth();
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
