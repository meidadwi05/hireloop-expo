import * as ImagePicker from 'expo-image-picker';
import React, {useState} from 'react';
import {Image, Modal, Platform, Pressable, Text, View} from 'react-native';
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
  avatar?: boolean;
  limit?: number;
  disabled?: boolean;
  value?: UploadInput;
  onChange: (input?: UploadInput) => void;
};

export function PhotoField({avatar, limit = 5, disabled, value, onChange}: Props) {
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
