import {identityNotice} from '../../identity';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import {router} from 'expo-router';
import React, {useMemo, useState} from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {FormTextInput} from '../../../components/forms/FormTextInput';
import {toAppApiError} from '../../../core/api/api-error';
import {AVATAR_SIZE_ERROR, MAX_AVATAR_BYTES, profileApi} from '../api/profile.api';
import {calculateProfileCompletion, formatAddress} from '../profile.mapper';
import {hasFormChanges} from '../profile-form-state';
import {useProfile, useProfileMutation} from '../hooks/use-profile';
import {exportAtsCv} from '../ats-cv';
import {
  PrimaryButton,
  ProfileCard,
  ProfileHeader,
  ProfilePage,
  ScreenState,
  profileColors,
  profileFonts,
} from '../components/profile-ui';
import {useActionFeedback} from '../../../shared/components/ActionFeedbackProvider';
import {ActionOverlayModal} from '../../../shared/components/ActionOverlayModal';

const menuItems = [
  {label: 'Data Diri', subtitle: 'Identitas, kontak & pendidikan', icon: 'id-card-outline' as const, route: '/(candidate)/profile/personal-data'},
  {label: 'Pengalaman', subtitle: 'Pengalaman kerja kandidat', icon: 'briefcase-outline' as const, route: '/(candidate)/profile/experience'},
  {label: 'Keahlian', subtitle: 'Keahlian & bahasa', icon: 'construct-outline' as const, route: '/(candidate)/profile/skills'},
  {label: 'Preferensi Kerja', subtitle: 'Posisi, lokasi & gaji', icon: 'options-outline' as const, route: '/(candidate)/profile/work-preferences'},
  {label: 'Dokumen & Sertifikat', subtitle: 'CV dan sertifikasi', icon: 'document-text-outline' as const, route: '/(candidate)/profile/documents'},
  {label: 'Pengaturan Akun', subtitle: 'Kelola akun Anda', icon: 'settings-outline' as const, route: '/(candidate)/(tabs)/account'},
];

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'HL';
}

