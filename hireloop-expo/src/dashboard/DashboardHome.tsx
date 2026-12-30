import {useApplicationAge, type RefreshCandidate} from '../features/jobs/components/use-application-age';
import Ionicons from '@expo/vector-icons/Ionicons';
import {ActionChevron} from '../shared/components/ActionChevron';
import {LinearGradient} from 'expo-linear-gradient';
import {router} from 'expo-router';
import React, {useMemo, useState} from 'react';
import {
  Alert,
  Image,
  ImageBackground,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {RecruitmentCarousel} from './components/RecruitmentCarousel';
import type {CandidateUser} from '../features/auth/auth.types';
import {isCandidateTier2Banned} from '../features/auth/candidate-apply-access';
import {applicationDetailRoute} from '../features/applications/application-detail-route';
import {canCompleteApplicationRequirements} from '../features/applications/applications.mapper';
import type {CandidateApplication} from '../features/applications/applications.types';
import {applicationStatePresentation, formatApplicationDate} from '../features/applications/components/applications.ui';
import {InterviewCardMode, InterviewDateDot} from '../features/dashboard/components/InterviewCardMeta';
import type {DashboardInterview} from '../features/dashboard/dashboard.types';
import {useDashboardHome} from '../features/dashboard/hooks/use-dashboard-home';
import {openInterviewApplication} from '../features/dashboard/interview-application-route';
import {openInterviewDestination} from '../features/dashboard/interview-linking';
import {getAppliedJobKeys, getJobCardApplyState} from '../features/jobs/job-card-apply';
import {shareCandidateJob} from '../features/jobs/job-sharing';
import {getJobCardSkillDisplay} from '../features/jobs/job-card-skills';
import {useSavedJobs} from '../features/jobs/saved-jobs-provider';
import type {JobCardModel} from '../features/jobs/jobs.types';
import {CandidateEvaluationNotice} from './components/CandidateEvaluationNotice';
import {
  InterviewCardSkeleton,
  RecentApplicationsSkeleton,
  RecommendationSkeleton,
  SummaryGridSkeleton,
} from './components/DashboardSkeletons';
import {
  getDashboardHeroLayout,
  getDashboardResponsiveLayout,
  getDashboardSummaryGlyphSize,
  getDashboardSummaryIconRadius,
  getDashboardSummaryIconSize,
  getDashboardSummaryOverlap,
  getDashboardShortcutLayout,
} from './dashboard.layout';

const F = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

const C = {
  background: '#F7F8FC',
  card: '#FFFFFF',
  navy: '#00195E',
  blue: '#0051C8',
  brightBlue: '#146CFF',
  cyan: '#00C9F2',
  green: '#00C98B',
  purple: '#8B52F5',
  orange: '#FF7A00',
  red: '#F20D2F',
  ink: '#111318',
  muted: '#666C78',
  border: '#EAEDF3',
};

type DashboardHomeProps = {
  onEvaluationClose?: () => void;
  openEvaluation?: boolean;
  initialUser: CandidateUser;
  onLogout: () => Promise<void> | void;
  onNavigate?: (route: DashboardRoute) => void;
};

export type DashboardRoute =
  | '/profile'
  | '/(candidate)/(tabs)/jobs'
  | '/(candidate)/(tabs)/career'
  | '/(candidate)/(tabs)/notifications'
  | '/(candidate)/interviews'
  | '/(candidate)/performance'
  | '/(candidate)/jobs/saved';

const shortcutItems = [
  {label: 'Profil Saya', icon: 'person-outline' as const, route: '/profile'},
  {label: 'Lowongan Kerja', icon: 'briefcase-outline' as const, route: '/(candidate)/(tabs)/jobs'},
  {label: 'Lamaran Saya', icon: 'document-text-outline' as const, route: '/(candidate)/(tabs)/career'},
  {label: 'Performance', icon: 'stats-chart-outline' as const, route: '/(candidate)/performance'},
];

const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
function resolveMediaUrl(value: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;

  const serverUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/api\/?$/, '');
  return serverUrl ? `${serverUrl}/${value.replace(/^\//, '')}` : null;
}

function SectionHeader({compact = false, title, onPress}: {compact?: boolean; title: string; onPress: () => void}) {
  return (
    <View style={[styles.sectionHeader, compact && styles.sectionHeaderCompact]}>
      <Text numberOfLines={2} style={[styles.sectionTitle, compact && styles.sectionTitleCompact]}>{title}</Text>
      <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.seeAllButton}>
        <Text style={styles.seeAll}>Lihat semua</Text>
        <ActionChevron size={15} color={C.brightBlue} />
      </Pressable>
    </View>
  );
}

