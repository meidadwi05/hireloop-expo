import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import React, {useState} from 'react';
import {Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';

import type {CandidateUser} from '../../auth/auth.types';
import type {UploadInput} from '../../profile/profile.types';
import {JOBS_COLORS as colors, JOBS_FONTS as fonts} from './jobs.ui';

export type Identity = NonNullable<CandidateUser['identity']>;

type Props = {
  identity: Identity;
  visible: boolean;
  onClose: () => void;
  onSave: (input: UploadInput) => void;
};

export function CompleteIdentityModal({identity, visible, onClose, onSave}: Props) {
  const {width} = useWindowDimensions();
  const [photo, setPhoto] = useState<UploadInput>();
  const [error, setError] = useState('');
  const [picking, setPicking] = useState(false);
  const locked = !identity.nik || !identity.ktp;
  const indicators = [
    {label: 'NIK', complete: identity.nik},
    {label: 'Foto KTP', complete: identity.ktp},
    {label: 'Foto Profil', complete: identity.avatar || !!photo},
  ];

  async function pick(camera: boolean) {
    setError('');
    setPicking(true);
    try {
      if (camera && Platform.OS !== 'web' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setError('Izinkan akses kamera di pengaturan perangkat atau pilih foto dari galeri.');
        return;
      }
      const options: ImagePicker.ImagePickerOptions = {mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8};
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      const asset = result.assets[0];
      const size = asset.file?.size ?? asset.fileSize;
      const extension = asset.fileName?.split('.').pop()?.toLowerCase();
      const mimeType = asset.file?.type || asset.mimeType || (extension && extension !== 'jpg' ? 'image/' + extension : 'image/jpeg');
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType) || size === 0 || (size && size > 5 * 1024 * 1024)) {
        setError('Pilih foto JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.');
        return;
      }
      setPhoto({uri: asset.uri, name: 'avatar.' + mimeType.slice(6), mimeType, size, file: asset.file ?? undefined});
    } catch {
      setError('Foto gagal dibuka. Coba lagi atau pilih sumber foto lain.');
    } finally {
      setPicking(false);
    }
  }

  return (
    <Modal transparent visible={visible} onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.modal}>
          <ScrollView contentContainerStyle={s.content}>
            <View style={s.row}>
              <Text style={s.title}>Lengkapi Identitas</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Tutup" hitSlop={10} onPress={onClose}>
                <Ionicons name="close" size={24} color={colors.navy} />
              </Pressable>
            </View>
            <View style={s.row}>
              {indicators.map(({label, complete}) => (
                <View key={label} style={[s.badge, complete && {backgroundColor: colors.greenBackground}]}>
                  <Ionicons name={complete ? 'checkmark-circle-outline' : 'warning-outline'} size={16} color={complete ? '#087653' : '#965100'} />
                  <Text style={[s.label, {color: complete ? '#087653' : '#965100'}]}>{label}</Text>
                </View>
              ))}
            </View>
            {locked ? (
              <Text style={s.body}>Lengkapi {indicators.slice(0, 2).filter(item => !item.complete).map(item => item.label).join(' dan ')} melalui web HireLoop sebelum melamar. NIK dan foto KTP terkunci di sini.</Text>
            ) : (
              <View style={s.card}>
                <Text style={s.heading}>Pas Foto</Text>
                <Text style={s.body}>Lengkapi foto profil sebelum melamar. Gunakan latar belakang polos dan pakaian formal.</Text>
                <View style={s.preview}>
                  {photo ? <Image source={{uri: photo.uri}} style={StyleSheet.absoluteFill} /> : <Ionicons name="person-outline" size={48} color={colors.muted} />}
                </View>
                {photo && <Pressable onPress={() => setPhoto(undefined)}><Text style={s.link}>Hapus pilihan</Text></Pressable>}
                <Text style={s.hint}>JPG, PNG, WebP · Maksimal 5 MB</Text>
                <View style={[s.row, width < 390 && {flexDirection: 'column', alignItems: 'stretch'}]}>
                  <Pressable accessibilityRole="button" disabled={picking} style={s.button} onPress={() => void pick(true)}>
                    <Ionicons name="camera-outline" size={17} color={colors.blue} /><Text style={s.link}>Ambil Foto</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" disabled={picking} style={[s.button, s.primary]} onPress={() => void pick(false)}>
                    <Ionicons name="images-outline" size={17} color="white" /><Text style={s.white}>Pilih dari Galeri</Text>
                  </Pressable>
                </View>
                {!!error && <Text accessibilityRole="alert" style={{color: '#B42318'}}>{error}</Text>}
              </View>
            )}
            {!locked && (
              <Pressable accessibilityRole="button" disabled={!photo || picking} onPress={() => photo && onSave(photo)} style={[s.button, s.primary, (!photo || picking) && {opacity: 0.45}]}>
                <Text style={s.white}>Simpan dan Lanjutkan</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" onPress={onClose} style={s.cancel}><Text style={s.link}>{locked ? 'Tutup' : 'Batal'}</Text></Pressable>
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
  badge: {flex: 1, alignItems: 'center', paddingVertical: 8, gap: 3, borderRadius: 9, backgroundColor: '#FFF5DB'},
  label: {fontFamily: fonts.semibold, fontSize: 12, textAlign: 'center'},
  card: {padding: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.border, gap: 10},
  heading: {fontFamily: fonts.bold, fontSize: 16, color: colors.ink},
  body: {fontFamily: fonts.regular, color: colors.body, lineHeight: 21},
  preview: {alignSelf: 'center', width: 110, height: 110, borderRadius: 55, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  hint: {fontSize: 12, color: colors.body, textAlign: 'center'},
  button: {flexGrow: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 46, padding: 8, gap: 5, borderRadius: 10, borderWidth: 1, borderColor: colors.blue},
  primary: {backgroundColor: colors.blue},
  link: {fontFamily: fonts.semibold, fontSize: 13, color: colors.blue, textAlign: 'center', flexShrink: 1},
  white: {fontFamily: fonts.bold, color: 'white', fontSize: 13, flexShrink: 1, textAlign: 'center'},
  cancel: {minHeight: 38, justifyContent: 'center'},
});
