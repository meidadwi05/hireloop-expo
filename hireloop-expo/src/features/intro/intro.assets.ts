export const INTRO_ASSETS = {
  logo: require('../../assets/HireLoopLogo.png') as number,
  discover: require('../../assets/Onboarding1.jpg') as number,
  tracking: require('../../assets/Onboarding2.png') as number,
  multiApply: require('../../assets/Onboarding3.jpg') as number,
  recommendation: require('../../assets/Onboarding4.jpg') as number,
  registrationPersonal: require('../../assets/register_onboarding.jpg') as number,
  registrationExperience: require('../../assets/onboarding_experience.jpg') as number,
} as const;

export const INTRO_CRITICAL_ASSETS = [INTRO_ASSETS.logo, INTRO_ASSETS.discover] as const;

export const INTRO_BACKGROUND_ASSETS = [
  INTRO_ASSETS.tracking,
  INTRO_ASSETS.multiApply,
  INTRO_ASSETS.recommendation,
  INTRO_ASSETS.registrationPersonal,
  INTRO_ASSETS.registrationExperience,
] as const;

export const REGISTRATION_ONBOARDING_ASSETS = [
  INTRO_ASSETS.registrationPersonal,
  INTRO_ASSETS.registrationExperience,
] as const;