export function ProfileScreen() {
  const feedback = useActionFeedback();
  const profile = useProfile();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [avatarSourceOpen, setAvatarSourceOpen] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [about, setAbout] = useState('');
  const [cvDownloading, setCvDownloading] = useState(false);
  const [cvError, setCvError] = useState('');
  const updateDescription = useProfileMutation(profileApi.updateDescription);
  const uploadAvatar = useProfileMutation(profileApi.uploadAvatar);
  const data = profile.data;
  const visibleAvatarUrl = data?.avatarUrl && failedAvatarUrl !== data.avatarUrl ? data.avatarUrl : null;
  const completion = useMemo(() => data ? calculateProfileCompletion(data) : 0, [data]);
  const aboutChanged = hasFormChanges(data?.selfDescription ?? '', about);

  const chooseAvatar = async (source: 'camera' | 'gallery') => {
    setAvatarSourceOpen(false);
    try {
      const permission = Platform.OS === 'web'
        ? null
        : source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission && !permission.granted) {
        Alert.alert(
          'Izin diperlukan',
          source === 'camera'
            ? 'Izinkan akses kamera untuk mengambil foto profil.'
            : 'Izinkan akses galeri untuk memilih foto profil.',
        );
        return;
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      };
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      const size = asset.file?.size ?? asset.fileSize;
      if ((size ?? 0) > MAX_AVATAR_BYTES) {
        setAvatarError(AVATAR_SIZE_ERROR);
        return;
      }
      const mimeType = asset.mimeType ?? (asset.fileName?.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg');
      if (!['image/jpeg', 'image/png'].includes(mimeType)) {
        Alert.alert('Format tidak didukung', 'Gunakan foto JPG, JPEG, atau PNG.');
        return;
      }
      const extension = mimeType === 'image/png' ? 'png' : 'jpg';
      await feedback.runAction({
        loadingMessage: 'Mengunggah foto profil...',
        successTitle: 'Foto Profil Diperbarui',
        successMessage: 'Foto profil Anda berhasil diperbarui.',
        errorTitle: 'Gagal Memperbarui Foto',
        operation: () => uploadAvatar.mutateAsync({
          uri: asset.uri,
          name: asset.fileName?.trim() || `avatar-${Date.now()}.${extension}`,
          mimeType,
          size,
          file: asset.file,
        }),
      });
    } catch (error) {
      Alert.alert('Foto tidak dapat dipilih', toAppApiError(error).message);
    }
  };

  const openCv = async () => {
    if (!data || cvDownloading) return;
    setCvDownloading(true);
    setCvError('');
    try {
      await exportAtsCv(await profileApi.getAtsProfile());
    } catch (error) {
      setCvError(toAppApiError(error).message);
    } finally {
      setCvDownloading(false);
    }
  };

  const openAbout = () => {
    setAbout(data?.selfDescription ?? '');
    setAboutOpen(true);
  };

  const saveAbout = async () => {
    if (!aboutChanged || updateDescription.isPending) return;
    await feedback.runAction({
      loadingMessage: 'Menyimpan deskripsi profil...',
      successTitle: 'Profil Diperbarui',
      successMessage: 'Tentang Saya berhasil diperbarui.',
      errorTitle: 'Gagal Menyimpan Profil',
      operation: () => updateDescription.mutateAsync(about.trim()),
      onSuccessExit: () => setAboutOpen(false),
    });
  };

  return (
    <View style={styles.screen}>
      <ProfileHeader title="Profil Saya" rightIcon="settings-outline" onRightPress={() => router.push('/(candidate)/(tabs)/account' as never)} fallback="/(candidate)/(tabs)/home" />
      {profile.isLoading || profile.isError || !data ? (
        <ScreenState
          loading={profile.isLoading}
          loadingVariant="profile"
          error={profile.isError ? toAppApiError(profile.error).message : !data ? 'Profil kandidat tidak ditemukan.' : undefined}
          onRetry={() => void profile.refetch()}
        />
      ) : (
        <ProfilePage refreshControl={undefined}>
          <ProfileCard style={styles.summaryCard}>
            <View style={styles.avatarWrap}>
              {visibleAvatarUrl ? (
                <Image
                  accessibilityIgnoresInvertColors
                  onError={() => setFailedAvatarUrl(visibleAvatarUrl)}
                  source={{uri: visibleAvatarUrl}}
                  style={styles.avatar}
                />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarInitials}>{initials(data.fullName)}</Text></View>
              )}
              <Pressable accessibilityLabel="Ubah foto profil" onPress={() => setAvatarSourceOpen(true)} style={styles.cameraButton}>
                <Ionicons name="camera-outline" size={19} color="white" />
              </Pressable>
            </View>
            <View style={styles.summaryCopy}>
              <Text numberOfLines={2} style={styles.name}>{data.fullName || 'Kandidat HireLoop'}</Text>
              <View style={styles.availableBadge}><View style={styles.availableDot} /><Text style={styles.availableText}>Tersedia untuk bekerja</Text></View>
              <View style={styles.metaRow}><Ionicons name="location-outline" size={18} color={profileColors.blue} /><Text numberOfLines={2} style={styles.metaText}>{data.domicileAddress?.regencyName || data.ktpAddress?.regencyName || 'Lokasi belum dilengkapi'}</Text></View>
              <View style={styles.metaRow}><Ionicons name="briefcase-outline" size={18} color={profileColors.blue} /><Text style={styles.metaText}>{data.experienceYears} tahun pengalaman</Text></View>
            </View>
          </ProfileCard>
          {(!data.nik || !data.ktpUrl) && <View style={{backgroundColor: '#EAF3FF', padding: 14, borderRadius: 14, gap: 10}}>
            <Text style={{color: '#123C78', lineHeight: 20}}>{identityNotice}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push('/(candidate)/profile/personal-data?edit=identity' as never)}>
              <Text style={{color: profileColors.blue, fontWeight: '700'}}>Lengkapi NIK / KTP</Text>
            </Pressable>
          </View>}

          <ProfileCard>
            <View style={styles.completionHeader}><Text style={styles.cardTitle}>Kelengkapan Profil</Text><Text style={styles.completionValue}>{completion}%</Text></View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, {width: `${completion}%`}]} /></View>
            <Text style={styles.helper}>Lengkapi profil Anda untuk kesempatan kerja yang lebih besar.</Text>
            <PrimaryButton
              label={cvDownloading ? 'Menyiapkan CV ATS...' : 'Lihat / Unduh CV'}
              icon="download-outline"
              disabled={cvDownloading}
              onPress={() => void openCv()}
            />
            {cvError ? (
              <Text accessibilityRole="alert" style={styles.cvError}>CV ATS gagal diunduh. {cvError}</Text>
            ) : null}
          </ProfileCard>

          <ProfileCard>
            <View style={styles.aboutHeader}><Text style={styles.cardTitle}>Tentang Saya</Text><Pressable accessibilityLabel="Ubah Tentang Saya" onPress={openAbout}><Ionicons name="pencil" size={20} color={profileColors.blue} /></Pressable></View>
            <Text style={[styles.aboutText, !data.selfDescription && styles.emptyText]}>{data.selfDescription || 'Tambahkan ringkasan singkat tentang pengalaman dan tujuan karier Anda.'}</Text>
          </ProfileCard>

          <ProfileCard style={styles.menuCard}>
            <Text style={[styles.cardTitle, styles.menuTitle]}>Kelola Profil</Text>
            {menuItems.map((item, index) => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => item.route ? router.push(item.route as never) : Alert.alert(item.label, 'Fitur ini akan tersedia pada pembaruan berikutnya.')}
                style={[styles.menuRow, index === menuItems.length - 1 && styles.menuRowLast]}
              >
                <Ionicons name={item.icon} size={23} color={profileColors.blue} />
                <View style={styles.menuCopy}><Text style={styles.menuLabel}>{item.label}</Text><Text style={styles.menuSubtitle}>{item.subtitle}</Text></View>
                <Ionicons name="chevron-forward" size={21} color="#667085" />
              </Pressable>
            ))}
          </ProfileCard>

          <Text style={styles.hiddenAddress} accessibilityElementsHidden>{formatAddress(data.domicileAddress)}</Text>
        </ProfilePage>
      )}

      <Modal animationType="fade" transparent visible={aboutOpen} onRequestClose={() => setAboutOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Ubah Tentang Saya</Text>
            <FormTextInput
              accessibilityLabel="Tentang Saya"
              containerStyle={styles.aboutInputFrame}
              inputStyle={styles.aboutInput}
              multiline
              maxLength={1000}
              onChangeText={setAbout}
              placeholder="Ceritakan pengalaman dan tujuan karier Anda"
              textAlignVertical="top"
              value={about}
            />
            <Text style={styles.counter}>{about.length}/1000</Text>
            <View style={styles.modalButtons}>
              <Pressable onPress={() => setAboutOpen(false)} style={styles.cancelButton}><Text style={styles.cancelText}>Batal</Text></Pressable>
              <Pressable accessibilityState={{disabled: !aboutChanged || updateDescription.isPending}} disabled={!aboutChanged || updateDescription.isPending} onPress={() => void saveAbout()} style={[styles.saveButton, (!aboutChanged || updateDescription.isPending) && styles.saveButtonDisabled]}><Text style={styles.saveText}>{updateDescription.isPending ? 'Menyimpan...' : 'Simpan'}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {avatarSourceOpen ? <Modal animationType="fade" transparent visible onRequestClose={() => setAvatarSourceOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.avatarSourceCard}>
            <Text style={styles.modalTitle}>Ubah Foto Profil</Text>
            <Text style={styles.avatarSourceHelper}>Pilih sumber foto yang ingin digunakan.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Ambil foto dari kamera" onPress={() => void chooseAvatar('camera')} style={styles.avatarSourceButton}>
              <Ionicons name="camera-outline" size={22} color={profileColors.blue} />
              <Text style={styles.avatarSourceText}>Ambil dari Kamera</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Pilih foto dari galeri" onPress={() => void chooseAvatar('gallery')} style={styles.avatarSourceButton}>
              <Ionicons name="images-outline" size={22} color={profileColors.blue} />
              <Text style={styles.avatarSourceText}>Pilih dari Galeri</Text>
            </Pressable>
            <Pressable onPress={() => setAvatarSourceOpen(false)} style={styles.avatarSourceCancel}><Text style={styles.cancelText}>Batal</Text></Pressable>
          </View>
        </View>
      </Modal> : null}
      {avatarError ? (
        <ActionOverlayModal overlay={{kind: 'error', title: 'Gagal Memperbarui Foto', message: avatarError}} onClose={() => setAvatarError('')} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: profileColors.background},
  summaryCard: {flexDirection: 'row', alignItems: 'center', gap: 16},
  avatarWrap: {width: 108, height: 108, flexShrink: 0},
  avatar: {width: 104, height: 104, borderRadius: 52, backgroundColor: '#E8EEF6'},
  avatarFallback: {alignItems: 'center', justifyContent: 'center'},
  avatarInitials: {fontFamily: profileFonts.bold, fontSize: 28, color: profileColors.navy},
  cameraButton: {position: 'absolute', right: 0, bottom: 2, width: 38, height: 38, borderRadius: 19, backgroundColor: profileColors.navy, borderWidth: 3, borderColor: 'white', alignItems: 'center', justifyContent: 'center'},
  summaryCopy: {flex: 1, minWidth: 0, gap: 7},
  name: {fontFamily: profileFonts.bold, fontSize: 19, lineHeight: 25, color: profileColors.ink},
  availableBadge: {alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, backgroundColor: '#E0FAEE', paddingHorizontal: 9, paddingVertical: 5},
  availableDot: {width: 8, height: 8, borderRadius: 4, backgroundColor: profileColors.green},
  availableText: {fontFamily: profileFonts.semibold, fontSize: 9.5, color: '#168457'},
  metaRow: {flexDirection: 'row', alignItems: 'center', gap: 7},
  metaText: {flex: 1, fontFamily: profileFonts.regular, fontSize: 11.5, lineHeight: 16, color: profileColors.muted},
  completionHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  cardTitle: {fontFamily: profileFonts.bold, fontSize: 15, color: profileColors.ink},
  completionValue: {fontFamily: profileFonts.bold, fontSize: 15, color: profileColors.blue},
  progressTrack: {height: 9, borderRadius: 5, backgroundColor: '#E7ECF3', marginTop: 12, overflow: 'hidden'},
  progressFill: {height: '100%', borderRadius: 5, backgroundColor: profileColors.blue},
  helper: {fontFamily: profileFonts.regular, fontSize: 11, lineHeight: 17, color: profileColors.muted, marginVertical: 10},
  cvError: {fontFamily: profileFonts.regular, fontSize: 11, lineHeight: 17, color: '#B42318', marginTop: 8},
  aboutHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  aboutText: {fontFamily: profileFonts.regular, fontSize: 12, lineHeight: 19, color: '#344054', marginTop: 12},
  emptyText: {color: '#98A2B3', fontStyle: 'italic'},
  menuCard: {paddingBottom: 4},
  menuTitle: {paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#E3E9F2'},
  menuRow: {minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#E3E9F2'},
  menuRowLast: {borderBottomWidth: 0},
  menuCopy: {flex: 1, minWidth: 0},
  menuLabel: {fontFamily: profileFonts.semibold, fontSize: 13, color: profileColors.ink},
  menuSubtitle: {fontFamily: profileFonts.regular, fontSize: 10.5, color: profileColors.muted, marginTop: 2},
  hiddenAddress: {position: 'absolute', width: 1, height: 1, opacity: 0},
  modalBackdrop: {flex: 1, backgroundColor: 'rgba(0,20,55,0.55)', justifyContent: 'center', padding: 20},
  modalCard: {backgroundColor: 'white', borderRadius: 18, padding: 18},
  avatarSourceCard: {backgroundColor: 'white', borderRadius: 18, padding: 18, gap: 10},
  avatarSourceHelper: {fontFamily: profileFonts.regular, fontSize: 12, lineHeight: 18, color: profileColors.muted, marginBottom: 4},
  avatarSourceButton: {minHeight: 52, borderRadius: 11, borderWidth: 1, borderColor: '#D8E1EC', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14},
  avatarSourceText: {fontFamily: profileFonts.semibold, fontSize: 13, color: profileColors.ink},
  avatarSourceCancel: {minHeight: 44, alignItems: 'center', justifyContent: 'center'},
  modalTitle: {fontFamily: profileFonts.bold, fontSize: 18, color: profileColors.ink},
  aboutInputFrame: {height: 150, alignItems: 'stretch', borderRadius: 12, padding: 12, marginTop: 14},
  aboutInput: {height: 122, padding: 0, fontFamily: profileFonts.regular, fontSize: 13, color: profileColors.ink},
  counter: {fontFamily: profileFonts.regular, fontSize: 10, color: profileColors.muted, textAlign: 'right', marginTop: 5},
  modalButtons: {flexDirection: 'row', gap: 10, marginTop: 14},
  cancelButton: {flex: 1, minHeight: 46, borderRadius: 10, borderWidth: 1.5, borderColor: profileColors.blue, alignItems: 'center', justifyContent: 'center'},
  cancelText: {fontFamily: profileFonts.semibold, color: profileColors.blue},
  saveButton: {flex: 1, minHeight: 46, borderRadius: 10, backgroundColor: profileColors.blue, alignItems: 'center', justifyContent: 'center'},
  saveButtonDisabled: {opacity: 0.5},
  saveText: {fontFamily: profileFonts.bold, color: 'white'},
});
