import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import React, {useState} from 'react';
import {Image, Modal, Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import type {UploadInput} from '../profile.types';

export function PhotoPreview({uri, nik, close}: {uri: string; nik?: string; close: () => void}) {
  return <Modal transparent visible onRequestClose={close}>
    <Pressable accessibilityLabel="Tutup pratinjau" onPress={close} style={{flex: 1, backgroundColor: '#061328EF', justifyContent: 'center', padding: 16}}>
      <Image source={{uri}} resizeMode="contain" style={{height: '70%'}} />
      {nik !== undefined && <Text style={{color: 'white', textAlign: 'center'}}>{nik || 'Kandidat belum registrasi NIK'}</Text>}
      <Text style={{color: 'white', padding: 16, textAlign: 'center'}}>Tutup</Text>
    </Pressable>
  </Modal>;
}

type Props = {
  application?: boolean;
  savedUri?: string | null;
  avatar?: boolean;
  limit?: number;
  disabled?: boolean;
  value?: UploadInput;
  onChange: (input?: UploadInput) => void;
};

export function PhotoField({application, savedUri, avatar, limit = 5, disabled, value, onChange}: Props) {
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function pick(camera: boolean) {
    setError('');
    setBusy(true);
    try {
      if (camera && Platform.OS !== 'web' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setError('Izinkan akses kamera atau pilih foto dari galeri.');
        return;
      }
      const options: ImagePicker.ImagePickerOptions = {mediaTypes: ['images'], quality: 0.85,
        ...(avatar ? {allowsEditing: true, aspect: [1, 1] as [number, number]} : {})};
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      const asset = result.assets[0];
      const size = asset.file?.size ?? asset.fileSize;
      const mimeType = asset.file?.type || asset.mimeType || 'image/jpeg';
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType) || size === 0 || (size && size > limit * 1024 * 1024)) {
        setError('Pilih JPG, PNG, atau WebP maksimal ' + limit + ' MB.');
        return;
      }
      onChange({uri: asset.uri, name: (avatar ? 'avatar.' : 'ktp.') + mimeType.slice(6), mimeType, size, file: asset.file ?? undefined});
    } catch {
      setError('Foto gagal dibuka. Silakan coba lagi.');
    } finally {
      setBusy(false);
    }
  }
  const uri = value?.uri || savedUri;
  const [failedUri, setFailedUri] = useState('');
  if (application) return (
    <View style={a.card}>
      <View style={a.row}>
        <View style={a.icon}><Ionicons name={avatar ? 'person' : 'document-text-outline'} size={18} color="#316BB9" /></View>
        <View style={{flex: 1}}>
          <Text style={a.title}>{avatar ? 'Foto Profil' : 'Upload KTP'}</Text>
          <Text style={a.meta}>{avatar ? 'Pas foto akan digunakan pada profil Anda. Harap menggunakan latar belakang polos dan baju formal.' : 'Isi data diri otomatis dari foto KTP'}</Text>
        </View>
      </View>
      <Pressable accessibilityRole="button" disabled={busy || disabled}
        accessibilityLabel={uri ? 'Perbesar foto' : avatar ? 'Pilih foto profil dari galeri' : 'Pilih KTP dari galeri'}
        onPress={() => uri && failedUri !== uri ? setPreview(true) : pick(false)}
        style={avatar ? a.circle : a.drop}>
        {uri && failedUri !== uri ?
          <Image accessibilityLabel={avatar ? 'Pratinjau foto profil' : 'Pratinjau foto KTP'} source={{uri}}
            onError={() => setFailedUri(uri)} resizeMode={avatar ? 'cover' : 'contain'} style={avatar ? a.circle : a.photo} />
          : avatar ? <Ionicons name="person" size={30} color="#A5B6D1" /> :
          <>
            <View style={a.idCard} accessible={false}>
              <View style={a.portrait}><Ionicons name="person" color="#4274BB" size={18} /></View>
              <View style={{flex: 1, gap: 4}}>
                <View style={a.idLine} /><View style={a.idLine} /><View style={[a.idLine, {width: '65%'}]} />
              </View>
            </View>
            <Text style={a.title}>Unggah atau ambil foto KTP Anda</Text>
            <Text style={a.meta}>JPG, PNG, WebP, maksimal {limit} MB</Text>
          </>}
      </Pressable>
      {uri && failedUri === uri && <Text style={a.error}>Pratinjau foto tidak dapat dimuat.</Text>}
      <Pressable accessibilityRole="button" disabled={busy || disabled} onPress={() => pick(true)}
        style={[a.camera, (busy || disabled) && {opacity: 0.55}]}>
        <Ionicons name="camera-outline" size={18} color="white" />
        <Text style={a.white}>{avatar ? 'Ambil Foto' : 'Ambil Foto KTP'}</Text>
      </Pressable>
      {avatar && <Pressable accessibilityRole="button" disabled={busy || disabled} onPress={() => pick(false)}
        style={({pressed}) => [a.camera, a.gallery, pressed && {backgroundColor: '#DBEAFE'}, (busy || disabled) && {opacity: 0.55}]}>
        <Ionicons name="images-outline" size={18} color="#1D4ED8" />
        <Text style={[a.white, {color: '#1D4ED8'}]}>Pilih dari Galeri</Text>
      </Pressable>}
      {!!uri && (!avatar || value) && <View style={a.actions}>
        {!avatar && <Pressable disabled={busy || disabled} onPress={() => pick(false)}><Text style={a.link}>Ganti dari galeri</Text></Pressable>}
        {value && <Pressable disabled={busy || disabled} onPress={() => onChange()}><Text style={[a.link, a.error]}>Batalkan pilihan</Text></Pressable>}
      </View>}
      {!!error && <Text style={a.error}>{error}</Text>}
      {preview && uri && <PhotoPreview uri={uri} close={() => setPreview(false)} />}
    </View>
  );
  return <View style={{padding: 12, borderWidth: 1, borderColor: '#CAD8F2', borderRadius: 12}}>
    <Text style={{fontWeight: '700'}}>{avatar ? 'Foto Profil' : 'Foto KTP'}</Text>
    {value && <Pressable onPress={() => setPreview(true)} accessibilityLabel="Perbesar foto">
      <Image source={{uri: value.uri}} resizeMode="contain" style={{height: 125}} />
    </Pressable>}
    <View style={{flexDirection: 'row', flexWrap: 'wrap'}}>
      {[false,true].map(camera => <Pressable key={String(camera)} accessibilityRole="button" disabled={busy || disabled} onPress={() => pick(camera)}>
        <Text style={{color: '#0044B9', padding: 10}}>{camera ? (avatar ? 'Ambil Foto' : 'Kamera KTP') : value ? 'Ganti' : 'Pilih dari Galeri'}</Text>
      </Pressable>)}
      {value && <Pressable disabled={busy || disabled} onPress={() => onChange()}><Text style={{color: '#B42318', padding: 10}}>Hapus</Text></Pressable>}
    </View>
    {!!error && <Text style={{color: '#B42318'}}>{error}</Text>}
    {preview && value && <PhotoPreview uri={value.uri} close={() => setPreview(false)} />}
  </View>;
}

