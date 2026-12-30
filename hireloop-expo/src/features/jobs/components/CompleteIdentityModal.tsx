import {onboardingApi} from '../../onboarding/api/onboarding.api';
import Ionicons from '@expo/vector-icons/Ionicons';
import React, {useState} from 'react';
import {Modal, TextInput, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';

import {IdentityNotice} from '../../IdentityNotice';
import type {MissingIdentity} from '../../identity';
import {PhotoField} from '../../profile/components/PhotoField';
import {profileApi} from '../../profile/api/profile.api';
import {toAppApiError} from '../../../core/api/api-error';
import type {UploadInput} from '../../profile/profile.types';
import {JOBS_COLORS as colors, JOBS_FONTS as fonts} from './jobs.ui';

type Props = {
  identity: MissingIdentity;
  visible: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
};

export function CompleteIdentityModal({identity, visible, onClose, onSaved}: Props) {
  const [nik, setNik] = useState('');
  const [previewNik, setPreviewNik] = useState('');
  const [ktp, setKtp] = useState<UploadInput>();
  const [avatar, setAvatar] = useState<UploadInput>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  async function chooseKtp(input?: UploadInput) {
    setError('');
    if (previewNik && nik === previewNik) setNik('');
    setPreviewNik('');
    setKtp(input);
    if (!input) return;
    setScanning(true);
    try {
      const {extracted} = await onboardingApi.uploadKtp(input, 'preview');
      const digits = String(extracted.nik ?? '').replace(/\D/g, '');
      setPreviewNik(digits);
      if (identity.nik) setNik(digits);
    } catch (err) {
      setKtp(undefined);
      setError(toAppApiError(err).message);
    } finally {
      setScanning(false);
    }
  }
  const nikMismatch = identity.nik && !!previewNik && nik !== previewNik;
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
  const close = () => { if (!saving) onClose(); };
  return (
    <Modal transparent visible={visible} onRequestClose={close}>
      <View style={s.backdrop}>
        <View style={s.modal}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
            <View style={s.row}>
              <Text style={s.title}>Lengkapi Identitas</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Tutup" hitSlop={10} onPress={close}>
                <Ionicons name="close" size={24} color={colors.navy} />
              </Pressable>
            </View>
            {(identity.requireNik || identity.requireKtp) && <IdentityNotice variant="apply" />}
            {identity.requireKtp && !identity.ktp && <Text style={s.body}>Foto KTP sudah tersimpan dan tidak dapat diubah.</Text>}
            {identity.requireNik && !identity.nik && <Text style={s.body}>NIK sudah terdaftar.</Text>}
            {!identity.avatar && <Text style={s.body}>Foto profil sudah tersedia.</Text>}
            {identity.nik && <View style={s.card}>
              <Text style={s.heading}>Nomor Induk Kependudukan (NIK)</Text>
              <TextInput editable={!scanning && !saving} accessibilityLabel="NIK" keyboardType="number-pad" maxLength={16} placeholder="16 digit NIK"
                value={nik} onChangeText={value => setNik(value.replace(/\D/g, ''))} style={s.body} />
            </View>}
            {identity.ktp && <PhotoField limit={7} value={ktp} onChange={chooseKtp} disabled={saving || scanning} />}
            {ktp && !scanning && <Text style={s.body}>Pratinjau KTP. Foto baru disimpan saat Anda menekan Simpan dan Lanjutkan.</Text>}
            {nikMismatch && <Text style={{color: '#B42318'}}>NIK harus sesuai dengan foto KTP.</Text>}
            {scanning && <Text style={s.body}>Memeriksa foto KTP...</Text>}
            {identity.avatar && <PhotoField avatar value={avatar} onChange={setAvatar} disabled={saving} />}
            {!!error && <Text accessibilityRole="alert" style={{color: '#B42318'}}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={disabled} onPress={save} style={[s.button, s.primary, disabled && {opacity: 0.45}]}>
              <Text style={s.white}>{saving ? 'Menyimpan...' : 'Simpan dan Lanjutkan'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={close} style={s.cancel}><Text style={s.link}>Batal</Text></Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,15,40,0.55)'},
  modal: {width: '92%', maxWidth: 440, maxHeight: '85%', backgroundColor: 'white', borderRadius: 20, overflow: 'hidden'},
  content: {padding: 18, gap: 14},
  row: {flexDirection: 'row', alignItems: 'center', gap: 6},
  title: {flex: 1, fontFamily: fonts.bold, fontSize: 19, color: colors.ink},
  card: {padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, gap: 10},
  heading: {fontFamily: fonts.bold, fontSize: 16, color: colors.ink},
  body: {fontFamily: fonts.regular, color: colors.body, lineHeight: 21},
  button: {flexGrow: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 46, padding: 8, gap: 5, borderRadius: 10, borderWidth: 1, borderColor: colors.blue},
  primary: {backgroundColor: colors.blue},
  link: {fontFamily: fonts.semibold, fontSize: 13, color: colors.blue, textAlign: 'center', flexShrink: 1},
  white: {fontFamily: fonts.bold, color: 'white', fontSize: 13, flexShrink: 1, textAlign: 'center'},
  cancel: {minHeight: 38, justifyContent: 'center'},
});
