import {LinearGradient} from 'expo-linear-gradient';
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

import type {CandidateJobQuery} from '../jobs.types';
import {JOBS_COLORS, JOBS_FONTS} from './jobs.ui';

type Priority = NonNullable<CandidateJobQuery['priority']>;
type JobsCategoryTabsProps = {value: Priority; onChange: (value: Priority) => void};

function Tab({active, label, onPress, testID}: {active: boolean; label: string; onPress: () => void; testID: string}) {
  const labelNode = (
    <Text
      ellipsizeMode="tail"
      maxFontSizeMultiplier={1.2}
      numberOfLines={1}
      style={[styles.label, active ? styles.activeText : styles.inactiveText]}
    >
      {label}
    </Text>
  );

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="tab"
      accessibilityState={{selected: active}}
      onPress={onPress}
      style={({pressed}) => [styles.tab, active ? styles.active : styles.inactive, pressed && styles.pressed]}
      testID={testID}
    >
      {active ? (
        <LinearGradient
          colors={['#0865FF', '#004FC8']}
          end={{x: 1, y: 1}}
          start={{x: 0, y: 0}}
          style={styles.tabContent}
          testID={`${testID}-gradient`}
        >
          {labelNode}
        </LinearGradient>
      ) : (
        <View style={styles.tabContent}>{labelNode}</View>
      )}
    </Pressable>
  );
}

export function JobsCategoryTabs({value, onChange}: JobsCategoryTabsProps) {
  return (
    <View accessibilityRole="tablist" style={styles.row} testID="jobs-category-tabs">
      <Tab active={value === 'all'} label="Semua Lowongan" onPress={() => onChange('all')} testID="jobs-category-tab-all" />
      <Tab active={value === 'high'} label="Dibutuhkan Segera" onPress={() => onChange('high')} testID="jobs-category-tab-high" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {width: '100%', flexDirection: 'row', alignItems: 'stretch', gap: 10},
  tab: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 51, borderWidth: 1.5, borderColor: JOBS_COLORS.blue, borderRadius: 12, overflow: 'hidden'},
  active: {backgroundColor: '#0051FD'},
  inactive: {backgroundColor: 'white'},
  tabContent: {flex: 1, width: '100%', minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8},
  label: {width: '100%', fontSize: 12, textAlign: 'center'},
  activeText: {fontFamily: JOBS_FONTS.bold, color: 'white'},
  inactiveText: {fontFamily: JOBS_FONTS.semibold, color: JOBS_COLORS.navy},
  pressed: {opacity: 0.78},
});
