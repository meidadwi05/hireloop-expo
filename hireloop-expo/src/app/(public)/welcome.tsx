import {router} from 'expo-router';
import React, {useCallback, useEffect, useState} from 'react';

import {OnboardingPager} from '../../features/intro/components/OnboardingPager';
import {
  OnboardingSplash,
  ONBOARDING_SPLASH_MAX_WAIT_MS,
  ONBOARDING_SPLASH_MIN_WAIT_MS,
} from '../../features/intro/components/OnboardingSplash';
import {useIntroAssetPreload} from '../../features/intro/hooks/use-intro-assets';
import {INTRO_SLIDES} from '../../features/intro/intro.data';
import type {WelcomePhase} from '../../features/intro/intro.types';

export default function WelcomeRoute() {
  const [phase, setPhase] = useState<WelcomePhase>('splash');
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [maximumElapsed, setMaximumElapsed] = useState(false);
  const criticalAssetsReady = useIntroAssetPreload();

  useEffect(() => {
    if (phase !== 'splash') return;
    const minimumTimer = setTimeout(() => setMinimumElapsed(true), ONBOARDING_SPLASH_MIN_WAIT_MS);
    const maximumTimer = setTimeout(() => setMaximumElapsed(true), ONBOARDING_SPLASH_MAX_WAIT_MS);
    return () => {
      clearTimeout(minimumTimer);
      clearTimeout(maximumTimer);
    };
  }, [phase]);

  const finishSplash = useCallback(() => setPhase('slides'), []);
  const finishing = minimumElapsed && (criticalAssetsReady || maximumElapsed);

  if (phase === 'splash') return <OnboardingSplash finishing={finishing} onFinished={finishSplash} />;

  return <OnboardingPager onFinish={() => router.replace('/(public)/login')} slides={INTRO_SLIDES} />;
}
