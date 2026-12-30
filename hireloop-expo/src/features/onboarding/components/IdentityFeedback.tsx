import Ionicons from '@expo/vector-icons/Ionicons';
import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';

import {toAppApiError} from '../../../core/api/api-error';
import type {NikAvailabilityResult} from '../api/onboarding.api';

const tones = {
  valid: {color: '#5EE2AE', icon: 'checkmark-circle-outline'},
  info: {color: '#93C5FD', icon: 'information-circle-outline'},
  warning: {color: '#FACC15', icon: 'alert-circle-outline'},
  invalid: {color: '#FF8B93', icon: 'alert-circle-outline'},
  checking: {color: '#93C5FD', icon: 'sync-outline'},
} as const;

type Feedback = {status: keyof typeof tones; message: string};

export function identityFeedback(result: NikAvailabilityResult): Feedback {
  const status = !result.available || result.status === 'active_user' ? 'invalid'
    : result.hasBlacklist || result.isBanned ? 'warning'
    : result.status === 'reused_deleted' ? 'info' : 'valid';
  return {status, message: result.message};
}

export function useIdentityCheck(value: string, label: string, check: (input: string) => Promise<NikAvailabilityResult>): Feedback | undefined {
  const [last, setLast] = useState<{value: string; feedback: Feedback}>();
  useEffect(() => {
    if (!value) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await check(value);
        if (active) setLast({value, feedback: identityFeedback(result)});
      } catch (error) {
        if (active) setLast({value, feedback: {status: 'invalid', message: toAppApiError(error).message}});
      }
    }, 450);
    return () => { active = false; clearTimeout(timer); };
  }, [check, value]);
  if (!value) return undefined;
  return last?.value === value ? last.feedback : {status: 'checking', message: `Memeriksa ${label}...`};
}

export function IdentityFeedback({feedback}: {feedback?: Feedback}) {
  if (!feedback) return null;
  const {color, icon} = tones[feedback.status];
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={16} color={color} />
      <Text accessibilityLiveRegion="polite" style={[styles.text, {color}]}>{feedback.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: -6, marginBottom: 14},
  text: {flex: 1, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 18},
});
