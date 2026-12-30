import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {act, renderHook} from '@testing-library/react-native';
import React from 'react';

import {onboardingApi} from '../api/onboarding.api';
import {useOnboarding} from '../hooks/use-onboarding';
import {createEmptyOnboardingDraft} from '../onboarding.types';

jest.mock('../../auth/api/auth.api', () => ({authApi: {getCurrentUser: async () => ({identity: {ktp: false}})}}));
jest.mock('../../master-data/api/master-data.api', () => ({masterDataApi: {list: async () => []}}));
jest.mock('../api/onboarding.api', () => ({onboardingApi: {
  getCurrent: async () => ({}),
  checkPhone: jest.fn(),
  uploadKtp: jest.fn(),
  submitStep: jest.fn(),
  submitProductionStep: jest.fn(),
  complete: jest.fn(),
}}));

const draft = {...createEmptyOnboardingDraft('Andi Putra'), phone: '6281234567890', nik: '1234567890123456'};

function setup(available: boolean) {
  jest.clearAllMocks();
  jest.mocked(onboardingApi.checkPhone).mockResolvedValue({phone: draft.phone, available, message: 'test'});
  const client = new QueryClient({defaultOptions: {mutations: {gcTime: 0}, queries: {retry: false, gcTime: 0}}});
  return renderHook(() => useOnboarding(jest.fn()), {
    wrapper: ({children}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  }).result;
}

it('checks phone before sending one combined regular submission', async () => {
  const result = setup(true);
  await act(async () => { await result.current.savePersonal(draft, false); });
  expect(onboardingApi.checkPhone).toHaveBeenCalledWith(draft.phone);
  expect(onboardingApi.submitStep).not.toHaveBeenCalled();
  expect(onboardingApi.submitProductionStep).not.toHaveBeenCalled();
  expect(onboardingApi.complete).not.toHaveBeenCalled();
  await act(async () => { await result.current.submit(draft, false); });
  expect(onboardingApi.complete).toHaveBeenCalledWith(expect.objectContaining({full_name: 'Andi Putra', nik: draft.nik}));
});

it('blocks production submission on a duplicate phone number', async () => {
  const result = setup(false);
  await act(async () => {
    expect((await result.current.savePersonal(draft, true)).available).toBe(false);
  });
  expect(onboardingApi.submitProductionStep).not.toHaveBeenCalled();
});

it.each([false, true])('delays KTP persistence until the final action (production %s)', async production => {
  const result = setup(true);
  const input = {uri: 'file:///test.jpg', name: 'test.jpg', mimeType: 'image/jpeg'};
  const preview = {...draft, previewKtp: {input, nik: draft.nik}};
  jest.mocked(onboardingApi.uploadKtp).mockResolvedValueOnce({path: 'ktp/final.jpg', url: '', extracted: {nik: draft.nik}});
  await act(async () => { await result.current.savePersonal(preview, production); });
  expect(onboardingApi.uploadKtp).not.toHaveBeenCalled();
  expect(onboardingApi.submitProductionStep).not.toHaveBeenCalled();
  await act(async () => { await result.current.submit(preview, production); });
  expect(onboardingApi.uploadKtp).toHaveBeenCalledWith(input, 'submit');
  const payload = expect.objectContaining({ktp_path: 'ktp/final.jpg'});
  if (production) expect(onboardingApi.submitProductionStep).toHaveBeenCalledWith(1, payload);
  else expect(onboardingApi.complete).toHaveBeenCalledWith(payload);
});

it('preserves the production step contract', async () => {
  const result = setup(true);
  await act(async () => {
    await result.current.savePersonal(draft, true);
    await result.current.submit(draft, true);
  });
  expect(jest.mocked(onboardingApi.submitProductionStep).mock.calls.map(([step]) => step)).toEqual([1, 4]);
});
