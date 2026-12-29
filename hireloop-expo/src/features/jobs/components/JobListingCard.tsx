import {ageError} from '../../identity';
import Ionicons from '@expo/vector-icons/Ionicons';
import {ActionChevron} from '../../../shared/components/ActionChevron';
import {LinearGradient} from 'expo-linear-gradient';
import React, {useState} from 'react';
import {Alert, Pressable, StyleSheet, Text, View, useWindowDimensions} from 'react-native';

import type {CandidateJobCard} from '../jobs.types';
import {getJobCardApplyState} from '../job-card-apply';
import {getJobCardSkillDisplay} from '../job-card-skills';
import type {JobsIconLayout} from '../jobs-header.layout';
import {JOBS_COLORS, JOBS_FONTS, jobsCardShadow} from './jobs.ui';

type JobListingCardProps = {
  iconLayout: JobsIconLayout;
  job: CandidateJobCard;
  saved: boolean;
  applied?: boolean;
  birthDate?: string | null;
  applyBlocked?: boolean;
  onOpen: () => void;
  onApply: () => void;
  onToggleSaved: () => void;
  onShare: () => Promise<boolean> | boolean | void;
};

function MetaItem({icon, label, size}: {icon: React.ComponentProps<typeof Ionicons>['name']; label: string; size: number}) {
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={size} color={JOBS_COLORS.blue} />
      <Text maxFontSizeMultiplier={1.35} numberOfLines={2} style={styles.metaText}>{label}</Text>
    </View>
  );
}

