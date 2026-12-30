import {isAxiosError} from 'axios';
import {useApplicationAge} from './use-application-age';
import {identityFromError, missingIdentity, type MissingIdentity} from '../../identity';
import {profileKeys} from '../../profile/profile.keys';
import {CompleteIdentityModal} from './CompleteIdentityModal';
import Ionicons from '@expo/vector-icons/Ionicons';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {LinearGradient} from 'expo-linear-gradient';
import {Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import React, {useMemo, useState} from 'react';
import {router} from 'expo-router';

import {CandidatePageHeader} from '../../../components/ui/CandidatePageHeader';
import {toAppApiError} from '../../../core/api/api-error';
import {useActionFeedback} from '../../../shared/components/ActionFeedbackProvider';
import {goBackOrReplace} from '../../../core/navigation/go-back-or-replace';
import {applicationsKeys} from '../../applications/applications.keys';
import {mapUserApplications} from '../../applications/applications.mapper';
import {candidateApplyAccessKey, useCandidateApplyAccess} from '../../auth/hooks/use-candidate-apply-access';
import {offerRecruitmentPushPermission} from '../../notifications/push-notifications';
import {jobsApi} from '../api/jobs.api';
import {getAppliedJobKeys, getJobCardApplyState} from '../job-card-apply';
import {jobsKeys} from '../jobs.keys';
import type {CandidateJobSource} from '../jobs.types';
import {JobApplicationRequirementsSheet, type JobApplicationRequirementsValue} from './JobApplicationRequirementsSheet';
import {JobInformationSections} from './JobInformationSections';
import {JobDetailSkeleton} from './JobDetailSkeleton';
import {JOBS_COLORS, JOBS_FONTS, jobsCardShadow} from './jobs.ui';

type JobDetailScreenProps = {
  source: CandidateJobSource;
  id: number;
};

export function JobDetailScreen({source, id}: JobDetailScreenProps) {
  const actionFeedback = useActionFeedback();
  const {width} = useWindowDimensions();
  const containerWidth = Math.min(width, 720);
  const queryClient = useQueryClient();
  const age = useApplicationAge();
  const applyAccess = useCandidateApplyAccess();
  const [requirementsVisible, setRequirementsVisible] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [identity, setIdentity] = useState<MissingIdentity | null>(null);
  const [checking, setChecking] = useState(false);
  const detail = useQuery({
    queryKey: jobsKeys.detail(source, id),
    queryFn: () => jobsApi.detail(source, id),
    refetchOnMount: 'always',
  });
  const apply = useMutation({mutationFn: jobsApi.apply});

  const job = detail.data;
  const userApplications = applyAccess.candidate?.job_applications;
  const appliedJobKeys = useMemo(() => getAppliedJobKeys(mapUserApplications(userApplications ?? [])), [userApplications]);
  const applied = Boolean(job && appliedJobKeys.has(job.key));
  const applyButton = getJobCardApplyState(applied, applyAccess.isTier2Banned);
  const applyDisabled = checking || !!identity || applied || !job?.active || apply.isPending || applyAccess.isTier2Banned;
  const error = detail.isError ? toAppApiError(detail.error).message : '';

  async function startApplication() {
    if (applyDisabled) return;
    setChecking(true);
    setFeedback('');
    try {
      const latest = await detail.refetch();
      if (latest.isError || !latest.data) {
        setFeedback('Status lowongan gagal dimuat. Silakan coba lagi.');
        return;
      }
      if (!latest.data.active) {
        void queryClient.invalidateQueries({queryKey: jobsKeys.all, predicate: q => q.queryKey[1] !== 'detail'});
        return;
      }
      const result = await applyAccess.refetch();
      const candidate = result.data;
      if (result.isError || !candidate?.identity) {
        setFeedback('Identitas gagal dimuat. Silakan coba lagi.');
        return;
      }
      if (candidate.has_active_contract) {
        setFeedback('Anda masih memiliki kontrak kerja aktif.');
        return;
      }
      if (age.blocks(latest.data, candidate.birth_date)) return;
      const missing = missingIdentity(candidate.identity, latest.data);
      if (missing) setIdentity(missing);
      else setRequirementsVisible(true);
    } finally {
      setChecking(false);
    }
  }

  function handleFailure(error: unknown) {
    const apiError = toAppApiError(error);
    const flags = isAxiosError(error) ? error.response?.data : undefined;
    if (apiError.status === 422 && /pendaftaran umum .*ditutup|lowongan ini sudah ditutup|seleksi internal/i.test(flags?.message ?? apiError.message)) {
      setRequirementsVisible(false);
      setIdentity(null);
      if (job) queryClient.setQueryData(jobsKeys.detail(source, id), {
        ...job, active: false, selectionOnly: /pendaftaran umum|seleksi internal/i.test(flags?.message ?? apiError.message),
      });
      void queryClient.invalidateQueries({queryKey: jobsKeys.all});
      return;
    }
    if (flags?.age_ineligible) {
      if (job && (flags.age_error_code === 'UNDERAGE' || flags.message?.startsWith('Usia minimal'))) {
        setRequirementsVisible(false);
        age.showUnderage({job, birth: applyAccess.candidate?.birth_date, message: flags.message || apiError.message});
      } else setFeedback(flags.message);
      return;
    }
    if (apiError.status === 422 && (flags?.requires_profile_completion || flags?.requires_avatar || flags?.requires_ktp || flags?.requires_nik)) {
      if (flags.requires_avatar || flags.requires_ktp || flags.requires_nik) {
        setIdentity(identityFromError(flags, job ?? {}));
      } else {
        void startApplication();
      }
      return;
    }
    setFeedback(apiError.message);
    if (apiError.status === 403 || apiError.status === 409) void applyAccess.refetch();
    else setRequirementsVisible(true);
  }

  async function resumeApplication() {
    await queryClient.invalidateQueries({queryKey: profileKeys.detail()});
    const latest = await applyAccess.refetch();
    setIdentity(null);
    if (!latest.data?.identity || latest.isError) {
      setFeedback('Identitas gagal dimuat. Silakan coba lagi.');
      return;
    }
    const missing = missingIdentity(latest.data.identity, job ?? {});
    if (missing) setIdentity(missing);
    else setRequirementsVisible(true);
  }

  const submitApplication = (value: JobApplicationRequirementsValue) => {
    if (!job?.active || applied || apply.isPending) return;
    if (applyAccess.isTier2Banned) {
      setRequirementsVisible(false);
      setFeedback('Akun Anda masuk daftar blacklist permanen dan tidak dapat melamar pekerjaan.');
      return;
    }

    setFeedback('');
    setRequirementsVisible(false);
    void (async () => {
      await actionFeedback.runAction({
        onErrorExit: handleFailure,
        loadingMessage: 'Mengirim lamaran...',
        successTitle: 'Lamaran Berhasil Dikirim',
        successMessage: 'Anda dapat memantau proses rekrutmen dari detail lamaran.',
        errorTitle: 'Gagal Mengirim Lamaran',
        operation: async () => {
          const response = await apply.mutateAsync({
            job_reference_type: job.source,
            job_reference_id: job.id,
            job_title: job.title,
            company_name: job.company,
            location: job.location,
            documents: value.documents,
            family_declaration: value.familyDeclaration,
            statements: value.statements,
            referral: value.referral,
            agreed: true,
          });
          await Promise.all([
            queryClient.invalidateQueries({queryKey: jobsKeys.all}),
            queryClient.invalidateQueries({queryKey: applicationsKeys.all}),
            queryClient.invalidateQueries({queryKey: candidateApplyAccessKey}),
          ]);
          return response;
        },
        onSuccessExit: () => {
          router.replace({
            pathname: '/(candidate)/applications/[source]/[id]',
            params: {source: job.source, id: String(job.id)},
          } as never);
          void offerRecruitmentPushPermission().catch(() => undefined);
        },
      });
    })();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <StatusBar style="light" />
      <CandidatePageHeader
        backLabel="Kembali ke daftar lowongan"
        containerWidth={containerWidth}
        onBack={() => goBackOrReplace('/(candidate)/(tabs)/jobs')}
        subtitle="Lihat informasi dan persyaratan lowongan"
        title="Detail Lowongan"
        variant="compact-detail"
      />

      <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          {detail.isPending && (
            <JobDetailSkeleton />
          )}
          {!!error && (
            <View style={styles.stateCard}>
              <Ionicons name="cloud-offline-outline" size={36} color="#98A5B8" />
              <Text style={styles.stateTitle}>Detail belum dapat dimuat</Text>
              <Text style={styles.stateText}>{error}</Text>
              <Pressable accessibilityRole="button" onPress={() => void detail.refetch()} style={styles.retryButton}>
                <Text style={styles.retryText}>Coba lagi</Text>
              </Pressable>
            </View>
          )}

          {job && (
            <>
              <View style={styles.summaryCard}>
                <View style={styles.summaryHeader}>
                  <View style={styles.companyIcon}><Ionicons name="business-outline" size={27} color={JOBS_COLORS.blue} /></View>
                  <View style={styles.summaryCopy}>
                    <Text style={styles.jobTitle}>{job.title}</Text>
                    <Text style={styles.company}>{job.company}</Text>
                  </View>
                </View>
                <View style={styles.badges}>
                  {job.active && <View style={styles.activeBadge}><Text style={styles.activeText}>Aktif</Text></View>}
                  {job.active && job.urgent && <View style={styles.urgentBadge}><Ionicons name="flame" size={12} color={JOBS_COLORS.red} /><Text style={styles.urgentText}>Dibutuhkan Segera</Text></View>}
                </View>
                <View style={styles.infoRow}><Ionicons name="location-outline" size={18} color={JOBS_COLORS.blue} /><Text style={styles.infoText}>{job.location}</Text></View>
                <View style={styles.infoRow}><Ionicons name="briefcase-outline" size={18} color={JOBS_COLORS.blue} /><Text style={styles.infoText}>{job.contractType} - {job.workMode}</Text></View>
                <View style={styles.infoRow}><Ionicons name="cash-outline" size={18} color={JOBS_COLORS.blue} /><Text style={styles.salary}>{job.salaryLabel}</Text></View>
                <View style={styles.infoRow}><Ionicons name="calendar-outline" size={18} color={JOBS_COLORS.blue} /><Text style={styles.infoText}>{job.closingLabel}</Text></View>
              </View>

              {applyAccess.isTier2Banned && (
                <View style={styles.blacklistBanner}>
                  <View style={styles.blacklistIcon}>
                    <Ionicons name="shield-checkmark-outline" size={22} color="#D92D45" />
                  </View>
                  <View style={styles.blacklistCopy}>
                    <Text style={styles.blacklistTitle}>Akun Anda Masuk Daftar Blacklist</Text>
                    <Text style={styles.blacklistText}>
                      Anda masuk daftar blacklist secara permanen dan tidak dapat melamar di seluruh proyek HireLoop.
                    </Text>
                  </View>
                </View>
              )}

              {!!feedback && (
                <View style={[styles.feedback, styles.feedbackWarning]}>
                  <Text style={styles.feedbackText}>{feedback}</Text>
                </View>
              )}

              <JobInformationSections job={job} />

              {!job.active && (
                <View style={[styles.feedback, styles.feedbackWarning]}>
                  <Text style={styles.feedbackText}>
                    {job.selectionOnly ? 'Pendaftaran Umum Ditutup (Seleksi Internal)' : 'Lowongan Ditutup'}
                  </Text>
                </View>
              )}
              {(job.active || applied) && <Pressable
                accessibilityLabel={applyButton.accessibilityLabel}
                accessibilityRole="button"
                accessibilityState={{disabled: applyDisabled}}
                disabled={applyDisabled}
                onPress={() => void startApplication()}
                style={[styles.applyButton, applyButton.blocked && styles.blockedApplyButton]}
              >
                {applied && (
                  <LinearGradient
                    colors={applyButton.colors}
                    start={{x: 0, y: 0}}
                    end={{x: 1, y: 0}}
                    style={StyleSheet.absoluteFill}
                    testID="job-detail-applied-gradient"
                  />
                )}
                {applyButton.blocked && <Ionicons name="shield-checkmark-outline" size={18} color="white" />}
                <Text style={styles.applyText}>{checking ? 'Memeriksa...' : applyButton.label}</Text>
              </Pressable>}

            </>
          )}
        </View>
      </ScrollView>
      {age.popup}
      {identity && (
        <CompleteIdentityModal
          identity={identity}
          avatarUrl={applyAccess.candidate?.avatar_url}
          hasNik={applyAccess.candidate?.identity?.nik}
          visible
          onClose={() => setIdentity(null)}
          onSaved={resumeApplication}
        />
      )}
      {job && (
        <JobApplicationRequirementsSheet
          job={job}
          visible={requirementsVisible && !applyDisabled}
          submitting={apply.isPending}
          error={feedback || undefined}
          onClose={() => setRequirementsVisible(false)}
          onSubmit={submitApplication}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', backgroundColor: JOBS_COLORS.background},
  scrollArea: {flex: 1},
  scrollContent: {paddingBottom: 24},
  content: {paddingHorizontal: 20, paddingTop: 18, gap: 15},
  stateCard: {...jobsCardShadow, minHeight: 220, borderRadius: 18, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', padding: 25},
  stateTitle: {fontFamily: JOBS_FONTS.bold, fontSize: 15, color: JOBS_COLORS.ink, textAlign: 'center', marginTop: 10},
  stateText: {fontFamily: JOBS_FONTS.regular, fontSize: 11.5, lineHeight: 18, color: JOBS_COLORS.body, textAlign: 'center', marginTop: 7},
  retryButton: {height: 40, borderRadius: 10, backgroundColor: JOBS_COLORS.blue, justifyContent: 'center', paddingHorizontal: 22, marginTop: 17},
  retryText: {fontFamily: JOBS_FONTS.semibold, fontSize: 11, color: 'white'},
  summaryCard: {...jobsCardShadow, borderRadius: 18, backgroundColor: 'white', padding: 18},
  summaryHeader: {flexDirection: 'row', gap: 12},
  companyIcon: {width: 54, height: 54, borderRadius: 14, backgroundColor: '#EDF5FF', alignItems: 'center', justifyContent: 'center'},
  summaryCopy: {flex: 1, minWidth: 0},
  jobTitle: {fontFamily: JOBS_FONTS.bold, fontSize: 19, lineHeight: 25, color: JOBS_COLORS.ink},
  company: {fontFamily: JOBS_FONTS.regular, fontSize: 12, lineHeight: 18, color: JOBS_COLORS.body, marginTop: 3},
  badges: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 16},
  activeBadge: {minHeight: 27, borderRadius: 14, backgroundColor: JOBS_COLORS.greenBackground, justifyContent: 'center', paddingHorizontal: 12},
  activeText: {fontFamily: JOBS_FONTS.semibold, fontSize: 10.5, color: JOBS_COLORS.green},
  urgentBadge: {minHeight: 27, borderRadius: 14, backgroundColor: JOBS_COLORS.redBackground, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12},
  urgentText: {fontFamily: JOBS_FONTS.medium, fontSize: 10.5, color: JOBS_COLORS.red},
  infoRow: {flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10},
  infoText: {flex: 1, fontFamily: JOBS_FONTS.regular, fontSize: 11.5, lineHeight: 18, color: JOBS_COLORS.body},
  salary: {flex: 1, fontFamily: JOBS_FONTS.semibold, fontSize: 13, color: JOBS_COLORS.blue},
  blacklistBanner: {borderRadius: 14, borderWidth: 1, borderColor: '#F5A4B2', backgroundColor: '#FFF1F3', padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 11},
  blacklistIcon: {width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFE0E5', alignItems: 'center', justifyContent: 'center'},
  blacklistCopy: {flex: 1, minWidth: 0},
  blacklistTitle: {fontFamily: JOBS_FONTS.bold, fontSize: 13, lineHeight: 18, color: '#A20F2D'},
  blacklistText: {fontFamily: JOBS_FONTS.regular, fontSize: 10.5, lineHeight: 17, color: '#7E2436', marginTop: 3},
  feedback: {borderRadius: 13, padding: 14},
  feedbackSuccess: {backgroundColor: '#E8F8EF'},
  feedbackWarning: {backgroundColor: '#FFF3E1'},
  feedbackText: {fontFamily: JOBS_FONTS.medium, fontSize: 11.5, lineHeight: 18, color: '#34506D'},
  profileLink: {alignSelf: 'flex-start', marginTop: 8},
  profileLinkText: {fontFamily: JOBS_FONTS.bold, fontSize: 11.5, color: JOBS_COLORS.blue},
  applyButton: {height: 52, borderRadius: 12, overflow: 'hidden', backgroundColor: JOBS_COLORS.blue, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7},
  blockedApplyButton: {backgroundColor: '#D92D45'},
  applyText: {fontFamily: JOBS_FONTS.bold, fontSize: 13, color: 'white'},
  disabled: {opacity: 0.5},
});
