import {httpClient} from '../../../core/api/http-client';
import {tokenStorage} from '../../../api/tokenStorage';
import {authApi, normalizeCandidateOnboarding, resolveAuthClientType} from '../api/auth.api';
import {googleAuthApi} from '../api/google-auth.api';
import {AuthFlowError} from '../auth.errors';
import type {CandidateUser} from '../auth.types';

jest.mock('../../../core/api/http-client', () => ({
  httpClient: {get: jest.fn(), post: jest.fn()},
}));

jest.mock('../../../api/tokenStorage', () => ({
  tokenStorage: {
    get: jest.fn(),
    set: jest.fn(),
    replace: jest.fn(),
    remove: jest.fn(),
  },
}));

const candidate: CandidateUser = {
  id: 1,
  full_name: 'Andi Kandidat',
  email: 'andi@example.com',
  avatar_url: null,
  cover_url: null,
  profile_completed_at: '2026-10-22T08:00:00.000000Z',
  is_verified: true,
  prod_candidate: false,
  onboarding_finished: true,
  role: 'user',
  roles: ['user'],
  job_applications: [],
};

describe('authApi', () => {
  const post = jest.mocked(httpClient.post);
  const get = jest.mocked(httpClient.get);
  const setToken = jest.mocked(tokenStorage.set);
  const removeToken = jest.mocked(tokenStorage.remove);

  beforeEach(() => {
    jest.clearAllMocks();
    setToken.mockResolvedValue();
    removeToken.mockResolvedValue();
  });

  it('stores the token, verifies /auth/me, and returns a candidate', async () => {
    post.mockResolvedValue({data: {success: true, remember: true, token: 'candidate-token'}});
    get.mockResolvedValue({data: {success: true, data: candidate}});

    await expect(authApi.login({
      email: ' ANDI@EXAMPLE.COM ',
      password: 'secret',
      remember: true,
    })).resolves.toMatchObject({email: 'andi@example.com', roles: ['user']});

    expect(post).toHaveBeenCalledWith('/login', {
      email: 'andi@example.com',
      password: 'secret',
      remember: true,
      client_type: 'mobile',
    });
    expect(setToken).toHaveBeenCalledWith('candidate-token', true);
    expect(get).toHaveBeenCalledWith('/auth/me');
    expect(removeToken).not.toHaveBeenCalled();
  });

  it.each([true, false])('sends remember=%s and respects a temporary server session', async remember => {
    post.mockResolvedValue({data: {success: true, token: 'temporary', remember: false}});
    get.mockResolvedValue({data: {success: true, data: candidate}});
    await authApi.login({email: 'andi@example.com', password: 'secret', remember});
    expect(post).toHaveBeenCalledWith('/login', expect.objectContaining({remember}));
    expect(setToken).toHaveBeenCalledWith('temporary', false);
  });

  it('forwards Google opt-in and reads the preference from the exchange', async () => {
    get.mockResolvedValue({data: {success: true, url: 'https://accounts.google.com'}});
    await googleAuthApi.getAuthorizationUrl('hireloop://callback', 'mobile', true);
    expect(get).toHaveBeenCalledWith('/google/mobile/redirect', {
      params: {return_url: 'hireloop://callback', client_type: 'mobile', remember: 1},
    });
    post.mockResolvedValue({data: {success: true, token: 'google', remember: false}});
    await expect(googleAuthApi.exchangeCode('code')).resolves.toMatchObject({remember: false});
  });

  it('clears local storage even if logout is offline', async () => {
    post.mockRejectedValueOnce(new Error('offline'));
    await expect(authApi.logout()).rejects.toThrow('offline');
    expect(removeToken).toHaveBeenCalledTimes(1);
  });

  it('normalizes a new professional candidate before routing after login', async () => {
    post.mockResolvedValue({data: {success: true, remember: true, token: 'candidate-token'}});
    get.mockResolvedValue({
      data: {
        success: true,
        data: {
          ...candidate,
          prod_candidate: false,
          profile_completed_at: null,
          onboarding_finished: true,
        },
      },
    });

    await expect(authApi.login({
      email: 'andi@example.com',
      password: 'secret',
      remember: true,
    })).resolves.toMatchObject({onboarding_finished: false});
  });

  it('identifies a failure from /login without storing a token', async () => {
    post.mockRejectedValue(new Error('invalid credentials'));

    await expect(authApi.login({
      email: 'andi@example.com',
      password: 'wrong',
      remember: true,
    })).rejects.toMatchObject({stage: 'login'} satisfies Partial<AuthFlowError>);
    expect(setToken).not.toHaveBeenCalled();
  });

  it('removes the token and identifies a failure from /auth/me', async () => {
    post.mockResolvedValue({data: {success: true, remember: false, token: 'candidate-token'}});
    get.mockRejectedValue(new Error('unauthenticated'));

    await expect(authApi.login({
      email: 'andi@example.com',
      password: 'secret',
      remember: false,
    })).rejects.toMatchObject({stage: 'current-user'} satisfies Partial<AuthFlowError>);
    expect(removeToken).toHaveBeenCalledTimes(1);
  });

  it('rejects an authenticated account without the candidate role', async () => {
    post.mockResolvedValue({data: {success: true, remember: true, token: 'candidate-token'}});
    get.mockResolvedValue({
      data: {success: true, data: {...candidate, role: 'HRD', roles: ['HRD']}},
    });

    await expect(authApi.login({
      email: 'hrd@example.com',
      password: 'secret',
      remember: true,
    })).rejects.toMatchObject({stage: 'candidate-role'} satisfies Partial<AuthFlowError>);
    expect(removeToken).toHaveBeenCalledTimes(1);
  });

  it('marks OTP-created sessions as mobile', async () => {
    post.mockResolvedValue({data: {success: true, token: 'registration-token'}});

    await authApi.verifyRegistrationOtp(' ANDI@EXAMPLE.COM ', ' 123456 ');

    expect(post).toHaveBeenCalledWith('/verify-otp', {
      remember: false,
      email: 'andi@example.com',
      code: '123456',
      client_type: 'mobile',
    });
    expect(setToken).toHaveBeenCalledWith('registration-token', false);
  });

  it('requests the Expo reset-password flow as a mobile client', async () => {
    post.mockResolvedValue({data: {success: true}});

    await authApi.forgotPassword(' ANDI@EXAMPLE.COM ');

    expect(post).toHaveBeenCalledWith('/forgot-password', {
      email: 'andi@example.com',
      client_type: 'mobile',
    });
  });

  it('marks a new professional candidate as needing onboarding', () => {
    expect(normalizeCandidateOnboarding({
      ...candidate,
      prod_candidate: false,
      profile_completed_at: null,
      onboarding_finished: true,
    }).onboarding_finished).toBe(false);
  });

  it('marks a professional candidate with a completed profile as onboarded', () => {
    expect(normalizeCandidateOnboarding({
      ...candidate,
      prod_candidate: false,
      profile_completed_at: '2026-10-22T08:00:00.000000Z',
      onboarding_finished: false,
    }).onboarding_finished).toBe(true);
  });

  it('keeps the backend onboarding flag for production candidates', () => {
    expect(normalizeCandidateOnboarding({
      ...candidate,
      prod_candidate: true,
      profile_completed_at: '2026-10-22T08:00:00.000000Z',
      onboarding_finished: false,
    }).onboarding_finished).toBe(false);
  });

  it('submits the existing backend reset-password contract', async () => {
    post.mockResolvedValue({data: {success: true, message: 'Password reset.'}});

    await expect(authApi.resetPassword({
      email: ' ANDI@EXAMPLE.COM ',
      token: 'secret-reset-token',
      password: 'Hireloop1',
      passwordConfirmation: 'Hireloop1',
    })).resolves.toBe('Password reset.');

    expect(post).toHaveBeenCalledWith('/reset-password', {
      email: 'andi@example.com',
      token: 'secret-reset-token',
      password: 'Hireloop1',
      password_confirmation: 'Hireloop1',
    });
  });

  it('uses the configured mobile token lifecycle for Expo targets', () => {
    expect(resolveAuthClientType(undefined, 'ios')).toBe('mobile');
    expect(resolveAuthClientType('mobile', 'android')).toBe('mobile');
    expect(resolveAuthClientType('mobile', 'web')).toBe('mobile');
    expect(resolveAuthClientType('web', 'ios')).toBe('web');
    expect(resolveAuthClientType('unknown', 'android')).toBe('mobile');
  });

  it('isolates Expo PWA as mobile while a regular unconfigured web client stays web', () => {
    expect(resolveAuthClientType('mobile', 'web')).toBe('mobile');
    expect(resolveAuthClientType('web', 'web')).toBe('web');
    expect(resolveAuthClientType(undefined, 'web')).toBe('web');
  });

  it('sends the trusted client type when starting Google OAuth', async () => {
    get.mockResolvedValue({
      data: {success: true, url: 'https://accounts.google.com/o/oauth2/auth'},
    });

    await expect(
      googleAuthApi.getAuthorizationUrl(
        'https://pwa.example/auth/google/callback',
        'mobile',
      ),
    ).resolves.toBe('https://accounts.google.com/o/oauth2/auth');

    expect(get).toHaveBeenCalledWith('/google/mobile/redirect', {
      params: {
        return_url: 'https://pwa.example/auth/google/callback',
        remember: 0,
        client_type: 'mobile',
      },
    });
  });
});
