import {fireEvent, render, waitFor} from '@testing-library/react-native';
import React from 'react';

import {authApi} from '../../auth/api/auth.api';
import {useAuth} from '../../auth/auth-provider';
import {useActionFeedback} from '../../../shared/components/ActionFeedbackProvider';
import {accountApi} from '../api/account.api';
import {ChangePasswordScreen} from '../screens/ChangePasswordScreen';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({router: {replace: (...args: unknown[]) => mockReplace(...args)}}));

jest.mock('../../auth/api/auth.api', () => ({authApi: {forgotPassword: jest.fn()}}));
jest.mock('../../auth/auth-provider', () => ({useAuth: jest.fn()}));
jest.mock('../api/account.api', () => ({accountApi: {changePassword: jest.fn()}}));
jest.mock('../../../shared/components/ActionFeedbackProvider', () => ({useActionFeedback: jest.fn()}));
jest.mock('../../profile/components/profile-ui', () => {
  const {Pressable, Text, View} = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ProfileCard: ({children}: React.PropsWithChildren) => <View>{children}</View>,
    ProfileHeader: ({title}: {title: string}) => <Text>{title}</Text>,
    ProfilePage: ({children}: React.PropsWithChildren) => <View>{children}</View>,
    PrimaryButton: ({disabled, label, onPress}: {disabled?: boolean; label: string; onPress: () => void}) => (
      <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
    profileColors: {background: '#F4F7FB', blue: '#0F62FE', card: '#FFFFFF', ink: '#101828', muted: '#667085', navy: '#06264F', red: '#D92D20'},
    profileFonts: {bold: 'System', medium: 'System', regular: 'System', semibold: 'System'},
  };
});

const finishPasswordChange = jest.fn();
const runAction = jest.fn();

function fillValidForm(screen: ReturnType<typeof render>) {
  fireEvent.changeText(screen.getByLabelText('Kata Sandi Saat Ini'), 'CurrentPassword1!');
  fireEvent.changeText(screen.getByLabelText('Kata Sandi Baru'), 'NewHireloop1!');
  fireEvent.changeText(screen.getByLabelText('Konfirmasi Kata Sandi Baru'), 'NewHireloop1!');
}

describe('ChangePasswordScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useAuth).mockReturnValue({
      finishPasswordChange,
      user: {email: 'candidate@example.com'},
    } as unknown as ReturnType<typeof useAuth>);
    jest.mocked(useActionFeedback).mockReturnValue({
      busy: false,
      closeStatus: jest.fn(),
      runAction,
    });
    runAction.mockImplementation(async options => {
      try {
        const data = await options.operation();
        await options.onSuccessExit?.(data);
        return {ok: true, data};
      } catch (error) {
        return {ok: false, error};
      }
    });
  });

  it('keeps save disabled until current, new, and confirmation passwords are valid', () => {
    const screen = render(<ChangePasswordScreen />);

    expect(screen.getByRole('button', {name: 'Simpan Perubahan'}).props.accessibilityState.disabled).toBe(true);
    fillValidForm(screen);
    expect(screen.getByRole('button', {name: 'Simpan Perubahan'}).props.accessibilityState.disabled).toBe(false);
  });

  it('submits the existing API contract and clears the local session after success', async () => {
    jest.mocked(accountApi.changePassword).mockResolvedValue();
    finishPasswordChange.mockResolvedValue(undefined);
    const screen = render(<ChangePasswordScreen />);
    fillValidForm(screen);

    fireEvent.press(screen.getByRole('button', {name: 'Simpan Perubahan'}));

    await waitFor(() => expect(accountApi.changePassword).toHaveBeenCalledWith({
      current_password: 'CurrentPassword1!',
      new_password: 'NewHireloop1!',
      new_password_confirmation: 'NewHireloop1!',
    }));
    expect(finishPasswordChange).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith('/(public)/login');
  });

  it('shows the backend current-password error on its field', async () => {
    jest.mocked(accountApi.changePassword).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 422,
        data: {
          message: 'Data tidak valid.',
          errors: {current_password: ['Password lama tidak sesuai']},
        },
      },
    });
    const screen = render(<ChangePasswordScreen />);
    fillValidForm(screen);

    fireEvent.press(screen.getByRole('button', {name: 'Simpan Perubahan'}));

    expect(await screen.findByText('Password lama tidak sesuai')).toBeTruthy();
    expect(finishPasswordChange).not.toHaveBeenCalled();
  });

  it('sends a mobile reset link to the authenticated user as a fallback', async () => {
    jest.mocked(authApi.forgotPassword).mockResolvedValue();
    const screen = render(<ChangePasswordScreen />);

    fireEvent.press(screen.getByRole('button', {name: 'Lupa kata sandi saat ini?'}));

    await waitFor(() => expect(authApi.forgotPassword).toHaveBeenCalledWith('candidate@example.com'));
    expect(accountApi.changePassword).not.toHaveBeenCalled();
  });
});