const a = StyleSheet.create({
  card: {borderRadius: 10, padding: 12, gap: 10, borderColor: '#DCE1E6', borderWidth: 1, backgroundColor: 'white'},
  row: {flexDirection: 'row', alignItems: 'flex-start', gap: 9},
  icon: {width: 30, height: 30, backgroundColor: '#EDF4FF', borderRadius: 7, alignItems: 'center', justifyContent: 'center'},
  title: {fontFamily: 'PlusJakartaSans_600SemiBold', color: '#0A1D40', fontSize: 13, lineHeight: 19},
  meta: {fontFamily: 'PlusJakartaSans_400Regular', color: '#425069', fontSize: 11, lineHeight: 16},
  circle: {alignSelf: 'center', width: 64, height: 64, borderRadius: 32, overflow: 'hidden', backgroundColor: '#EEF3F9', alignItems: 'center', justifyContent: 'center'},
  drop: {borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', borderColor: '#A9B9CF', backgroundColor: '#F8FAFD', padding: 10, alignItems: 'center', gap: 3},
  idCard: {width: 62, height: 40, marginVertical: 4, borderWidth: 2, borderColor: '#8CB4E8', borderRadius: 7, backgroundColor: '#C7DFFB', flexDirection: 'row', gap: 5, alignItems: 'center', paddingHorizontal: 5},
  portrait: {backgroundColor: '#E0EEFF', padding: 2, borderRadius: 4},
  idLine: {height: 3, borderRadius: 2, backgroundColor: '#6898D6'},
  photo: {width: '100%', height: 130},
  camera: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 42, padding: 8, borderRadius: 8, backgroundColor: '#2563EB'},
  white: {fontFamily: 'PlusJakartaSans_600SemiBold', color: '#FFFFFF', fontSize: 13},
  gallery: {borderWidth: 1, borderColor: '#2563EB', backgroundColor: '#EFF6FF'},
  actions: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly'},
  link: {color: '#1D4ED8', padding: 6, fontSize: 12},
  error: {color: '#B42318', fontSize: 12},
});
