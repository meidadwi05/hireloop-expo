import {onboardingApi} from '../../onboarding/api/onboarding.api';
import Ionicons from '@expo/vector-icons/Ionicons';
import React, {useEffect, useState} from 'react';
import {KeyboardAvoidingView, Platform, Modal, TextInput, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import {IdentityNotice} from '../../IdentityNotice';
import type {MissingIdentity} from '../../identity';
import {PhotoField} from '../../profile/components/PhotoField';
import {profileApi} from '../../profile/api/profile.api';
import {toAppApiError} from '../../../core/api/api-error';
import type {UploadInput} from '../../profile/profile.types';
import {JOBS_FONTS as fonts} from './jobs.ui';

type Props = {
  identity: MissingIdentity;
  avatarUrl?: string | null;
  hasNik?: boolean;
  visible: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
};

export function CompleteIdentityModal({identity, avatarUrl, hasNik, visible, onClose, onSaved}: Props) {
  const [profile, setProfile] = useState<{avatarUrl: string | null; nik: string}>();
  useEffect(() => {
    if (!visible || (identity.nik && (identity.avatar || avatarUrl))) return;
    let active = true;
    void profileApi.get().then(data => {
      if (active) setProfile({avatarUrl: data.avatarUrl, nik: data.nik});
    }).catch(() => undefined);
    return () => { active = false; };
  }, [visible, identity.nik, identity.avatar, avatarUrl]);
  const savedNik = !identity.nik && /^\d{16}$/.test(profile?.nik ?? '') ? profile?.nik : undefined;
  const showNik = identity.requireNik || identity.nik || hasNik || !!savedNik;
  const showKtp = identity.requireKtp || identity.ktp;
  const [nik, setNik] = useState('');
  const [previewNik, setPreviewNik] = useState('');
  const [ktp, setKtp] = useState<UploadInput>();
  const [avatar, setAvatar] = useState<UploadInput>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [scanError, setScanError] = useState('');
  const [scanning, setScanning] = useState(false);
  async function chooseKtp(input?: UploadInput) {
    setError('');
    if (previewNik && nik === previewNik) setNik('');
    setPreviewNik('');
    setScanError('');
    setKtp(undefined);
    if (!input) return;
    setScanning(true);
    try {
      const {extracted} = await onboardingApi.uploadKtp(input, 'preview');
      const digits = String(extracted.nik ?? '').replace(/\D/g, '');
      if (digits.length !== 16) throw new Error('Foto KTP tidak valid. NIK tidak terbaca.');
      setKtp(input);
      setPreviewNik(digits);
      if (identity.nik) setNik(digits);
    } catch (err) {
      const code = (err as {response?: {data?: {error_code?: string}}})?.response?.data?.error_code;
      setScanError(code === 'INVALID_KTP_OCR_FAILED'
        ? 'OCR gagal memproses foto. Coba lagi dengan foto yang jelas atau ulangi beberapa saat lagi.'
        : toAppApiError(err).message);
    } finally {
      setScanning(false);
    }
  }
  const nikMismatch = !!previewNik && (identity.nik ? nik !== previewNik : !!savedNik && savedNik !== previewNik);
  const disabled = nikMismatch || saving || scanning || (identity.nik && nik.length !== 16) || (identity.ktp && !ktp) || (identity.avatar && !avatar);
  async function save() {
    if (disabled) return;
    setSaving(true);
    setError('');
    try {
      await profileApi.completeIdentity({requireNik: identity.requireNik, requireKtp: identity.requireKtp, nik, ktp, avatar});
      await onSaved();
    } catch (err) {
      setError(toAppApiError(err).message);
    } finally {
      setSaving(false);
    }
  }
  const [discard, setDiscard] = useState(false);
  const close = () => {
    if (saving) return;
    if (discard) setDiscard(false);
    else if (nik || ktp || avatar || scanning) setDiscard(true);
    else onClose();
  };
  function badge(label: string, done: boolean) {
    const color = done ? '#065F46' : '#92400E';
    return <View style={[s.badge, done ? s.green : s.amber]} accessible accessibilityLabel={/^\d/.test(label) ? label + (done ? ', lengkap' : ', belum lengkap') : label}>
      <Ionicons name={done ? 'checkmark-circle-outline' : 'warning-outline'} size={13} color={color} />
      <Text style={[s.small, {color}]}>{label}</Text>
    </View>;
  }
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
        {discard ? (
          <View style={s.confirm} accessibilityRole="alert">
            <Ionicons name="trash-outline" color="#B91C1C" size={28} />
            <Text style={s.confirmTitle}>Hapus perubahan?</Text>
            <Text style={s.body}>Perubahan data dan pilihan foto yang belum disimpan akan hilang.</Text>
            <Pressable accessibilityRole="button" style={s.button} onPress={() => setDiscard(false)}>
              <Text style={s.white}>Tetap Lanjutkan Edit</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={s.cancel} onPress={onClose}>
              <Text style={[s.link, s.error]}>Hapus Perubahan</Text>
            </Pressable>
          </View>
        ) : <View style={s.modal}>
          <View style={s.row}>
            <Text accessibilityRole="header" style={s.title}>Lengkapi Identitas & Profil</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Tutup" disabled={saving} hitSlop={10} onPress={close}>
              <Ionicons name="close" size={23} color="#0B1F42" />
            </Pressable>
          </View>
          <ScrollView style={{flexShrink: 1}} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
            {(showKtp || identity.requireNik) && <IdentityNotice variant="apply" />}
            <View style={{gap: 6}}>
              <Text style={s.label}>STATUS KELENGKAPAN DATA:</Text>
              <View style={s.chips}>
                {showNik && badge('1. NIK (16 Digit)', !identity.nik || (nik.length === 16 && !nikMismatch))}
                {showKtp && badge((showNik ? '2' : '1') + '. Foto KTP', !identity.ktp || (!!ktp && !scanning && !nikMismatch))}
                {badge((1 + Number(showNik) + Number(showKtp)) + '. Foto Profil', !identity.avatar || !!avatar)}
              </View>
            </View>
            {identity.ktp && <PhotoField application limit={5} value={ktp} onChange={chooseKtp} disabled={saving || scanning} />}
            {showKtp && !identity.ktp && <Text style={s.body}>Foto KTP sudah tersimpan dan tidak dapat diubah.</Text>}
            {!!scanError && <Text accessibilityRole="alert" style={s.error}>{scanError}</Text>}
            {scanning && <Text style={s.body}>Memeriksa foto KTP...</Text>}
            {ktp && !scanning && !nikMismatch && <View style={s.chips} accessibilityLiveRegion="polite">
              {badge('KTP berhasil dibaca', true)}
              {badge('Belum disimpan', false)}
            </View>}
            <PhotoField application avatar savedUri={identity.avatar ? undefined : profile?.avatarUrl || avatarUrl} value={avatar} onChange={setAvatar} disabled={saving} />
            {showNik && <View style={{gap: 6}}>
              <Text style={s.heading}>Nomor Induk Kependudukan (NIK){identity.requireNik && <Text style={s.error}> *</Text>}</Text>
              {identity.nik ? <TextInput editable={!scanning && !saving} accessibilityLabel="NIK" keyboardType="number-pad" maxLength={16}
                placeholder="16 digit NIK" placeholderTextColor="#64748B" value={nik} onChangeText={value => setNik(value.replace(/\D/g, ''))} style={s.input} /> :
                <View style={[s.locked, s.green]}>
                  <Ionicons name="lock-closed-outline" size={15} color="#086246" />
                  <View style={{flex: 1, minWidth: 150, gap: 3}}>
                    {!!savedNik && <Text selectable style={s.heading}>{savedNik}</Text>}
                    <Text style={[s.small, {color: '#086246'}]}>NIK sudah tersimpan secara permanen di akun Anda</Text>
                  </View>
                  {badge('Tersimpan', true)}
                </View>}
            </View>}
            {nikMismatch && <Text style={s.error}>NIK harus sesuai dengan foto KTP.</Text>}
          </ScrollView>
          <View style={s.footer}>
            {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={disabled} onPress={save} style={[s.button, disabled && {backgroundColor: '#64748B'}]}>
              <Text style={s.white}>{saving ? 'Menyimpan...' : 'Simpan dan Lanjutkan'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving} onPress={close} style={s.cancel}><Text style={s.link}>Batal</Text></Pressable>
          </View>
        </View>}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  footer: {paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6, gap: 8, borderTopWidth: 1, borderColor: '#E2E8F0'},
  confirm: {width: '90%', maxWidth: 360, padding: 20, borderRadius: 18, gap: 14, backgroundColor: 'white'},
  confirmTitle: {fontFamily: fonts.bold, fontSize: 18, color: '#0A1D40'},
  backdrop: {flex: 1, backgroundColor: 'rgba(7,22,55,0.48)', justifyContent: 'center', alignItems: 'center', paddingVertical: 16},
  modal: {width: '100%', maxWidth: 520, maxHeight: '94%', backgroundColor: 'white', borderRadius: 18, overflow: 'hidden'},
  row: {flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16},
  title: {flex: 1, fontFamily: fonts.bold, fontSize: 17, color: '#0A1D40'},
  content: {paddingHorizontal: 16, paddingBottom: 12, gap: 13},
  label: {fontFamily: fonts.semibold, fontSize: 11, color: '#37465B'},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 7},
  badge: {minHeight: 28, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 7, borderWidth: 1},
  small: {fontFamily: fonts.medium, fontSize: 10, lineHeight: 15, flexShrink: 1},
  green: {backgroundColor: '#ECFDF5', borderColor: '#A7F3D0'},
  amber: {backgroundColor: '#FFFBEB', borderColor: '#FDE68A'},
  body: {fontFamily: fonts.regular, fontSize: 12, color: '#425069'},
  heading: {fontFamily: fonts.semibold, fontSize: 13, color: '#101828'},
  error: {color: '#B91C1C', fontSize: 12},
  input: {borderColor: '#CBD5E1', borderWidth: 1, borderRadius: 8, padding: 12, color: '#101828', fontFamily: fonts.medium},
  locked: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 9, padding: 11},
  button: {minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563EB', borderRadius: 9, padding: 10},
  white: {fontFamily: fonts.semibold, fontSize: 13, color: 'white'},
  cancel: {minHeight: 40, justifyContent: 'center', alignItems: 'center', marginTop: 0},
  link: {color: '#1D4ED8', fontFamily: fonts.semibold, fontSize: 13},
});
