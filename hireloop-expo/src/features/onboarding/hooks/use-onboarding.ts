import {authApi} from '../../auth/api/auth.api';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

import {toAppApiError} from '../../../core/api/api-error';
import {masterDataApi} from '../../master-data/api/master-data.api';
import {onboardingApi} from '../api/onboarding.api';
import {
  normalizeExperienceOptions,
  normalizeSkillOptions,
  toOnboardingPayload,
  toProductionPersonalPayload,
  toProductionWorkPayload,
} from '../onboarding.mapper';
import {onboardingKeys} from '../onboarding.keys';
import type {OnboardingDraft} from '../onboarding.types';

// A KTP may have been saved from another session since this draft was opened.
async function prepareFinalKtp(draft: OnboardingDraft) {
  const preview = draft.previewKtp;
  if (!preview) return draft.ktpPath ? {...draft, ktpPath: ''} : draft;
  if (draft.nik !== preview.nik) throw new Error('NIK tidak sesuai dengan pratinjau KTP.');
  const candidate = await authApi.getCurrentUser();
  if (candidate.identity?.ktp) throw new Error('KTP sudah tersimpan. Muat ulang profil Anda.');
  const uploaded = await onboardingApi.uploadKtp(preview.input, 'submit');
  if (uploaded.extracted.nik !== preview.nik) throw new Error('NIK berubah. Periksa kembali foto KTP.');
  return {...draft, ktpPath: uploaded.path};
}

export function useOnboarding(refreshUser: () => Promise<unknown>) {
  const queryClient = useQueryClient();
  const current = useQuery({
    queryKey: onboardingKeys.current(),
    queryFn: onboardingApi.getCurrent,
    retry: false,
  });
  const skills = useQuery({
    queryKey: onboardingKeys.skills(),
    queryFn: async () => normalizeSkillOptions(await masterDataApi.list('skills')),
    staleTime: 30 * 60 * 1000,
  });
  const majors = useQuery({
    queryKey: onboardingKeys.majors(),
    queryFn: () => masterDataApi.list('majors'),
    staleTime: 30 * 60 * 1000,
  });
  const experiences = useQuery({
    queryKey: onboardingKeys.experiences(),
    queryFn: async () => normalizeExperienceOptions(await masterDataApi.list('experience-list')),
    staleTime: 30 * 60 * 1000,
  });
  const savePersonal = useMutation({
    mutationFn: async ({draft, production}: {draft: OnboardingDraft; production: boolean}) => {
      const phone = await onboardingApi.checkPhone(draft.phone);
      if (phone.available && production && !draft.previewKtp) {
        await onboardingApi.submitProductionStep(1, toProductionPersonalPayload({...draft, ktpPath: ''}));
      }
      return phone;
    },
  });
  const submit = useMutation({
    mutationFn: async ({draft, production, onStored}: {draft: OnboardingDraft; production: boolean; onStored?: (path: string) => void}) => {
      const finalDraft = await prepareFinalKtp(draft);
      if (!production) return onboardingApi.complete(toOnboardingPayload(finalDraft));
      if (draft.previewKtp) {
        await onboardingApi.submitProductionStep(1, toProductionPersonalPayload(finalDraft));
        onStored?.(finalDraft.ktpPath);
      }
      return onboardingApi.submitProductionStep(4, toProductionWorkPayload(finalDraft));
    },
  });

  return {
    current,
    skills,
    majors,
    experiences,
    savePersonal: async (draft: OnboardingDraft, production: boolean) => {
      try {
        return await savePersonal.mutateAsync({draft, production});
      } catch (error) {
        throw toAppApiError(error);
      }
    },
    submit: async (draft: OnboardingDraft, production: boolean, onStored?: (path: string) => void) => {
      try {
        return await submit.mutateAsync({draft, production, onStored});
      } catch (error) {
        throw toAppApiError(error);
      }
    },
    submitting: savePersonal.isPending || submit.isPending,
    refreshAfterSubmit: async () => {
      await queryClient.invalidateQueries({queryKey: onboardingKeys.all});
      return refreshUser();
    },
  };
}
