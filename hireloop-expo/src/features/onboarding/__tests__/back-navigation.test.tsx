import {fireEvent, render} from '@testing-library/react-native';
import React from 'react';

import {OnboardingScreen} from '../OnboardingScreen';

const mockLogout = jest.fn().mockResolvedValue(undefined);
jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('expo-router', () => ({router: {}}));
jest.mock('../../auth/auth-provider', () => ({useAuth: () => ({logout: mockLogout})}));
jest.mock('../../intro/hooks/use-intro-assets', () => ({useRegistrationOnboardingAssetPreload: jest.fn()}));
jest.mock('../hooks/use-onboarding', () => ({useOnboarding: () => ({
  current: {isLoading: true}, majors: {}, skills: {}, experiences: {},
})}));
jest.mock('../components/PersonalDataStep', () => ({PersonalDataStep: () => null}));
jest.mock('../components/WorkExperienceStep', () => ({WorkExperienceStep: () => null}));

it('memungkinkan batal sebelum keluar dari langkah pertama ke login', () => {
  const screen = render(<OnboardingScreen />);
  fireEvent.press(screen.getByLabelText('Kembali'));
  fireEvent.press(screen.getByText('Batal'));
  expect(mockLogout).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Kembali'));
  fireEvent.press(screen.getByText('Lanjutkan'));
  expect(mockLogout).toHaveBeenCalledTimes(1);
});