export function JobListingCard({
  iconLayout,
  job,
  saved,
  applied = false,
  birthDate,
  applyBlocked = false,
  onOpen,
  onApply,
  onToggleSaved,
  onShare,
}: JobListingCardProps) {
  const [shared, setShared] = useState(false);
  const {fontScale, width} = useWindowDimensions();
  const compact = width < 360 || fontScale >= 1.2;
  const {overflowLabel, visibleSkills} = getJobCardSkillDisplay(job.skills);
  const applyButton = getJobCardApplyState(applied, applyBlocked);
  const applyUnavailable = applied || applyBlocked || !job.active;

  const ageWarning = birthDate ? ageError(birthDate, job) : '';
  const cardContent = (
    <>
      <View style={styles.header}>
        <View style={[styles.companyIcon, {height: iconLayout.companyContainerSize, width: iconLayout.companyContainerSize}]}>
          <Ionicons name="business-outline" size={iconLayout.companyIconSize} color={JOBS_COLORS.blue} />
        </View>
        <View style={styles.titleCopy}>
          <Text numberOfLines={2} style={styles.title}>{job.title}</Text>
          <Text numberOfLines={1} style={styles.company}>{job.company}</Text>
          {!!job.ageLabel && <Text style={styles.company}>{job.ageLabel}</Text>}
          {!!ageWarning && <Text style={{color: '#B42318', fontSize: 12}}>{ageWarning}</Text>}
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityLabel={saved ? 'Hapus dari lowongan tersimpan' : 'Simpan lowongan untuk sesi ini'}
            accessibilityRole="button"
            accessibilityState={{selected: saved}}
            hitSlop={8}
            onPress={event => {
              event?.stopPropagation();
              onToggleSaved();
            }}
            style={({pressed}) => [styles.actionButton, saved && styles.actionButtonActive, pressed && styles.actionButtonPressed]}
            testID="job-listing-bookmark-button"
          >
            <Ionicons
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={iconLayout.cardActionIconSize}
              color={saved ? JOBS_COLORS.blue : '#60708A'}
              testID="job-listing-bookmark-icon"
            />
          </Pressable>
          <Pressable
            accessibilityLabel={shared ? 'Lowongan telah dibagikan' : 'Bagikan lowongan'}
            accessibilityRole="button"
            hitSlop={8}
            onPress={event => {
              event?.stopPropagation();
              const result = onShare();
              if (result instanceof Promise) {
                void result.then(didShare => {
                  if (didShare !== false) setShared(true);
                });
              } else if (result !== false) {
                setShared(true);
              }
            }}
            style={({pressed}) => [styles.actionButton, shared && styles.actionButtonActive, pressed && styles.actionButtonPressed]}
            testID="job-listing-share-button"
          >
            <Ionicons
              name={shared ? 'share-social' : 'share-social-outline'}
              size={iconLayout.cardActionIconSize}
              color={shared ? JOBS_COLORS.blue : '#60708A'}
              testID="job-listing-share-icon"
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.badges}>
        <View style={[styles.badge, job.active ? styles.activeBadge : styles.inactiveBadge]}>
          <Text style={[styles.badgeText, job.active ? styles.activeText : styles.inactiveText]}>
            {job.active ? 'Aktif' : 'Tidak aktif'}
          </Text>
        </View>
        {job.urgent && (
          <View style={[styles.badge, styles.urgentBadge]}>
            <Ionicons name="flame" size={12} color={JOBS_COLORS.red} />
            <Text style={styles.urgentText}>Dibutuhkan Segera</Text>
          </View>
        )}
      </View>

      <View style={styles.metaRow}>
        <MetaItem icon="location-outline" label={job.location} size={iconLayout.cardMetaIconSize} />
        <View style={styles.metaDivider} />
        <MetaItem icon="briefcase-outline" label={job.contractType} size={iconLayout.cardMetaIconSize} />
        <View style={styles.metaDivider} />
        <MetaItem icon="business-outline" label={job.workMode} size={iconLayout.cardMetaIconSize} />
      </View>

      <View style={styles.salaryRow}>
        <Ionicons name="cash-outline" size={iconLayout.cardMetaIconSize + 1} color={JOBS_COLORS.blue} />
        <Text style={styles.salary}>{job.salaryLabel}</Text>
      </View>

      {!!visibleSkills.length && (
        <View style={styles.skills}>
          {visibleSkills.map(skill => (
            <View key={skill} style={styles.skillChip}>
              <Text numberOfLines={1} style={styles.skillText}>{skill}</Text>
            </View>
          ))}
          {overflowLabel && (
            <View style={styles.skillChip}><Text style={styles.skillText}>{overflowLabel}</Text></View>
          )}
        </View>
      )}

      <View style={[styles.stats, compact && styles.statsCompact]}>
        <View style={styles.applicants}>
          <Ionicons name="people-outline" size={iconLayout.cardStatIconSize} color="#52627A" />
          <View>
            <Text style={styles.applicantValue}>{job.applicantsCount}</Text>
            <Text style={styles.statLabel}>Total Pelamar</Text>
          </View>
        </View>
        <View style={[styles.statDivider, compact && styles.statDividerCompact]} />
        <View style={styles.deadline}>
          <Ionicons name="calendar-outline" size={iconLayout.cardStatIconSize} color="#52627A" />
          <Text numberOfLines={2} style={styles.deadlineText}>{job.closingLabel}</Text>
        </View>
      </View>

      <View style={styles.divider} />
      <View style={styles.timestamps}>
        <Text style={styles.timestamp}>{job.publishedLabel}</Text>
        <View style={styles.timestampDot} />
        <Text style={styles.timestamp}>{job.updatedLabel}</Text>
      </View>
    </>
  );

  return (
    <View style={styles.card} testID="job-listing-card">
      <Pressable
        accessibilityLabel={`Lowongan ${job.title} di ${job.company}`}
        accessibilityRole="button"
        onPress={onOpen}
        style={({pressed}) => pressed && styles.cardPressed}
      >
        {cardContent}
      </Pressable>

      <View style={[styles.buttons, compact && styles.buttonsCompact]}>
        <Pressable
          accessibilityLabel={applyButton.accessibilityLabel}
          accessibilityRole="button"
          accessibilityState={{disabled: applyUnavailable}}
          disabled={applyUnavailable}
          onPress={() => ageWarning ? Alert.alert('Persyaratan usia', ageWarning) : onApply()}
          style={({pressed}) => [styles.applyButton, compact && styles.buttonCompact, pressed && styles.buttonPressed, !job.active && !applied && styles.disabled]}
          testID="job-listing-apply-button"
        >
          <LinearGradient
            colors={applyButton.colors}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 0}}
            style={styles.applyGradient}
            testID="job-listing-apply-gradient"
          >
            <View style={styles.applyContent}>
              {applyButton.blocked && <Ionicons name="shield-checkmark-outline" size={16} color="white" />}
              <Text maxFontSizeMultiplier={1.3} numberOfLines={2} style={styles.applyText}>{applyButton.label}</Text>
            </View>
          </LinearGradient>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onOpen}
          style={({pressed}) => [styles.detailButton, compact && styles.buttonCompact, pressed && styles.buttonPressed]}
          testID="job-listing-detail-button"
        >
          <Text maxFontSizeMultiplier={1.3} style={styles.detailText}>Lihat Detail</Text>
          <ActionChevron size={iconLayout.cardChevronIconSize} color={JOBS_COLORS.blue} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {...jobsCardShadow, backgroundColor: 'white', borderRadius: 18, padding: 17, borderWidth: 1, borderColor: '#EEF2F8'},
  cardPressed: {opacity: 0.94},
  header: {flexDirection: 'row', alignItems: 'flex-start', gap: 11},
  companyIcon: {borderRadius: 13, backgroundColor: '#EDF5FF', alignItems: 'center', justifyContent: 'center', flexShrink: 0},
  titleCopy: {flex: 1, minWidth: 0, paddingTop: 1},
  title: {fontFamily: JOBS_FONTS.bold, fontSize: 16, lineHeight: 21, color: JOBS_COLORS.ink},
  company: {fontFamily: JOBS_FONTS.regular, fontSize: 11.5, lineHeight: 17, color: JOBS_COLORS.body, marginTop: 3},
  actions: {flexDirection: 'row', gap: 6, flexShrink: 0},
  actionButton: {width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center'},
  actionButtonActive: {backgroundColor: '#EDF5FF'},
  actionButtonPressed: {opacity: 0.68},
  badges: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14},
  badge: {minHeight: 27, borderRadius: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4},
  activeBadge: {backgroundColor: JOBS_COLORS.greenBackground},
  inactiveBadge: {backgroundColor: '#EEF0F4'},
  urgentBadge: {backgroundColor: JOBS_COLORS.redBackground},
  badgeText: {fontFamily: JOBS_FONTS.semibold, fontSize: 10.5},
  activeText: {color: JOBS_COLORS.green},
  inactiveText: {color: '#747C89'},
  urgentText: {fontFamily: JOBS_FONTS.medium, fontSize: 10.5, color: JOBS_COLORS.red},
  metaRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7, marginTop: 15},
  metaItem: {maxWidth: '48%', flexDirection: 'row', alignItems: 'center', gap: 5},
  metaText: {fontFamily: JOBS_FONTS.regular, fontSize: 10.5, color: JOBS_COLORS.body, flexShrink: 1},
  metaDivider: {width: 1, height: 17, backgroundColor: '#DCE2EC'},
  salaryRow: {flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 11},
  salary: {flex: 1, fontFamily: JOBS_FONTS.semibold, fontSize: 13, lineHeight: 18, color: JOBS_COLORS.blue},
  skills: {flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12},
  skillChip: {maxWidth: '65%', minHeight: 27, borderRadius: 14, backgroundColor: '#EDF4FF', paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center'},
  skillText: {fontFamily: JOBS_FONTS.medium, fontSize: 9.5, color: '#1763DC'},
  stats: {minHeight: 54, flexDirection: 'row', alignItems: 'center', marginTop: 16},
  statsCompact: {alignItems: 'stretch', flexDirection: 'column', gap: 10},
  applicants: {minWidth: 104, flexDirection: 'row', alignItems: 'center', gap: 8},
  applicantValue: {fontFamily: JOBS_FONTS.semibold, fontSize: 12, color: JOBS_COLORS.ink},
  statLabel: {fontFamily: JOBS_FONTS.regular, fontSize: 8.5, color: JOBS_COLORS.muted, marginTop: 1},
  statDivider: {width: 1, height: 39, backgroundColor: JOBS_COLORS.border, marginHorizontal: 13},
  statDividerCompact: {width: '100%', height: 1, marginHorizontal: 0},
  deadline: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7},
  deadlineText: {flex: 1, fontFamily: JOBS_FONTS.regular, fontSize: 10.5, lineHeight: 15, color: JOBS_COLORS.body},
  divider: {height: 1, backgroundColor: JOBS_COLORS.border, marginTop: 11},
  timestamps: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 11},
  timestamp: {fontFamily: JOBS_FONTS.medium, fontSize: 9, color: JOBS_COLORS.green},
  timestampDot: {width: 4, height: 4, borderRadius: 2, backgroundColor: '#C5CCD8'},
  buttons: {flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 13},
  buttonsCompact: {alignItems: 'stretch', flexDirection: 'column'},
  applyButton: {flex: 1.7, minHeight: 47, borderRadius: 10, overflow: 'hidden'},
  applyGradient: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9},
  applyContent: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6},
  applyText: {fontFamily: JOBS_FONTS.bold, fontSize: 12.5, color: 'white'},
  detailButton: {flex: 1, minHeight: 47, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4},
  buttonCompact: {flex: 0, width: '100%'},
  detailText: {fontFamily: JOBS_FONTS.bold, fontSize: 12.5, color: JOBS_COLORS.blue, textAlign: 'center'},
  buttonPressed: {opacity: 0.76},
  disabled: {opacity: 0.5},
});
