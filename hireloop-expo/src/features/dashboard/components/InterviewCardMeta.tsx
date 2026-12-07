import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';

import type {DashboardInterview} from '../dashboard.types';

const zoomIcon = require('../../../assets/icon-zoom.png');
const zoomMeetingUrl = /^https?:\/\/(?:[a-z0-9-]+\.)*(?:zoom\.us|zoom\.com|zoomgov\.com)(?::\d+)?(?:[/?#]|$)/i;

function usesZoom(interview: DashboardInterview) {
  const providers = [interview.location_platform, interview.method, interview.location];
  return providers.some(value => /\bzoom\b/i.test(value ?? ''))
    || zoomMeetingUrl.test(interview.meeting_link?.trim() ?? '');
}

export function InterviewDateDot() {
  return <View accessible={false} pointerEvents="none" style={styles.dateDot} testID="interview-date-dot" />;
}

export function InterviewCardMode({interview, variant}: {
  interview: DashboardInterview;
  variant: 'dashboard' | 'schedule';
}) {
  const dashboard = variant === 'dashboard';
  const online = interview.mode === 'online';
  const zoom = online && usesZoom(interview);
  const onlineLabel = interview.location_platform || interview.method || (dashboard ? 'Online' : 'Online Interview');
  const offlineLabel = interview.location || (dashboard ? 'Interview Offline' : 'Lokasi menyusul');
  const textStyle = [styles.modeText, dashboard ? styles.dashboardText : styles.scheduleText];

  return (
    <View style={styles.modeRow}>
      <Ionicons
        name={online ? 'videocam-outline' : 'location-outline'}
        size={dashboard ? 17 : 14}
        color={dashboard ? '#0051C8' : '#0876E8'}
      />
      {zoom ? (
        <>
          <Text maxFontSizeMultiplier={1.35} numberOfLines={1} style={textStyle}>Online ·</Text>
          <View style={styles.zoomProvider}>
            <Image
              accessible={false}
              resizeMode="contain"
              source={zoomIcon}
              style={styles.zoomIcon}
              testID="interview-zoom-icon"
            />
            <Text maxFontSizeMultiplier={1.35} numberOfLines={1} style={textStyle}>Zoom</Text>
          </View>
        </>
      ) : (
        <Text maxFontSizeMultiplier={1.35} numberOfLines={2} style={textStyle}>{online ? onlineLabel : offlineLabel}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dateDot: {position: 'absolute', top: 6, left: 5, width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF'},
  modeRow: {maxWidth: '100%', minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 5},
  modeText: {minWidth: 0, flexShrink: 1, fontFamily: 'PlusJakartaSans_500Medium'},
  dashboardText: {fontSize: 9.5, color: '#454B57'},
  scheduleText: {fontSize: 8.5, lineHeight: 12, color: '#344054'},
  zoomProvider: {minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4},
  zoomIcon: {
    width: 12,
    height: 12,
    flexShrink: 0,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    overlayColor: '#FFFFFF',
    overflow: 'hidden',
  },
});
