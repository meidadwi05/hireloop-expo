import {httpClient} from '../../../core/api/http-client';
import {tokenStorage} from '../../../api/tokenStorage';
import {Platform} from 'react-native';
import {
  authMessageResponseSchema,
  currentUserResponseSchema,
  loginResponseSchema,
  verifyOtpResponseSchema,
} from '../auth.schemas';
import {AuthFlowError} from '../auth.errors';
import type {CandidateUser, LoginInput, RegisterInput, ResetPasswordInput} from '../auth.types';

export type AuthClientType = 'web' | 'mobile';

export function resolveAuthClientType(
  configuredType: string | undefined = process.env.EXPO_PUBLIC_AUTH_CLIENT_TYPE,
  platform: string = Platform.OS,
): AuthClientType {
  if (configuredType === 'web' || configuredType === 'mobile') {
    return configuredType;
  }

  return platform === 'web' ? 'web' : 'mobile';
}

export const AUTH_CLIENT_TYPE = resolveAuthClientType();

export function normalizeCandidateOnboarding(user: CandidateUser): CandidateUser {
  return {
    ...user,
    onboarding_finished: user.prod_candidate
      ? user.onboarding_finished
      : Boolean(user.profile_completed_at),
  };
}

async function getCurrentUser(): Promise<CandidateUser> {
  const response = await httpClient.get('/auth/me');
  const user = currentUserResponseSchema.parse(response.data).data;
  return normalizeCandidateOnboarding(user);
}

async function clearTokenSafely(): Promise<void> {
  await tokenStorage.remove().catch(() => undefined);
}

async function establishCandidateSession(token: string, persistent: boolean): Promise<CandidateUser> {
  try {
    await tokenStorage.set(token, persistent);
  } catch (error) {
    await clearTokenSafely();
    throw new AuthFlowError('token-storage', error);
  }

  try {
    const user = await getCurrentUser();
    if (!user.roles.includes('user')) {
      throw new AuthFlowError('candidate-role', new Error('Candidate role is missing.'));
    }
    return user;
  } catch (error) {
    if (!persistent || error instanceof AuthFlowError) await clearTokenSafely();
    throw error instanceof AuthFlowError ? error : new AuthFlowError('current-user', error);
  }
}

export const authApi = {
  async login(input: LoginInput): Promise<CandidateUser> {
    let session: ReturnType<typeof loginResponseSchema.parse>;

    try {
      const response = await httpClient.post('/login', {
        email: input.email.trim().toLowerCase(),
        password: input.password,
        remember: input.remember,
        client_type: AUTH_CLIENT_TYPE,
      });
      session = loginResponseSchema.parse(response.data);
    } catch (error) {
      throw new AuthFlowError('login', error);
    }

    return establishCandidateSession(session.token, session.remember);
  },

  establishCandidateSession,

  getCurrentUser,

  async forgotPassword(email: string): Promise<void> {
    await httpClient.post('/forgot-password', {
      email: email.trim().toLowerCase(),
      client_type: 'mobile',
    });
  },

  async resetPassword(input: ResetPasswordInput): Promise<string | undefined> {
    const response = await httpClient.post('/reset-password', {
      email: input.email.trim().toLowerCase(),
      token: input.token,
      password: input.password,
      password_confirmation: input.passwordConfirmation,
    });
    return authMessageResponseSchema.parse(response.data).message;
  },

  async register(input: RegisterInput): Promise<string | undefined> {
    const response = await httpClient.post('/register', {
      first_name: input.firstName.trim(),
      last_name: input.lastName.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
      password_confirmation: input.passwordConfirmation,
    });
    return authMessageResponseSchema.parse(response.data).message;
  },

  async verifyRegistrationOtp(email: string, code: string): Promise<void> {
    const response = await httpClient.post('/verify-otp', {
      email: email.trim().toLowerCase(),
      code: code.trim(),
      remember: false,
      client_type: AUTH_CLIENT_TYPE,
    });
    const result = verifyOtpResponseSchema.parse(response.data);
    await tokenStorage.set(result.token, result.remember);
  },

  async resendRegistrationOtp(email: string): Promise<string | undefined> {
    const response = await httpClient.post('/resend-otp', {email: email.trim().toLowerCase()});
    return authMessageResponseSchema.parse(response.data).message;
  },

  async logout(): Promise<void> {
    try {
      await httpClient.post('/logout');
    } finally {
      await tokenStorage.remove();
    }
  },
};
