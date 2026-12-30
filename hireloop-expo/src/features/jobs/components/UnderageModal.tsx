import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {minimumAge, type VacancyRules} from '../../identity';
import {JOBS_FONTS as fonts} from './jobs.ui';

function formatAge(years: number) {
  return years + ' tahun';
}

export function currentAge(birth?: string | null, today = new Date()) {
  const [year, month, day] = (birth ?? '').trim().slice(0, 10).split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (!year || date.getMonth() !== month - 1 || date.getDate() !== day || date > today) return 'Belum tersedia';
  const total = (today.getFullYear() - year) * 12 + today.getMonth() + 1 - month - Number(today.getDate() < day);
  return formatAge(Math.floor(total / 12));
}

export type AgeNotice = {birth?: string | null; job: VacancyRules; message: string};

export function UnderageModal({notice, close}: {notice: AgeNotice; close: () => void}) {
  const min = Number(notice.message.match(/minimal.*?(\d+) tahun/i)?.[1]) || minimumAge(notice.job).min;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <View style={s.backdrop}>
        <View style={s.card} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={s.content} bounces={false}>
            <View style={s.icon}><Ionicons name="warning" size={32} color="#D97706" /></View>
            <Text accessibilityRole="header" style={s.title}>Persyaratan Usia Belum Sesuai</Text>
            <Text style={s.message}>Usia minimal untuk lowongan ini adalah {formatAge(min)}.</Text>
            <View style={s.summary}>
              <View style={s.row}>
                <Text style={s.label}>Usia Anda</Text>
                <Text style={[s.value, {color: '#92400E'}]}>{currentAge(notice.birth)}</Text>
              </View>
              <View style={[s.row, s.divider]}>
                <Text style={s.label}>Minimal</Text>
                <Text style={s.value}>{formatAge(min)}</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={close} style={({pressed}) => [s.button, pressed && s.pressed]}>
              <Text style={s.buttonText}>Saya Mengerti</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(4,16,44,0.56)', padding: 20},
  card: {width: '100%', maxWidth: 380, maxHeight: '92%', backgroundColor: 'white', borderRadius: 22, overflow: 'hidden'},
  content: {padding: 22, alignItems: 'center'},
  icon: {backgroundColor: '#FFF4D6', width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center'},
  title: {fontFamily: fonts.bold, fontSize: 18, lineHeight: 26, color: '#0A1D40', marginTop: 16, textAlign: 'center'},
  message: {fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: '#475569', textAlign: 'center', marginTop: 8},
  summary: {width: '100%', marginVertical: 20, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14},
  row: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, gap: 6},
  divider: {borderTopWidth: 1, borderTopColor: '#E2E8F0'},
  label: {fontSize: 13, fontFamily: fonts.medium, color: '#475569'},
  value: {fontSize: 13, fontFamily: fonts.bold, color: '#0A1D40'},
  button: {width: '100%', borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', padding: 14, minHeight: 48},
  pressed: {backgroundColor: '#1D4ED8'},
  buttonText: {fontSize: 14, fontFamily: fonts.bold, color: 'white'},
});
