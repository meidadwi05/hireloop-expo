import {router} from 'expo-router';
import {StatusBar} from 'expo-status-bar';
import React, {useCallback, useEffect, useMemo, useReducer, useRef, useState} from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, View, useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {useAuth} from '../auth/auth-provider';
import {useRegistrationOnboardingAssetPreload} from '../intro/hooks/use-intro-assets';
import {consumePendingJobRoute} from '../jobs/pending-job-route.storage';
import {clearRegisterContactDraft, loadRegisterContactDraft} from '../auth/register-draft.storage';
import {ConfirmActionModal} from './components/ConfirmActionModal';
import {ActionOverlayModal, type ActionOverlay} from '../../shared/components/ActionOverlayModal';
import {withMinimumDelay} from '../../shared/utils/with-minimum-delay';
import {OnboardingHero} from './components/OnboardingHero';
import {OnboardingProgress} from './components/OnboardingProgress';
import {PersonalDataStep} from './components/PersonalDataStep';
import {WorkExperienceStep} from './components/WorkExperienceStep';
import {useOnboarding} from './hooks/use-onboarding';
import {isProductionOnboarding, mapCurrentOnboarding} from './onboarding.mapper';
import {onboardingReducer} from './onboarding.reducer';
import {firstValidationMessage, validatePersonalStep, validateWorkStep} from './onboarding.schemas';
import {createEmptyOnboardingDraft, type MasterOption, type OnboardingActionFeedback, type RunOnboardingAction} from './onboarding.types';
import {clearOnboardingDraft, loadOnboardingDraft, saveOnboardingDraft} from './onboarding.storage';

function normalizeMasterOptions(input: unknown): MasterOption[] {
  const root = input && typeof input === 'object' ? input as Record<string, unknown> : {};
  const source = Array.isArray(input) ? input : Array.isArray(root.data) ? root.data : [];
  return source.map(item => {
    const record = item && typeof item === 'object' ? item as Record<string, unknown> : {};
    const label = String(record.name ?? record.label ?? '');
    const id = Number(record.id);
    return {value: Number.isFinite(id) ? String(id) : label, label};
  }).filter(option => option.value);
}

type PendingAction = 'home' | null;

const backendFieldMap: Record<string, string> = {
  avatar_path: 'avatarPath',
  avatar: 'avatarPath',
  ktp_path: 'ktpPath',
  nik_ktp: 'nik',
  nik: 'nik',
  full_name: 'fullName',
  nama_lengkap: 'fullName',
  gender: 'gender',
  jenis_kelamin: 'gender',
  birth_place: 'birthPlace',
  tempat_lahir: 'birthPlace',
  birth_date: 'birthDate',
  tanggal_lahir: 'birthDate',
  marital_status: 'maritalStatus',
  status_pernikahan: 'maritalStatus',
  phone: 'phone',
  nomor_handphone: 'phone',
  ktp_address: 'identityAddress',
  alamat_ktp: 'identityAddress',
  ktp_address_detail: 'identityAddress',
  address: 'domicileAddress',
  alamat_domisili: 'domicileAddress',
  domicile_address_detail: 'domicileAddress',
  education_level: 'educations',
  pendidikan_terakhir: 'educations',
  educations: 'educations',
  pengalaman_kerja: 'experiences',
  skills: 'skills',
  profile_files: 'certifications',
  sertifikasi: 'certifications',
  persetujuan: 'acceptedTerms',
  bersedia_posisi_sesuai: 'acceptedMatching',
};

function issueKey(path: PropertyKey[]) {
  const key = String(path[0]);
  return key.endsWith('Address') && path[1] ? path.slice(0, 2).join('.') : key;
}

function backendErrors(error: unknown): Record<string, string> {
  if (!error || typeof error !== 'object') return {};
  const validation = (error as {validationErrors?: Record<string, string[]>}).validationErrors ?? {};
  const mapped: Record<string, string> = {};
  Object.entries(validation).forEach(([path, messages]) => {
    const [root, child] = path.split('.');
    const group = backendFieldMap[root] ?? root;
    const field = child && group.endsWith('Address') ? group + '.' + child.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()) : group;
    mapped[field] ??= messages[0] ?? 'Periksa kembali nilai ini.';
  });
  return mapped;
}

function actionErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === 'object' && typeof (error as {message?: unknown}).message === 'string') return (error as {message: string}).message;
  return 'Data belum dapat disimpan. Silakan coba lagi.';
}

export function OnboardingScreen() {
  useRegistrationOnboardingAssetPreload();
  const {width} = useWindowDimensions();
  const {user, refreshUser, logout} = useAuth();
  const [confirmExit, setConfirmExit] = useState(false);
  const onboarding = useOnboarding(refreshUser);
  const currentData = onboarding.current.data;
  const currentLoading = onboarding.current.isLoading;
  const scroll = useRef<ScrollView>(null);
  const hydrated = useRef(false);
  const mounted = useRef(true);
  const actionId = useRef(0);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [overlay, setOverlay] = useState<ActionOverlay | null>(null);
  const [nikLocked, setNikLocked] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [submittedErrors, setSubmittedErrors] = useState<Record<string, string>>({});
  const [state, dispatch] = useReducer(onboardingReducer, {
    step: 1,
    draft: createEmptyOnboardingDraft(user?.full_name ?? ''),
    submitting: false,
  });

  const production = Boolean(user?.prod_candidate || isProductionOnboarding(currentData));
  const [errorDraft, setErrorDraft] = useState(state.draft);
  const setFormErrors = useCallback((messages: Record<string, string>) => {
    setErrorDraft(state.draft);
    setSubmittedErrors(messages);
  }, [state.draft]);
  const formErrors = useMemo(() => {
    if (state.draft === errorDraft || !Object.keys(submittedErrors).length) return submittedErrors;
    const validation = state.step === 1 ? validatePersonalStep(state.draft, production) : validateWorkStep(state.draft);
    const messages: Record<string, string> = {};
    for (const [path, message] of Object.entries(submittedErrors)) {
      const key = path.split('.')[0] as keyof typeof state.draft;
      if (errorDraft[key] === state.draft[key]) messages[path] = message;
    }
    validation.error?.issues.forEach(issue => {
      const key = issueKey(issue.path);
      if (submittedErrors[key]) messages[key] ??= issue.message;
    });
    return messages;
  }, [state, submittedErrors, errorDraft, production]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      actionId.current += 1;
    };
  }, []);

  useEffect(() => {
    if (hydrated.current || currentLoading) return;
    hydrated.current = true;
    void (async () => {
      const localDraft = user?.id ? await loadOnboardingDraft(user.id) : null;
      if (!mounted.current) return;
      const server = mapCurrentOnboarding(currentData, user?.full_name ?? '');
      const savedNik = /^\d{16}$/.test(server.nik) ? server.nik : '';
      setNikLocked(Boolean(savedNik));
      if (localDraft) {
        const storedKtp = server.ktpPath || server.ktpUrl || user?.identity?.ktp
          ? {ktpPath: server.ktpPath, ktpUrl: server.ktpUrl}
          : {ktpPath: '', ktpUrl: ''};
        dispatch({type: 'hydrate', draft: {...localDraft.draft, ...storedKtp, nik: savedNik || localDraft.draft.nik || '', email: localDraft.draft.email || user?.email || ''}});
        dispatch({type: 'set-step', step: localDraft.step});
      } else if (currentData) {
        const registerDraft = user?.email ? await loadRegisterContactDraft(user.email) : null;
        dispatch({type: 'hydrate', draft: {...server, email: server.email || user?.email || '', phone: server.phone || registerDraft?.phone || ''}});
      } else if (user?.email) {
        const registerDraft = await loadRegisterContactDraft(user.email);
        dispatch({type: 'hydrate', draft: {...createEmptyOnboardingDraft(user.full_name), email: user.email, phone: registerDraft?.phone || ''}});
      }
      setDraftReady(true);
    })();
  }, [currentData, currentLoading, user?.identity?.ktp, user?.email, user?.full_name, user?.id]);

  useEffect(() => {
    if (!draftReady || !user?.id) return;
    const timer = setTimeout(() => {
      void saveOnboardingDraft(user.id, state.step, state.draft);
    }, 350);
    return () => clearTimeout(timer);
  }, [draftReady, state.draft, state.step, user?.id]);

  useEffect(() => {
    scroll.current?.scrollTo({y: 0, animated: false});
  }, [state.step]);

  const majors = useMemo(() => normalizeMasterOptions(onboarding.majors.data), [onboarding.majors.data]);
  const notify = useCallback((status: 'success' | 'error', title: string, message: string) => {
    setPendingAction(null);
    setOverlay({kind: status, title, message});
  }, []);
  const runAction = useCallback<RunOnboardingAction>((feedback: OnboardingActionFeedback, operation) => {
    const currentActionId = ++actionId.current;
    setOverlay({kind: 'loading', message: feedback.loadingMessage});
    void (async () => {
      try {
        await withMinimumDelay(operation, feedback.minimumDuration);
        if (!mounted.current || currentActionId !== actionId.current) return;
        setOverlay({kind: 'success', title: feedback.successTitle, message: feedback.successMessage});
      } catch (error) {
        if (!mounted.current || currentActionId !== actionId.current) return;
        setPendingAction(null);
        const nextErrors = backendErrors(error);
        if (Object.keys(nextErrors).some(key => Object.values(backendFieldMap).includes(key.split('.')[0]) && !['experiences', 'skills', 'certifications', 'acceptedTerms', 'acceptedMatching'].includes(key))) {
          dispatch({type: 'set-step', step: 1});
        }
        if (Object.keys(nextErrors).length) setFormErrors(nextErrors);
        setOverlay({
          kind: 'error',
          title: feedback.errorTitle ?? 'Gagal Menyimpan',
          message: actionErrorMessage(error),
        });
      }
    })();
  }, [setFormErrors]);
  const closeOverlay = useCallback(() => {
    const nextAction = pendingAction;
    setOverlay(null);
    setPendingAction(null);
    if (nextAction === 'home') {
      void (async () => {
        try {
          if (user?.id) await clearOnboardingDraft(user.id);
          const refreshedUser = await onboarding.refreshAfterSubmit();
          if (!refreshedUser) throw new Error('Profil sudah tersimpan, tetapi sesi belum dapat diperbarui. Silakan masuk kembali.');
          const pendingRoute = await consumePendingJobRoute();
          router.replace((pendingRoute ?? '/(candidate)/(tabs)/home') as never);
        } catch (error) {
          if (!mounted.current) return;
          setOverlay({
            kind: 'error',
            title: 'Sesi Belum Diperbarui',
            message: error instanceof Error ? error.message : 'Profil sudah tersimpan, tetapi sesi belum dapat diperbarui. Silakan coba masuk kembali.',
          });
        }
      })();
    }
  }, [onboarding, pendingAction, user]);
  useEffect(() => {
    if (overlay?.kind !== 'success') return;
    const timer = setTimeout(closeOverlay, pendingAction === 'home' ? 2000 : 1400);
    return () => clearTimeout(timer);
  }, [closeOverlay, overlay?.kind, pendingAction]);
  const goBack = () => {
    if (state.step === 2) dispatch({type: 'set-step', step: 1});
    else setConfirmExit(true);
  };
  const returnToLogin = async () => {
    setConfirmExit(false);
    setOverlay({kind: 'loading', message: 'Keluar dari akun...'});
    try {
      if (draftReady && user?.id) {
        await saveOnboardingDraft(user.id, state.step, state.draft).catch(() => undefined);
      }
      // The onboarding route redirects to login once the session is cleared.
      await logout();
    } catch {
      if (mounted.current) notify('error', 'Gagal Keluar', 'Silakan coba lagi.');
    }
  };
  const continueToWork = async () => {
    const result = validatePersonalStep(state.draft, production);
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      result.error.issues.forEach(issue => { nextErrors[issueKey(issue.path)] ??= issue.message; });
      setFormErrors(nextErrors);
      notify('error', 'Data Belum Lengkap', firstValidationMessage(result.error));
      return;
    }
    setFormErrors({});
    setOverlay({kind: 'loading', message: 'Memeriksa data diri...'});
    try {
      const phone = await onboarding.savePersonal(state.draft, production);
      if (!mounted.current) return;
      if (!phone.available) {
        setFormErrors({phone: phone.message});
        notify('error', 'Periksa Nomor HP', phone.message);
        return;
      }
      if (production && !state.draft.previewKtp) setNikLocked(true);
      setOverlay(null);
      dispatch({type: 'set-step', step: 2});
    } catch (error) {
      if (!mounted.current) return;
      setFormErrors(backendErrors(error));
      notify('error', 'Periksa Data Diri', actionErrorMessage(error));
    }
  };
  const finish = () => {
    const result = validateWorkStep(state.draft);
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      result.error.issues.forEach(issue => { nextErrors[issueKey(issue.path)] ??= issue.message; });
      setFormErrors(nextErrors);
      notify('error', 'Data Belum Lengkap', firstValidationMessage(result.error));
      return;
    }
    setFormErrors({});
    setPendingAction('home');
    runAction({
      loadingMessage: 'Menyelesaikan onboarding...',
      successTitle: 'Onboarding Berhasil!',
      successMessage: 'Profil Anda berhasil dilengkapi. Anda akan dialihkan ke halaman utama.',
      errorTitle: 'Gagal Menyimpan',
    }, async () => {
      dispatch({type: 'submitting', value: true});
      try {
        await onboarding.submit(state.draft, production, path => {
          setNikLocked(true);
          dispatch({type: 'set-field', field: 'ktpPath', value: path});
          dispatch({type: 'set-field', field: 'previewKtp', value: undefined});
        });
        await clearRegisterContactDraft().catch(() => undefined);
      } finally {
        dispatch({type: 'submitting', value: false});
      }
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.page, width > 720 && styles.desktopPage]}>
          <OnboardingHero step={state.step} onBack={goBack} />
          <OnboardingProgress step={state.step} />
          <View style={[styles.formWrap, width < 390 && styles.formWrapNarrow]}>
            {!draftReady ? <ActivityIndicator accessibilityLabel="Memuat data diri" color="white" /> : state.step === 1 ? (
              <PersonalDataStep
                nikLocked={nikLocked}
                storedKtp={user?.identity?.ktp}
                production={production}
                draft={state.draft}
                dispatch={dispatch}
                majorOptions={majors}
                majorLoading={onboarding.majors.isFetching}
                majorError={onboarding.majors.isError}
                onRetryMajors={() => { void onboarding.majors.refetch(); }}
                onNext={continueToWork}
                runAction={runAction}
                errors={formErrors}
              />
            ) : (
              <WorkExperienceStep
                draft={state.draft}
                dispatch={dispatch}
                skills={onboarding.skills.data ?? []}
                experienceOptions={onboarding.experiences.data ?? []}
                experienceLoading={onboarding.experiences.isFetching}
                experienceError={onboarding.experiences.isError}
                onRetryExperiences={() => { void onboarding.experiences.refetch(); }}
                errors={formErrors}
                submitting={state.submitting || onboarding.submitting || overlay?.kind === 'loading'}
                onBack={() => dispatch({type: 'set-step', step: 1})}
                onFinish={finish}
                runAction={runAction}
                onNotify={notify}
              />
            )}
          </View>
        </View>
      </ScrollView>
      {confirmExit && (
        <ConfirmActionModal
          visible
          title="Kembali ke halaman masuk?"
          message="Anda akan keluar dari akun. Masuk kembali untuk melanjutkan pendaftaran."
          onCancel={() => setConfirmExit(false)}
          onConfirm={returnToLogin}
        />
      )}
      {overlay ? <ActionOverlayModal overlay={overlay} onClose={closeOverlay} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {flex: 1, backgroundColor: '#010934'},
  scrollContent: {flexGrow: 1, backgroundColor: '#010934', paddingBottom: 76},
  page: {width: '100%', maxWidth: 720, alignSelf: 'center'},
  desktopPage: {marginTop: 20, borderRadius: 28, overflow: 'hidden'},
  formWrap: {paddingHorizontal: 24, paddingBottom: 30},
  formWrapNarrow: {paddingHorizontal: 14},
});
