import {CheckboxField} from './FormControls';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import React, {useRef, useState} from 'react';
import {ActivityIndicator, Image, Pressable, StyleSheet, Text, View, useWindowDimensions} from 'react-native';

import {toAppApiError} from '../../../core/api/api-error';
import {ActionOverlayModal, type ActionOverlay} from '../../../shared/components/ActionOverlayModal';
import {onboardingApi, type ImageUploadInput, type KtpExtractedData} from '../api/onboarding.api';
import {MAX_PHOTO_MB, PHOTO_FORMATS, PhotoValidationError, photoUploadError, preparePhoto, type UploadTarget} from '../prepare-photo';

const COLORS = {blue: '#087BFF', cyan: '#00D8F4', card: '#061D52', muted: '#B7C2D9', white: '#FFFFFF'} as const;

function CameraAction({label, onPress, disabled, testID}: {label: string; onPress: () => void; disabled?: boolean; testID: string}) {
  return (
    <Pressable
      accessibilityHint="Membuka kamera untuk mengambil foto langsung"
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [styles.action, pressed && styles.pressed, disabled && styles.disabled]}
      testID={testID}
    >
      <Ionicons name="camera-outline" size={17} color={COLORS.white} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

export function IdentityUploadCards({previewUri, onClearPreview, initialNoKtp, onNoKtpChange, stored, ktpPath, ktpUrl, avatarUrl, onKtpUploaded, onAvatarUploaded}: {
  previewUri?: string;
  onClearPreview: () => void;
  initialNoKtp?: boolean;
  onNoKtpChange?: (value: boolean) => void;
  stored?: boolean;
  ktpPath: string;
  ktpUrl: string;
  avatarUrl: string;
  onKtpUploaded: (input: ImageUploadInput, extracted: KtpExtractedData) => Promise<void>;
  onAvatarUploaded: (result: {path: string; url: string}) => void;
}) {
  const {width} = useWindowDimensions();
  const compact = width < 390;
  const [uploading, setUploading] = useState<UploadTarget | null>(null);
  const [noKtp, setNoKtp] = useState(initialNoKtp ?? false);
  const ktpLocked = Boolean(stored || ktpPath || ktpUrl);
  const selecting = useRef(false);
  const [overlay, setOverlay] = useState<ActionOverlay | null>(null);

  const selectImage = async (target: UploadTarget, source: 'camera' | 'library') => {
    if (selecting.current || (target === 'ktp' && (ktpLocked || noKtp))) return;
    selecting.current = true;
    let uploadStarted = false;
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setOverlay({kind: 'error', title: 'Izin Kamera Diperlukan', message: 'Aktifkan izin kamera pada pengaturan perangkat untuk mengambil foto langsung.'});
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: target === 'avatar',
        aspect: target === 'avatar' ? [1, 1] : undefined,
        quality: 1,
      };
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      const asset = result.assets[0];
      setUploading(target);
      setOverlay({kind: 'loading', message: 'Menyiapkan foto...'});
      const input = await preparePhoto(asset, target);
      uploadStarted = true;
      setOverlay({kind: 'loading', message: target === 'ktp' ? 'Membaca dan memverifikasi data KTP...' : 'Mengunggah foto profil...'});
      if (target === 'ktp') {
        const {extracted} = await onboardingApi.uploadKtp(input, 'preview');
        await onKtpUploaded(input, extracted);
        setOverlay({kind: 'success', title: 'KTP Berhasil Dibaca', message: 'Periksa data hasil OCR. Foto KTP baru disimpan saat Anda menyelesaikan pendaftaran.'});
      } else {
        onAvatarUploaded(await onboardingApi.uploadAvatar(input));
        setOverlay({kind: 'success', title: 'Foto Profil Tersimpan', message: 'Foto profil berhasil diunggah.'});
      }
    } catch (error) {
      if (error instanceof PhotoValidationError) {
        setOverlay({kind: 'error', title: error.title, message: error.message});
        return;
      }
      setOverlay({kind: 'error', title: target === 'ktp' ? 'OCR KTP Gagal' : 'Unggah Foto Gagal', message: uploadStarted ? photoUploadError(target, error) : toAppApiError(error).message});
    } finally {
      selecting.current = false;
      setUploading(null);
    }
  };

  return (
    <View testID="identity-upload-cards" style={styles.stack}>
      <View testID="ktp-upload-card" style={[styles.card, compact && styles.cardCompact]}>
        <View style={styles.header}>
          <View style={styles.headerIcon}><Ionicons name="document-text-outline" size={19} color={COLORS.white} /></View>
          <View style={styles.headerCopy}><Text style={styles.title}>Foto KTP</Text><Text style={styles.subtitle}>{ktpLocked ? 'Foto KTP tidak dapat diubah.' : 'Isi data diri otomatis dari foto KTP'}</Text></View>
        </View>
        {!ktpLocked && !uploading && <CheckboxField label="Tidak memiliki KTP" checked={noKtp} onChange={value => { if (value) onClearPreview(); setNoKtp(value); onNoKtpChange?.(value); }} />}
        {ktpLocked ? (
          <View style={styles.dropZone}>
            {!!ktpUrl && <Image source={{uri: ktpUrl}} resizeMode="contain" style={styles.ktpPreview} />}
            <Ionicons name="lock-closed" size={20} color="#8DBBFF" />
            <Text style={styles.dropTitle}>Foto KTP sudah terverifikasi</Text>
          </View>
        ) : noKtp ? null : (
          <>
            {previewUri && (
              <View style={styles.dropZone}>
                <Image accessibilityLabel="Pratinjau KTP" source={{uri: previewUri}} resizeMode="contain" style={styles.ktpPreview} />
                <Text style={styles.dropTitle}>Pratinjau KTP - Belum disimpan</Text>
                <Pressable accessibilityRole="button" disabled={Boolean(uploading)} onPress={onClearPreview}>
                  <Text style={{color: '#FF8B93', padding: 10}}>Hapus pratinjau</Text>
                </Pressable>
              </View>
            )}
            <Pressable
              accessibilityHint="Membuka galeri untuk memilih foto KTP"
              accessibilityLabel="Pilih foto KTP dari galeri"
              accessibilityRole="button"
              disabled={Boolean(uploading)}
              onPress={() => void selectImage('ktp', 'library')}
              style={({pressed}) => [styles.dropZone, pressed && styles.pressed, Boolean(uploading) && styles.disabled]}
              testID="ktp-photo-trigger"
            >
              {uploading === 'ktp'
                ? <ActivityIndicator size="large" color="#8DBBFF" />
                : <View style={styles.identityIcon}><Ionicons name="card-outline" size={43} color="#8DBBFF" /></View>}
              <Text style={styles.dropTitle}>Pilih foto KTP dari galeri</Text>
              <Text style={styles.dropMeta}>{PHOTO_FORMATS} · maksimal {MAX_PHOTO_MB} MB</Text>
            </Pressable>
            <View style={styles.singleAction}><CameraAction disabled={Boolean(uploading)} label="Ambil Foto KTP" onPress={() => void selectImage('ktp', 'camera')} testID="ktp-camera-trigger" /></View>
          </>
        )}
      </View>

      <View testID="profile-photo-card" style={[styles.card, compact && styles.cardCompact]}>
        <View style={styles.header}>
          <View style={styles.headerIcon}><Ionicons name="person" size={18} color={COLORS.white} /></View>
          <View style={styles.headerCopy}><Text style={styles.title}>Foto Profil</Text><Text style={styles.subtitle}>Pas foto akan digunakan pada profil Anda. Harap menggunakan background polos dengan baju formal.</Text></View>
        </View>
        <Pressable
          accessibilityHint="Membuka galeri untuk memilih foto profil"
          accessibilityLabel={avatarUrl ? 'Pilih ulang foto profil dari galeri' : 'Pilih foto profil dari galeri'}
          accessibilityRole="button"
          disabled={Boolean(uploading)}
          onPress={() => void selectImage('avatar', 'library')}
          style={({pressed}) => [styles.avatar, pressed && styles.pressed, Boolean(uploading) && styles.disabled]}
          testID="avatar-photo-trigger"
        >
          {uploading === 'avatar'
            ? <ActivityIndicator size="large" color={COLORS.blue} />
            : avatarUrl
              ? <Image source={{uri: avatarUrl}} style={styles.avatarImage} />
              : <Ionicons name="person" size={54} color="#AAB8D1" />}
          {!uploading ? <View style={styles.editBadge}><Ionicons name="image-outline" size={15} color={COLORS.white} /></View> : null}
        </Pressable>
        <Text style={styles.dropMeta}>{PHOTO_FORMATS} · maksimal {MAX_PHOTO_MB} MB</Text>
        <View style={styles.singleAction}><CameraAction disabled={Boolean(uploading)} label="Ambil Foto Profil" onPress={() => void selectImage('avatar', 'camera')} testID="avatar-camera-trigger" /></View>
      </View>

      {overlay ? <ActionOverlayModal overlay={overlay} onClose={() => setOverlay(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {width: '100%', maxWidth: 620, alignSelf: 'center', gap: 16},
  card: {width: '100%', backgroundColor: COLORS.card, borderRadius: 24, padding: 18},
  cardCompact: {borderRadius: 20, padding: 14},
  header: {flexDirection: 'row', alignItems: 'center', gap: 11},
  headerIcon: {width: 34, height: 34, borderRadius: 10, backgroundColor: '#1766D8', alignItems: 'center', justifyContent: 'center'},
  headerCopy: {flex: 1, minWidth: 0},
  title: {fontFamily: 'PlusJakartaSans_600SemiBold', color: COLORS.white, fontSize: 15, lineHeight: 21},
  subtitle: {fontFamily: 'PlusJakartaSans_400Regular', color: COLORS.muted, fontSize: 10, lineHeight: 15},
  dropZone: {minHeight: 152, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#2F7FFF', borderRadius: 12, marginTop: 16, alignItems: 'center', justifyContent: 'center', padding: 16, overflow: 'hidden'},
  identityIcon: {width: 72, height: 54, borderRadius: 9, backgroundColor: '#D6E5FF', alignItems: 'center', justifyContent: 'center', marginBottom: 10},
  ktpPreview: {width: '100%', height: 92, marginBottom: 8},
  dropTitle: {fontFamily: 'PlusJakartaSans_500Medium', color: COLORS.white, fontSize: 11, lineHeight: 17, textAlign: 'center'},
  dropMeta: {fontFamily: 'PlusJakartaSans_400Regular', color: COLORS.muted, fontSize: 9, lineHeight: 14, textAlign: 'center'},
  singleAction: {marginTop: 10},
  action: {minHeight: 44, borderRadius: 9, backgroundColor: COLORS.blue, borderWidth: 1, borderColor: COLORS.cyan, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12},
  actionText: {fontFamily: 'PlusJakartaSans_600SemiBold', color: COLORS.white, fontSize: 11},
  pressed: {opacity: 0.82},
  disabled: {opacity: 0.55},
  avatar: {width: 96, height: 96, borderRadius: 48, alignSelf: 'center', backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', marginVertical: 17},
  avatarImage: {width: '100%', height: '100%', borderRadius: 48},
  editBadge: {position: 'absolute', right: 1, bottom: 1, width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.blue, borderWidth: 2, borderColor: COLORS.white, alignItems: 'center', justifyContent: 'center'},
});
