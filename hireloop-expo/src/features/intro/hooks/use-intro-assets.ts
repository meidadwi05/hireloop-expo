import {Asset} from 'expo-asset';
import {useEffect, useState} from 'react';

import {
  INTRO_BACKGROUND_ASSETS,
  INTRO_CRITICAL_ASSETS,
  REGISTRATION_ONBOARDING_ASSETS,
} from '../intro.assets';

async function preload(sources: readonly number[]) {
  await Asset.loadAsync([...sources]);
}

export function useIntroAssetPreload() {
  const [criticalReady, setCriticalReady] = useState(false);

  useEffect(() => {
    let active = true;

    void preload(INTRO_CRITICAL_ASSETS)
      .catch(() => undefined)
      .finally(() => {
        if (active) setCriticalReady(true);
      });

    void preload(INTRO_BACKGROUND_ASSETS).catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  return criticalReady;
}

export function useRegistrationOnboardingAssetPreload() {
  useEffect(() => {
    void preload(REGISTRATION_ONBOARDING_ASSETS).catch(() => undefined);
  }, []);
}