function DashboardHero({user, unread, onNavigate}: {user: CandidateUser; unread: number; onNavigate?: (route: DashboardRoute) => void}) {
  const insets = useSafeAreaInsets();
  const {width} = useWindowDimensions();
  const layout = getDashboardHeroLayout(width);
  const heroHeaderTop = insets.top + layout.headerTopPadding;
  const greetingBlockHeight = layout.compact ? 80 : layout.wide ? 109 : 94;
  const desiredGreetingTop = heroHeaderTop + layout.headerRowHeight + layout.headerGreetingGap;
  const latestGreetingTop = layout.heroHeight - getDashboardSummaryOverlap(width) - 12 - greetingBlockHeight;
  const greetingTop = Math.max(
    heroHeaderTop + layout.headerRowHeight + 4,
    Math.min(desiredGreetingTop, latestGreetingTop),
  );
  const firstName = user.full_name?.trim().split(/\s+/)[0] || 'Kandidat';
  const avatarUrl = resolveMediaUrl(user.avatar_url);
  const initials = user.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('') || 'HL';

  return (
    <ImageBackground
      source={require('../assets/dashboard_home.jpg')}
      resizeMode="cover"
      style={[styles.hero, {height: layout.heroHeight}]}
      imageStyle={styles.heroImage}
      accessibilityIgnoresInvertColors
      testID="dashboard-hero"
    >
      <View
        testID="dashboard-hero-header"
        style={[
          styles.heroHeader,
          {
            left: layout.horizontalPadding,
            right: layout.horizontalPadding,
            top: heroHeaderTop,
          },
        ]}
      >
        <Image
          source={require('../assets/HireLoopLogo.png')}
          resizeMode="contain"
          style={{width: layout.logoWidth, height: layout.logoHeight}}
          accessibilityLabel="HireLoop"
          testID="dashboard-hireloop-logo"
        />
        <View testID="dashboard-hero-actions" style={styles.heroActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${unread} notifikasi belum dibaca`}
            onPress={() => onNavigate?.('/(candidate)/(tabs)/notifications')}
            style={styles.notificationButton}
          >
            <Ionicons name="notifications" size={25} color="white" />
            {unread > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>{unread > 99 ? '99+' : unread}</Text>
              </View>
            )}
          </Pressable>
          <Pressable accessibilityLabel="Buka Profil Saya" accessibilityRole="button" onPress={() => onNavigate?.('/profile')} style={styles.avatarButton}>
            {avatarUrl ? (
              <Image source={{uri: avatarUrl}} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
      <View
        testID="dashboard-hero-copy"
        style={[
          styles.heroCopy,
          {
            left: layout.horizontalPadding,
            top: greetingTop,
            width: layout.compact ? '62%' : layout.wide ? '55%' : '58%',
          },
        ]}
      >
        <Text style={[styles.greetingTitle, layout.compact && styles.greetingTitleCompact, layout.wide && styles.greetingTitleWide]}>Hi, {firstName}</Text>
        <Text style={[styles.greetingSubtitle, layout.compact && styles.greetingSubtitleCompact, layout.wide && styles.greetingSubtitleWide]}>Temukan peluang terbaik{`\n`}untuk karirmu hari ini</Text>
      </View>
    </ImageBackground>
  );
}

export function SummaryCard({applications, fontScale = 1, interviewsCount, savedCount, viewportWidth}: {
  applications: CandidateApplication[];
  fontScale?: number;
  interviewsCount: number;
  savedCount: number;
  viewportWidth: number;
}) {
  const iconSize = getDashboardSummaryIconSize(viewportWidth);
  const iconRadius = getDashboardSummaryIconRadius(viewportWidth);
  const iconGlyphSize = getDashboardSummaryGlyphSize(viewportWidth);
  const overlap = getDashboardSummaryOverlap(viewportWidth);
  const responsive = getDashboardResponsiveLayout(viewportWidth);
  const summaryMinHeight = responsive.summaryItemMinHeight
    + Math.round(Math.max(0, Math.min(fontScale, 1.5) - 1) * 36);
  const summaryItems = [
    {label: 'Total Lamaran', value: applications.length, color: C.navy, icon: 'document-text' as const},
    {label: 'Dalam Seleksi', value: applications.filter(item => ['in-progress', 'transferred'].includes(item.state)).length, color: C.green, icon: 'people' as const},
    {label: 'Interview Mendatang', value: interviewsCount, color: C.purple, icon: 'calendar' as const},
    {label: 'Lowongan Disimpan', value: savedCount, color: C.orange, icon: 'bookmark' as const},
  ];

  return (
    <View testID="dashboard-summary-card" style={[styles.summaryGrid, {gap: responsive.summaryGap, marginTop: -overlap}]}>
      {summaryItems.map((item, index) => (
        <View
          key={item.label}
          testID={`dashboard-summary-item-${index}`}
          accessible
          accessibilityLabel={`${item.value} ${item.label}`}
          style={[
            styles.summaryItem,
            responsive.summaryStacked && styles.summaryItemStacked,
            {
              gap: responsive.summaryStacked ? 5 : responsive.compact ? 8 : 10,
              minHeight: summaryMinHeight,
              paddingHorizontal: responsive.summaryStacked ? 6 : responsive.compact ? 9 : 12,
              width: responsive.summaryItemWidth,
            },
          ]}
        >
          <View testID={`dashboard-summary-icon-shadow-${index}`} style={[styles.summaryIconShadow, {borderRadius: iconRadius, height: iconSize, shadowColor: item.color, width: iconSize}]}>
            <View testID={`dashboard-summary-icon-${index}`} style={[styles.summaryIcon, {backgroundColor: item.color, borderRadius: iconRadius}]}>
              <Ionicons name={item.icon} size={iconGlyphSize} color="white" />
            </View>
          </View>
          <View style={[styles.summaryCopy, responsive.summaryStacked && styles.summaryCopyStacked]}>
            <Text maxFontSizeMultiplier={1.35} numberOfLines={1} testID={`dashboard-summary-value-${index}`} style={[styles.summaryValue, responsive.compact && styles.summaryValueCompact]}>{item.value}</Text>
            <Text maxFontSizeMultiplier={1.35} testID={`dashboard-summary-label-${index}`} style={[styles.summaryLabel, responsive.compact && styles.summaryLabelCompact, responsive.summaryStacked && styles.summaryLabelStacked]}>{item.label}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function ProfileCompletionCard({completion, containerWidth = 390, onOpenProfile}: {completion: number; containerWidth?: number; onOpenProfile?: () => void}) {
  const compact = containerWidth < 380;

  if (completion >= 100) return null;

  return (
    <View style={[styles.profileCard, compact && styles.profileCardCompact]} testID="profile-completion-card">
      <View style={[styles.profileCopy, compact && styles.profileCopyCompact]}>
        <Text
          adjustsFontSizeToFit
          minimumFontScale={0.88}
          numberOfLines={1}
          style={[styles.profileTitle, compact && styles.profileTitleCompact]}
        >
          Lengkapi Profilmu
        </Text>
        <Text
          adjustsFontSizeToFit
          minimumFontScale={0.9}
          numberOfLines={3}
          style={[styles.profileDescription, compact && styles.profileDescriptionCompact]}
        >
          Lengkapi data dan pengalaman kerjamu untuk meningkatkan peluang dipanggil interview!
        </Text>
        <View
          style={[styles.profileProgress, compact && styles.profileProgressCompact]}
          testID="profile-completion-progress"
        >
          <View style={styles.progressHeader}>
            <View />
            <Text style={styles.progressValue}>{completion}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, {width: `${completion}%`}]} />
          </View>
        </View>
        <Pressable
          accessibilityLabel={`Lengkapi profil, kelengkapan saat ini ${completion} persen`}
          accessibilityRole="button"
          onPress={onOpenProfile}
          style={[styles.profileButton, compact && styles.profileButtonCompact]}
          testID="profile-completion-button"
        >
          <LinearGradient
            colors={['#0145C0', '#00205A']}
            end={{x: 1, y: 0}}
            start={{x: 0, y: 0}}
            style={styles.profileButtonGradient}
            testID="profile-completion-gradient"
          >
            <Text
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.2}
              minimumFontScale={0.9}
              numberOfLines={1}
              style={styles.profileButtonText}
            >
              Lengkapi sekarang
            </Text>
          </LinearGradient>
        </Pressable>
      </View>
      <Image
        accessibilityIgnoresInvertColors
        accessibilityLabel="Ilustrasi kelengkapan profil"
        resizeMode="contain"
        source={require('../assets/profil_complete.jpg')}
        style={[styles.profileIllustration, compact && styles.profileIllustrationCompact]}
        testID="profile-completion-illustration"
      />
    </View>
  );
}

function getRelativeDayLabel(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'Jadwal';

  const today = new Date();
  const currentDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const interviewDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const difference = Math.round((interviewDay - currentDay) / 86_400_000);

  if (difference === 0) return 'Hari ini';
  if (difference === 1) return 'Besok';
  return difference > 1 ? `${difference} hari lagi` : 'Terlewat';
}

function InterviewContent({compact, dateWidth, interview, onDetail, onJoin}: {
  compact: boolean;
  dateWidth: number;
  interview?: DashboardInterview;
  onDetail: (interview: DashboardInterview) => void;
  onJoin: (interview: DashboardInterview) => void;
}) {
  if (!interview) {
    return (
      <View style={styles.emptyActivity}>
        <Ionicons name="calendar-outline" size={30} color="#A3ADC0" />
        <Text style={styles.emptyTitle}>Belum ada interview mendatang</Text>
        <Text style={styles.emptyText}>Aktivitas terbaru akan tampil di bagian ini.</Text>
      </View>
    );
  }

  const date = new Date(`${interview.date}T00:00:00`);
  const day = Number.isNaN(date.getTime()) ? '--' : String(date.getDate()).padStart(2, '0');
  const month = Number.isNaN(date.getTime()) ? '---' : monthNames[date.getMonth()];

  return (
    <View style={styles.interviewContent}>
      <View testID="interview-date-block" style={[styles.dateBlock, {width: dateWidth}]}>
        <View testID="interview-date-primary" style={styles.datePrimary}>
          <InterviewDateDot />
          <Text maxFontSizeMultiplier={1.25} style={styles.dateDay}>{day}</Text>
          <Text maxFontSizeMultiplier={1.25} style={styles.dateMonth}>{month}</Text>
          <Text maxFontSizeMultiplier={1.2} numberOfLines={2} style={styles.dateRelative}>{getRelativeDayLabel(interview.date)}</Text>
        </View>
        <View testID="interview-date-footer" style={styles.dateFooter}>
          <Text maxFontSizeMultiplier={1.2} numberOfLines={2} style={styles.dateTime}>{interview.time ? `${interview.time} WIB` : 'Waktu menyusul'}</Text>
        </View>
      </View>
      <View style={[styles.interviewDetail, compact && styles.interviewDetailCompact]}>
        <View style={styles.activityTopline}>
          <Text maxFontSizeMultiplier={1.35} numberOfLines={2} style={[styles.activityRole, compact && styles.activityRoleCompact]}>{interview.role_taxonomy_name}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Lihat detail interview ${interview.role_taxonomy_name}`}
            hitSlop={8}
            onPress={() => onDetail(interview)}
            style={styles.activityChevron}
            testID="dashboard-interview-card-chevron"
          >
            <Ionicons name="chevron-forward" size={18} color="#0876E8" />
          </Pressable>
        </View>
        <Text maxFontSizeMultiplier={1.35} numberOfLines={2} style={styles.activityCompany}>{interview.company_name ?? 'HireLoop Recruitment'}</Text>
        <InterviewCardMode interview={interview} variant="dashboard" />
        <View style={[styles.interviewButtons, compact && styles.interviewButtonsCompact]}>
          {interview.mode === 'online' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Gabung interview ${interview.role_taxonomy_name}`}
              hitSlop={3}
              onPress={() => onJoin(interview)}
              style={[styles.joinButton, compact && styles.interviewButtonCompact]}
              testID="dashboard-interview-join-button"
            >
              <LinearGradient
                colors={['#0145C0', '#00205A']}
                end={{x: 1, y: 0}}
                start={{x: 0, y: 0}}
                style={styles.joinButtonGradient}
                testID="dashboard-interview-join-gradient"
              >
                <Text maxFontSizeMultiplier={1.3} numberOfLines={2} style={styles.joinButtonText}>Gabung Interview</Text>
              </LinearGradient>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${interview.mode === 'online' ? 'Lihat detail interview' : 'Lihat detail lokasi interview'} ${interview.role_taxonomy_name}`}
            hitSlop={3}
            onPress={() => onDetail(interview)}
            style={[
              styles.detailInterviewButton,
              compact && styles.interviewButtonCompact,
              interview.mode === 'offline' && styles.detailLocationButton,
            ]}
          >
            <Text maxFontSizeMultiplier={1.3} numberOfLines={2} style={styles.detailInterviewText}>{interview.mode === 'online' ? 'Detail' : 'Detail Lokasi'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function NearestInterviewCard({containerWidth = 390, interviews, onOpenAll}: {
  containerWidth?: number;
  interviews: DashboardInterview[];
  onOpenAll?: () => void;
}) {
  const responsive = getDashboardResponsiveLayout(containerWidth);
  const joinInterview = async (interview: DashboardInterview) => {
    try {
      await openInterviewDestination(interview);
    } catch (error) {
      Alert.alert('Tautan Tidak Dapat Dibuka', error instanceof Error ? error.message : 'Coba lagi beberapa saat lagi.');
    }
  };
  const openDetail = (interview: DashboardInterview) => {
    if (!openInterviewApplication(interview)) {
      Alert.alert('Detail Lamaran Belum Tersedia', 'Jadwal ini belum terhubung dengan data lamaran. Muat ulang setelah backend terbaru aktif.');
    }
  };

  return (
    <View>
      <SectionHeader compact={responsive.compact} title="Interview Terdekat" onPress={() => onOpenAll?.()} />
      <View style={[styles.interviewCard, responsive.compact && styles.interviewCardCompact]}>
        <InterviewContent
          compact={responsive.compact}
          dateWidth={responsive.interviewDateWidth}
          interview={interviews[0]}
          onDetail={openDetail}
          onJoin={interview => void joinInterview(interview)}
        />
      </View>
    </View>
  );
}

export function ShortcutGrid({containerWidth = 390, fontScale = 1, onNavigate}: {
  containerWidth?: number;
  fontScale?: number;
  onNavigate?: (route: DashboardRoute) => void;
} = {}) {
  const layout = getDashboardShortcutLayout(containerWidth, fontScale);
  return (
    <View>
      <Text style={[styles.sectionTitle, layout.compact && styles.sectionTitleCompact]}>Pintasan</Text>
      <View style={[styles.shortcuts, {columnGap: layout.gap, rowGap: layout.gap}]}>
        {shortcutItems.map(item => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={`Buka ${item.label}`}
            onPress={() => item.route
              ? onNavigate?.(item.route as DashboardRoute)
              : Alert.alert(item.label, `Halaman ${item.label} akan tersedia pada pembaruan berikutnya.`)}
            style={({pressed}) => [
              styles.shortcut,
              {
                minHeight: layout.minHeight,
                paddingHorizontal: layout.paddingHorizontal,
                paddingVertical: layout.paddingVertical,
                width: layout.tileWidth,
              },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={item.icon} size={layout.iconSize} color={C.brightBlue} />
            <Text
              adjustsFontSizeToFit
              ellipsizeMode="tail"
              maxFontSizeMultiplier={layout.maxFontSizeMultiplier}
              minimumFontScale={0.82}
              numberOfLines={item.label.includes(' ') ? 2 : 1}
              style={[
                styles.shortcutLabel,
                {
                  fontSize: layout.labelFontSize,
                  lineHeight: layout.labelLineHeight,
                  marginTop: layout.labelGap,
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function RecentApplicationsCard({applications, containerWidth = 390, onOpen, onOpenAll}: {
  applications: CandidateApplication[];
  containerWidth?: number;
  onOpen?: (application: CandidateApplication) => void;
  onOpenAll?: () => void;
}) {
  const compact = containerWidth < 360;
  const recent = [...applications]
    .sort((left, right) => (Date.parse(right.updatedAt ?? right.submittedAt ?? '') || 0) - (Date.parse(left.updatedAt ?? left.submittedAt ?? '') || 0))
    .slice(0, 3);

  return (
    <View testID="dashboard-recent-applications">
      <SectionHeader compact={compact} title="Lamaran Terbaru" onPress={() => onOpenAll?.()} />
      <View style={styles.recentApplicationsCard}>
        {!recent.length && (
          <View style={styles.recentEmpty}>
            <Ionicons name="document-text-outline" size={29} color="#93A1B6" />
            <Text style={styles.emptyTitle}>Belum ada lamaran</Text>
            <Text style={styles.emptyText}>Lamaran yang kamu kirim akan tampil di bagian ini.</Text>
          </View>
        )}
        {recent.map((application, index) => {
          const presentation = applicationStatePresentation(application.state, application.currentStageLabel);
          return (
            <Pressable
              key={application.applicationId}
              accessibilityRole="button"
              accessibilityLabel={`${application.title} di ${application.company}, ${presentation.label}`}
              onPress={() => onOpen?.(application)}
              style={({pressed}) => [styles.recentApplicationRow, compact && styles.recentApplicationRowCompact, index < recent.length - 1 && styles.recentApplicationDivider, pressed && styles.pressed]}
            >
              <View
                accessibilityLabel={`Ikon perusahaan ${application.company}`}
                style={[styles.recentCompanyLogo, compact && styles.recentCompanyLogoCompact]}
                testID="recent-application-company-icon"
              >
                <Ionicons name="business-outline" size={compact ? 22 : 25} color={C.brightBlue} />
              </View>
              <View style={styles.recentApplicationCopy}>
                <Text numberOfLines={1} style={styles.recentApplicationTitle}>{application.title}</Text>
                <View style={styles.recentCompanyRow}>
                  <Text numberOfLines={1} style={styles.recentCompanyName}>{application.company}</Text>
                </View>
                <Text style={styles.recentApplicationDate}>{formatApplicationDate(application.updatedAt ?? application.submittedAt, false)}</Text>
                {compact ? (
                  <View style={[styles.recentStatus, styles.recentStatusCompact, styles.recentStatusInline, {backgroundColor: presentation.background}]}>
                    <View style={[styles.recentStatusDot, {backgroundColor: presentation.color}]} />
                    <Text numberOfLines={1} style={[styles.recentStatusText, {color: presentation.color}]}>{presentation.label}</Text>
                  </View>
                ) : null}
              </View>
              {!compact ? (
                <View style={[styles.recentStatus, {backgroundColor: presentation.background}]}>
                  <View style={[styles.recentStatusDot, {backgroundColor: presentation.color}]} />
                  <Text numberOfLines={1} style={[styles.recentStatusText, {color: presentation.color}]}>{presentation.label}</Text>
                </View>
              ) : null}
              <Ionicons name="chevron-forward" size={19} color={C.brightBlue} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function JobCard({birthDate, refreshCandidate, compact = false, job, width, saved, applied = false, applyBlocked = false, onApply, onOpen, onShare, onToggleSaved}: {
  compact?: boolean;
  job: JobCardModel;
  width: number;
  saved: boolean;
  applied?: boolean;
  birthDate?: string | null;
  refreshCandidate?: RefreshCandidate;
  applyBlocked?: boolean;
  onApply: () => void;
  onOpen: () => void;
  onShare: () => Promise<boolean> | boolean | void;
  onToggleSaved: () => void;
}) {
  const [shared, setShared] = useState(false);
  const {overflowLabel, visibleSkills} = getJobCardSkillDisplay(job.skills);
  const workMode = job.workType || 'On Site';
  const applyButton = getJobCardApplyState(applied, applyBlocked);
  const age = useApplicationAge();
  const applyUnavailable = age.checking || applied || applyBlocked || !job.active;

  const cardContent = (
    <>
      <View style={styles.jobHeader}>
        <View style={styles.jobCategoryIcon}>
          <Ionicons name="business-outline" size={25} color={C.brightBlue} />
        </View>
        <View style={styles.jobTitleWrap}>
          <Text numberOfLines={1} style={styles.jobTitle}>{job.title}</Text>
          <Text numberOfLines={1} style={styles.companyName}>{job.company}</Text>
        </View>
        <View style={styles.jobActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Hapus dari tersimpan' : 'Simpan lowongan'}
            accessibilityState={{selected: saved}}
            onPress={event => {
              event.stopPropagation();
              onToggleSaved();
            }}
            hitSlop={8}
            style={({pressed}) => [styles.jobActionIconButton, saved && styles.jobActionIconButtonActive, pressed && styles.jobActionIconButtonPressed]}
            testID="dashboard-job-bookmark-button"
          >
            <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={20} color={saved ? C.brightBlue : '#63728A'} testID="dashboard-job-bookmark-icon" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shared ? 'Lowongan telah dibagikan' : 'Bagikan lowongan'}
            onPress={event => {
              event.stopPropagation();
              const result = onShare();
              if (result instanceof Promise) {
                void result.then(didShare => {
                  if (didShare !== false) setShared(true);
                });
              } else if (result !== false) {
                setShared(true);
              }
            }}
            hitSlop={8}
            style={({pressed}) => [styles.jobActionIconButton, shared && styles.jobActionIconButtonActive, pressed && styles.jobActionIconButtonPressed]}
            testID="dashboard-job-share-button"
          >
            <Ionicons name={shared ? 'share-social' : 'share-social-outline'} size={20} color={shared ? C.brightBlue : '#63728A'} testID="dashboard-job-share-icon" />
          </Pressable>
        </View>
      </View>

      <View style={styles.jobBadgeRow}>
        <View style={[styles.activeBadge, !job.active && styles.inactiveBadge]}>
          <Text style={[styles.activeBadgeText, !job.active && styles.inactiveBadgeText]}>{job.active ? 'Aktif' : 'Tidak aktif'}</Text>
        </View>
        {job.urgent && (
          <View style={styles.urgentBadge}>
            <Ionicons name="flame" size={12} color="#FF3B48" />
            <Text style={styles.urgentText}>Dibutuhkan Segera</Text>
          </View>
        )}
      </View>

      <View style={styles.metaRow}>
        <Ionicons name="location-outline" size={16} color={C.brightBlue} />
        <Text numberOfLines={1} style={styles.metaText}>{job.location}</Text>
        <Text style={styles.metaDot}>{'\u2022'}</Text>
        <Ionicons name="briefcase-outline" size={16} color={C.brightBlue} />
        <Text style={styles.metaText}>{job.contractType}</Text>
        <View style={styles.metaSeparator} />
        <Text numberOfLines={1} style={styles.metaText}>{workMode}</Text>
      </View>
      <View style={styles.salaryRow}>
        <Ionicons name="cash-outline" size={16} color={C.blue} />
        <Text numberOfLines={1} style={styles.salaryText}>{job.salary}</Text>
      </View>

      <View style={styles.skillWrap}>
        {visibleSkills.map(skill => <View key={skill} style={styles.skillChip}><Text style={styles.skillText}>{skill}</Text></View>)}
        {overflowLabel && <View style={styles.skillChip}><Text style={styles.skillText}>{overflowLabel}</Text></View>}
      </View>

      <View style={styles.jobStats}>
        <View style={styles.jobStatItem}>
          <Ionicons name="people-outline" size={18} color="#52627A" />
          <View>
            <Text style={styles.jobStatValue}>{job.applicantsCount}</Text>
            <Text style={styles.jobStatLabel}>Total Pelamar</Text>
          </View>
        </View>
        <View style={styles.jobStatDivider} />
        <View style={styles.jobDeadline}>
          <Ionicons name="calendar-outline" size={17} color="#52627A" />
          <Text numberOfLines={1} style={styles.jobDeadlineText}>{job.closingLabel}</Text>
        </View>
      </View>

      <View style={styles.jobDivider} />
      <View style={styles.timestamps} testID="dashboard-job-timestamps">
        <Text style={styles.timestamp}>{job.publishedLabel}</Text>
        <Text style={styles.timestampDot}>{'\u2022'}</Text>
        <Text style={styles.timestamp}>{job.updatedLabel}</Text>
      </View>
    </>
  );

  return (
    <View style={[styles.jobCard, compact && styles.jobCardCompact, {width}]} testID="dashboard-job-card">
      <Pressable accessibilityRole="button" accessibilityLabel={`Lowongan ${job.title} di ${job.company}`} onPress={onOpen}>
        {cardContent}
      </Pressable>

      {age.popup}
      <View style={[styles.jobButtons, compact && styles.jobButtonsCompact]}>
        <Pressable
          accessibilityLabel={applyButton.accessibilityLabel}
          accessibilityRole="button"
          accessibilityState={{disabled: applyUnavailable}}
          disabled={applyUnavailable}
          onPress={() => void age.checkAndOpen(job, refreshCandidate, birthDate, onApply)}
          style={[styles.applyButton, compact && styles.jobActionButtonCompact, !job.active && !applied && styles.disabledApplyButton]}
          testID="dashboard-job-apply-button"
        >
          <LinearGradient
            colors={applyButton.colors}
            end={{x: 1, y: 0}}
            start={{x: 0, y: 0}}
            style={styles.applyButtonGradient}
            testID="dashboard-job-apply-gradient"
          >
            {applyButton.blocked && <Ionicons name="shield-checkmark-outline" size={16} color="white" />}
            <Text style={styles.applyButtonText}>{applyButton.label}</Text>
          </LinearGradient>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onOpen}
          hitSlop={8}
          style={[styles.detailButton, compact && styles.jobActionButtonCompact]}
          testID="dashboard-job-detail-button"
        >
          <Text style={styles.detailButtonText}>Lihat Detail</Text>
          <ActionChevron size={18} color={C.blue} />
        </Pressable>
      </View>
    </View>
  );
}

export default function DashboardHome({initialUser, onEvaluationClose, onNavigate, openEvaluation = false}: DashboardHomeProps) {
  const {fontScale, width: viewportWidth} = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
  const width = measuredWidth ?? Math.min(viewportWidth, 720);
  const responsive = getDashboardResponsiveLayout(width);
  const {
    applications,
    applicationsLoading,
    candidate,
    refreshCandidate,
    interviews,
    interviewsLoading,
    jobs,
    unread,
    profileCompletion,
    profileLoading,
    jobsLoading,
    refreshing,
    error,
    refresh,
  } = useDashboardHome();
  const {hydrated: savedHydrated, isSaved, savedCount, toggleSaved} = useSavedJobs();
  const cardWidth = responsive.jobCardWidth;
  const summaryLoading = applicationsLoading || interviewsLoading || !savedHydrated;
  const applyBlocked = isCandidateTier2Banned(candidate ?? initialUser);

  const recommendationContent = useMemo(() => {
    if (jobsLoading) {
      return <RecommendationSkeleton cardWidth={cardWidth} compact={responsive.compact} />;
    }

    if (!jobs.length) {
      return (
        <View style={styles.emptyJobs}>
          <Ionicons name="search-outline" size={31} color="#A3ADC0" />
          <Text style={styles.emptyTitle}>Belum ada rekomendasi</Text>
          <Text style={styles.emptyText}>Lengkapi preferensi pekerjaan untuk mendapatkan rekomendasi.</Text>
        </View>
      );
    }

    const appliedJobKeys = getAppliedJobKeys(applications);
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.jobsContent}
        snapToInterval={cardWidth + 14}
        decelerationRate="fast"
      >
        {jobs.map(job => (
          <JobCard
            key={job.key}
            compact={responsive.compact}
            job={job}
            width={cardWidth}
            saved={isSaved(job.key)}
            applied={appliedJobKeys.has(job.key)}
            refreshCandidate={refreshCandidate}
            applyBlocked={applyBlocked}
            onApply={() => router.push({pathname: '/(candidate)/jobs/[source]/[id]', params: {source: job.source, id: String(job.id)}} as never)}
            onOpen={() => router.push({pathname: '/(candidate)/jobs/[source]/[id]', params: {source: job.source, id: String(job.id)}} as never)}
            onShare={() => shareCandidateJob(job).catch(error => {
              Alert.alert('Gagal Membagikan Lowongan', error instanceof Error ? error.message : 'Coba lagi beberapa saat lagi.');
              return false;
            })}
            onToggleSaved={() => toggleSaved(job)}
          />
        ))}
      </ScrollView>
    );
  }, [applications, applyBlocked, refreshCandidate, cardWidth, isSaved, jobs, jobsLoading, responsive.compact, toggleSaved]);

  return (
    <View
      style={styles.screen}
      onLayout={event => {
        const nextWidth = Math.round(event.nativeEvent.layout.width);
        if (nextWidth > 0) setMeasuredWidth(current => current === nextWidth ? current : nextWidth);
      }}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={C.blue} colors={[C.blue]} />}
        contentContainerStyle={styles.scrollContent}
      >
        <DashboardHero user={candidate ?? initialUser} unread={unread} onNavigate={onNavigate} />
        <View style={[styles.content, {gap: responsive.sectionGap, paddingHorizontal: responsive.contentPadding}]}>
          {summaryLoading ? (
            <View style={{marginTop: -getDashboardSummaryOverlap(width)}}>
              <SummaryGridSkeleton compact={responsive.compact} gap={responsive.summaryGap} minHeight={responsive.summaryItemMinHeight} />
            </View>
          ) : (
            <SummaryCard
              applications={applications}
              fontScale={fontScale}
              interviewsCount={interviews.length}
              savedCount={savedCount}
              viewportWidth={width}
            />
          )}

          <RecruitmentCarousel />

          {!!error && (
            <Pressable accessibilityRole="button" onPress={() => void refresh()} style={[styles.errorBanner, responsive.compact && styles.errorBannerCompact]}>
              <Ionicons name="cloud-offline-outline" size={20} color="#A35A00" />
              <Text style={styles.errorText}>{error}</Text>
              <Text style={styles.retryText}>Coba lagi</Text>
            </Pressable>
          )}

          <CandidateEvaluationNotice
            initiallyVisible={openEvaluation}
            notice={candidate?.blacklist_info ?? initialUser.blacklist_info ?? null}
            onInitialOpenHandled={onEvaluationClose}
          />
          {interviewsLoading
            ? <InterviewCardSkeleton compact={responsive.compact} dateWidth={responsive.interviewDateWidth} />
            : <NearestInterviewCard
                containerWidth={width}
                interviews={interviews}
                onOpenAll={() => onNavigate?.('/(candidate)/interviews')}
              />}
          {profileLoading
            ? <View style={[styles.profileCompletionLoading, {height: responsive.compact ? 182 : 190}]} />
            : <ProfileCompletionCard completion={profileCompletion} containerWidth={width} onOpenProfile={() => onNavigate?.('/profile')} />}
          <ShortcutGrid containerWidth={width} fontScale={fontScale} onNavigate={onNavigate} />
          {applicationsLoading ? (
            <RecentApplicationsSkeleton compact={responsive.compact} />
          ) : (
            <RecentApplicationsCard
              applications={applications}
              containerWidth={width}
              onOpen={application => router.push(applicationDetailRoute(application, canCompleteApplicationRequirements(application)))}
              onOpenAll={() => onNavigate?.('/(candidate)/(tabs)/career')}
            />
          )}

          {jobsLoading ? recommendationContent : (
            <View>
              <SectionHeader compact={responsive.compact} title="Rekomendasi Pekerjaan" onPress={() => onNavigate?.('/(candidate)/(tabs)/jobs')} />
              {recommendationContent}
            </View>
          )}

        </View>
      </ScrollView>
    </View>
  );
}

const cardShadow = {
  shadowColor: '#152C5B',
  shadowOffset: {width: 0, height: 3},
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

const shortcutShadow = {
  shadowColor: '#36517F',
  shadowOffset: {width: 0, height: 2},
  shadowOpacity: 0.06,
  shadowRadius: 6,
  elevation: 2,
};

const styles = StyleSheet.create({
  profileCompletionLoading: {borderRadius: 20, backgroundColor: '#E8EDF5'},
  screen: {flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', backgroundColor: C.background},
  scrollContent: {paddingBottom: 24},
  hero: {width: '100%', overflow: 'hidden'},
  heroImage: {backgroundColor: C.navy},
  heroHeader: {position: 'absolute', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2},
  heroCopy: {position: 'absolute', alignItems: 'flex-start'},
  heroActions: {minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12},
  notificationButton: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  notificationBadge: {position: 'absolute', top: 0, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: 'white'},
  notificationBadgeText: {fontFamily: F.bold, fontSize: 10, color: 'white'},
  avatarButton: {width: 44, height: 44, borderRadius: 22},
  avatar: {width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'white'},
  avatarFallback: {width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'white', backgroundColor: '#E7F0FF', alignItems: 'center', justifyContent: 'center'},
  avatarText: {fontFamily: F.bold, fontSize: 15, color: C.blue},
  greetingTitle: {fontFamily: F.bold, fontSize: 36, lineHeight: 43, color: 'white', letterSpacing: -1.2, textAlign: 'left'},
  greetingTitleCompact: {fontSize: 30, lineHeight: 37},
  greetingTitleWide: {fontSize: 42, lineHeight: 50},
  greetingSubtitle: {fontFamily: F.regular, fontSize: 14, lineHeight: 22, color: 'rgba(255,255,255,0.92)', marginTop: 7},
  greetingSubtitleCompact: {fontSize: 12, lineHeight: 19, marginTop: 5},
  greetingSubtitleWide: {fontSize: 16, lineHeight: 26},
  content: {paddingHorizontal: 20, gap: 28},
  summaryGrid: {zIndex: 3, elevation: 6, flexDirection: 'row', flexWrap: 'wrap'},
  summaryItem: {...cardShadow, minWidth: 0, minHeight: 94, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'white', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 14},
  summaryItemStacked: {flexDirection: 'column', justifyContent: 'center', paddingVertical: 10},
  summaryIconShadow: {flexShrink: 0, shadowOffset: {width: 0, height: 3}, shadowOpacity: 0.22, shadowRadius: 5, elevation: 3},
  summaryIcon: {width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  summaryCopy: {flex: 1, minWidth: 0},
  summaryCopyStacked: {flex: 0, width: '100%', alignItems: 'center'},
  summaryValue: {fontFamily: F.bold, fontSize: 24, lineHeight: 29, color: C.ink},
  summaryValueCompact: {fontSize: 21, lineHeight: 25},
  summaryLabel: {fontFamily: F.medium, fontSize: 10.5, lineHeight: 14, color: '#252A35'},
  summaryLabelCompact: {fontSize: 9, lineHeight: 12},
  summaryLabelStacked: {textAlign: 'center'},
  errorBanner: {flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#FFF5E7', borderRadius: 13, padding: 13, marginTop: -8},
  errorBannerCompact: {alignItems: 'flex-start', flexWrap: 'wrap'},
  errorText: {fontFamily: F.regular, fontSize: 11, lineHeight: 16, color: '#805219', flex: 1},
  retryText: {fontFamily: F.bold, fontSize: 10, color: C.blue},
  profileCard: {...cardShadow, position: 'relative', minHeight: 190, overflow: 'hidden', borderRadius: 18, backgroundColor: 'white', padding: 16},
  profileCardCompact: {minHeight: 182, padding: 14},
  profileCopy: {width: '100%', minWidth: 0, zIndex: 2, paddingRight: 132},
  profileCopyCompact: {paddingRight: 104},
  profileTitle: {fontFamily: F.bold, fontSize: 17, lineHeight: 22, color: C.ink},
  profileTitleCompact: {fontSize: 15.5, lineHeight: 20},
  profileDescription: {fontFamily: F.regular, fontSize: 10.5, lineHeight: 15, color: '#333943', marginTop: 5},
  profileDescriptionCompact: {fontSize: 9.5, lineHeight: 14},
  profileProgress: {width: '100%', maxWidth: 190, marginTop: 5},
  profileProgressCompact: {maxWidth: 160},
  progressHeader: {minHeight: 18, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between'},
  progressValue: {fontFamily: F.bold, fontSize: 13, lineHeight: 17, color: C.ink},
  progressTrack: {height: 6, borderRadius: 5, backgroundColor: '#EEF0F4', marginTop: 3, width: '100%', overflow: 'hidden'},
  progressFill: {height: '100%', borderRadius: 5, backgroundColor: C.blue},
  profileButton: {width: '100%', maxWidth: 170, minHeight: 42, borderRadius: 10, alignSelf: 'flex-start', marginTop: 12, overflow: 'hidden'},
  profileButtonCompact: {maxWidth: 148, minHeight: 42},
  profileButtonGradient: {width: '100%', minHeight: 42, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', justifyContent: 'center'},
  profileButtonText: {fontFamily: F.semibold, fontSize: 11, lineHeight: 16, color: 'white', textAlign: 'center'},
  profileIllustration: {position: 'absolute', right: 6, bottom: 0, width: 136, height: 170},
  profileIllustrationCompact: {right: 2, width: 104, height: 130},
  interviewCard: {...cardShadow, backgroundColor: 'white', borderRadius: 18, padding: 10, marginTop: 13, overflow: 'hidden'},
  interviewCardCompact: {padding: 8},
  interviewContent: {flexDirection: 'row', alignItems: 'stretch', minHeight: 112},
  dateBlock: {width: 72, minHeight: 112, alignSelf: 'stretch', borderRadius: 11, backgroundColor: '#0643AA', overflow: 'hidden'},
  datePrimary: {flex: 1, width: '100%', backgroundColor: '#0643AA', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, paddingTop: 6, paddingBottom: 5},
  dateFooter: {width: '100%', minHeight: 27, backgroundColor: '#D9E8FF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, paddingVertical: 4},
  dateDay: {fontFamily: F.bold, fontSize: 24, lineHeight: 27, color: 'white'},
  dateMonth: {fontFamily: F.regular, fontSize: 12.5, color: 'white'},
  dateRelative: {fontFamily: F.medium, fontSize: 8, lineHeight: 11, color: 'rgba(255,255,255,0.9)', marginTop: 3, textAlign: 'center'},
  dateTime: {fontFamily: F.medium, fontSize: 8, lineHeight: 11, color: '#061A4D', textAlign: 'center'},
  interviewDetail: {position: 'relative', flex: 1, minWidth: 0, paddingLeft: 10},
  interviewDetailCompact: {paddingLeft: 7},
  activityTopline: {minWidth: 0, flexDirection: 'row', alignItems: 'flex-start'},
  activityRole: {minWidth: 0, fontFamily: F.bold, fontSize: 14, lineHeight: 18, color: C.ink, flex: 1},
  activityRoleCompact: {fontSize: 12.5, lineHeight: 16},
  activityChevron: {width: 24, height: 24, marginLeft: 2, alignItems: 'center', justifyContent: 'center'},
  activityCompany: {fontFamily: F.regular, fontSize: 9, lineHeight: 13, color: C.muted, marginTop: 1},
  interviewButtons: {flexDirection: 'row', gap: 6, marginTop: 'auto', paddingTop: 6},
  interviewButtonsCompact: {flexDirection: 'row', gap: 6},
  interviewButtonCompact: {minHeight: 38},
  joinButton: {flex: 1.5, minHeight: 38, borderRadius: 8, overflow: 'hidden'},
  joinButtonGradient: {flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6},
  joinButtonText: {fontFamily: F.semibold, fontSize: 9, lineHeight: 13, color: 'white', textAlign: 'center'},
  detailInterviewButton: {flex: 1, minHeight: 38, borderRadius: 8, backgroundColor: '#EEF3FC', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6},
  detailLocationButton: {flex: 1, backgroundColor: '#F1ECFF'},
  detailInterviewText: {fontFamily: F.semibold, fontSize: 9, lineHeight: 13, color: C.blue, textAlign: 'center'},
  emptyActivity: {minHeight: 130, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 25},
  emptyTitle: {fontFamily: F.semibold, fontSize: 13, color: C.ink, marginTop: 9, textAlign: 'center'},
  emptyText: {fontFamily: F.regular, fontSize: 10.5, lineHeight: 16, color: C.muted, marginTop: 4, textAlign: 'center'},
  sectionHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  sectionHeaderCompact: {alignItems: 'flex-start'},
  sectionTitle: {flex: 1, minWidth: 0, fontFamily: F.bold, fontSize: 19, color: C.ink},
  sectionTitleCompact: {fontSize: 16, lineHeight: 21},
  seeAllButton: {minHeight: 36, flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 6},
  seeAll: {fontFamily: F.semibold, fontSize: 10, color: C.blue},
  shortcuts: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 15},
  shortcut: {...shortcutShadow, flexGrow: 0, flexShrink: 0, borderRadius: 14, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center'},
  shortcutLabel: {width: '100%', fontFamily: F.medium, color: '#164DB7', textAlign: 'center'},
  recentApplicationsCard: {...cardShadow, backgroundColor: 'white', borderRadius: 18, marginTop: 14, paddingHorizontal: 16, overflow: 'hidden'},
  recentEmpty: {minHeight: 140, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24},
  recentApplicationRow: {minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 12},
  recentApplicationRowCompact: {alignItems: 'flex-start', gap: 7},
  recentApplicationDivider: {borderBottomWidth: 1, borderBottomColor: C.border},
  recentCompanyLogo: {width: 48, height: 48, borderRadius: 13, backgroundColor: '#EDF5FF', alignItems: 'center', justifyContent: 'center', flexShrink: 0},
  recentCompanyLogoCompact: {width: 42, height: 42, borderRadius: 12},
  recentApplicationCopy: {flex: 1, minWidth: 0},
  recentApplicationTitle: {fontFamily: F.bold, fontSize: 13.5, lineHeight: 18, color: C.ink},
  recentCompanyRow: {flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2},
  recentCompanyName: {fontFamily: F.regular, fontSize: 10.5, lineHeight: 15, color: C.muted, flexShrink: 1},
  recentApplicationDate: {fontFamily: F.regular, fontSize: 9, lineHeight: 13, color: '#8A919D', marginTop: 1},
  recentStatus: {maxWidth: 116, minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 16, paddingHorizontal: 10, flexShrink: 0},
  recentStatusCompact: {maxWidth: 86, gap: 4, paddingHorizontal: 7},
  recentStatusInline: {alignSelf: 'flex-start', marginTop: 7},
  recentStatusScreening: {backgroundColor: '#EAF2FF'},
  recentStatusApplied: {backgroundColor: '#F0F2F5'},
  recentStatusDot: {width: 7, height: 7, borderRadius: 4},
  recentStatusDotScreening: {backgroundColor: C.brightBlue},
  recentStatusDotApplied: {backgroundColor: '#8A919D'},
  recentStatusText: {fontFamily: F.semibold, fontSize: 8.5},
  recentStatusTextScreening: {color: C.brightBlue},
  recentStatusTextApplied: {color: '#69717D'},
  pressed: {opacity: 0.78, transform: [{scale: 0.98}]},
  jobsContent: {paddingTop: 16, paddingBottom: 8, gap: 14, paddingRight: 18},
  loadingJobs: {height: 210, alignItems: 'center', justifyContent: 'center', gap: 9},
  loadingText: {fontFamily: F.regular, fontSize: 11, color: C.muted},
  emptyJobs: {height: 185, backgroundColor: 'white', borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 35, marginTop: 16},
  jobCard: {...cardShadow, backgroundColor: 'white', borderRadius: 18, borderWidth: 1, borderColor: '#EDF1F7', padding: 17, minHeight: 440},
  jobCardCompact: {padding: 14, minHeight: 390},
  jobHeader: {flexDirection: 'row', alignItems: 'center', gap: 10},
  jobCategoryIcon: {width: 48, height: 48, borderRadius: 12, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center', flexShrink: 0},
  jobTitleWrap: {flex: 1},
  jobTitle: {fontFamily: F.bold, fontSize: 15.5, lineHeight: 20, color: C.ink},
  companyName: {fontFamily: F.regular, fontSize: 10.5, color: C.muted, marginTop: 3},
  jobActions: {flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0},
  jobActionIconButton: {width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center'},
  jobActionIconButtonActive: {backgroundColor: '#EDF5FF'},
  jobActionIconButtonPressed: {opacity: 0.68},
  jobBadgeRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 16},
  activeBadge: {borderRadius: 14, backgroundColor: '#E5FAF1', paddingHorizontal: 12, paddingVertical: 6},
  activeBadgeText: {fontFamily: F.semibold, fontSize: 9, color: '#00A968'},
  inactiveBadge: {backgroundColor: '#EEF0F4'},
  inactiveBadgeText: {color: '#747C89'},
  urgentBadge: {flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFF0F2', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6},
  urgentText: {fontFamily: F.medium, fontSize: 8.5, color: '#FF3B48'},
  metaRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 16},
  metaText: {fontFamily: F.regular, fontSize: 9.5, color: '#52627A', maxWidth: 145},
  metaDot: {fontFamily: F.regular, color: '#A8B2C1', marginHorizontal: 2},
  metaSeparator: {width: 1, height: 16, backgroundColor: '#D9DFE8', marginHorizontal: 3},
  salaryRow: {flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 11},
  salaryText: {fontFamily: F.semibold, fontSize: 11.5, color: '#074FE6', flex: 1},
  skillWrap: {flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 17},
  skillChip: {backgroundColor: '#EEF4FF', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6},
  skillText: {fontFamily: F.medium, fontSize: 8.5, color: '#2261D6'},
  jobStats: {flexDirection: 'row', alignItems: 'center', marginTop: 18, minHeight: 43},
  jobStatItem: {flexDirection: 'row', alignItems: 'center', gap: 7, paddingRight: 14},
  jobStatValue: {fontFamily: F.semibold, fontSize: 10, color: C.ink},
  jobStatLabel: {fontFamily: F.regular, fontSize: 7.5, color: '#8892A2', marginTop: 1},
  jobStatDivider: {width: 1, height: 34, backgroundColor: '#E3E7EE'},
  jobDeadline: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 14},
  jobDeadlineText: {fontFamily: F.regular, fontSize: 9, color: '#68768B', flex: 1},
  timestamps: {flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12},
  timestamp: {fontFamily: F.medium, fontSize: 8, color: '#00A968'},
  timestampDot: {fontFamily: F.regular, color: '#CDD1D8'},
  jobDivider: {height: 1, backgroundColor: C.border, marginVertical: 14},
  jobButtons: {flexDirection: 'row', alignItems: 'center', gap: 8},
  jobButtonsCompact: {flexDirection: 'column', alignItems: 'stretch'},
  jobActionButtonCompact: {flex: 0, width: '100%', minHeight: 47},
  applyButton: {flex: 1.7, minHeight: 47, overflow: 'hidden', borderRadius: 10},
  applyButtonGradient: {flex: 1, width: '100%', flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12},
  disabledApplyButton: {opacity: 0.5},
  applyButtonText: {fontFamily: F.bold, fontSize: 12.5, color: 'white'},
  detailButton: {flex: 1, minHeight: 47, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4},
  detailButtonText: {fontFamily: F.bold, fontSize: 12.5, color: C.blue, textAlign: 'center'},
  bottomNav: {...cardShadow, minHeight: 68, backgroundColor: 'white', borderTopWidth: 1, borderTopColor: '#EFF1F5', flexDirection: 'row', paddingTop: 9, paddingHorizontal: 7},
  bottomNavItem: {flex: 1, minHeight: 49, alignItems: 'center', justifyContent: 'center', gap: 3},
  bottomLabel: {fontFamily: F.medium, fontSize: 8.5, color: '#A1A7B2'},
  bottomLabelActive: {fontFamily: F.bold, color: C.blue},
  bottomBadge: {position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: C.red, right: -1, top: 0, borderWidth: 1, borderColor: 'white'},
});
