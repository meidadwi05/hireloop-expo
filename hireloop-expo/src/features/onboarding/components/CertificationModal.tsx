import Ionicons from '@expo/vector-icons/Ionicons';
import {LinearGradient} from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';
import React, {useState} from 'react';
import {ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {FormFieldPressable} from '../../../components/forms/FormFieldPressable';
import {withMinimumDelay} from '../../../shared/utils/with-minimum-delay';
import {onboardingApi} from '../api/onboarding.api';
import type {CertificationDraft} from '../onboarding.types';
import {DateField, isoToLocalDate} from './DateField';
import {CheckboxField, TextField} from './FormControls';

const MAX_FILE_SIZE = 2 * 1024 * 1024;

function emptyCertification(): CertificationDraft {
  return {id: `profile-file-${Date.now()}`, type: 'document', name: '', issuer: '', issuedDate: '', expiredDate: '', noExpiry: false, credentialId: ''};
}

export function CertificationModal({visible, initialValue, onCancel, onSave}: {
  visible: boolean;
  initialValue: CertificationDraft | null;
  onCancel: () => void;
  onSave: (certification: CertificationDraft) => void;
}) {
  const [value, setValue] = useState<CertificationDraft>(() => initialValue ? {...initialValue} : emptyCertification());
  const [file, setFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [attempted, setAttempted] = useState(false);
  const fieldErrors: Record<string, string> = {};
  const certificate = value.type === 'certification';
  if (!value.name.trim()) fieldErrors.name = certificate ? 'Nama sertifikasi wajib diisi' : 'Nama file wajib diisi';
  if (certificate) {
    if (!value.issuer.trim()) fieldErrors.issuer = 'Nama organisasi wajib diisi';
    if (!value.issuedDate) fieldErrors.issuedDate = 'Tanggal terbit wajib diisi';
    if (value.credentialId.length > 255) fieldErrors.credentialId = 'ID kredensial maksimal 255 karakter';
    if (!value.noExpiry && value.expiredDate && value.expiredDate < value.issuedDate) {
      fieldErrors.expiredDate = 'Tanggal kedaluwarsa harus setelah tanggal terbit';
    }
  }
  const [error, setError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  const update = <K extends keyof CertificationDraft>(field: K, next: CertificationDraft[K]) => {
    setValue(current => ({...current, [field]: next}));
  };

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/jpeg', 'image/png'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_FILE_SIZE) {
      setError('Ukuran dokumen maksimal 2 MB.');
      return;
    }
    setFile(asset);
    setError('');
  };

  const save = async () => {
    setAttempted(true);
    const missingFile = !file && !value.remotePath;
    if (missingFile) setError('Dokumen wajib diunggah (PDF, JPG, atau PNG).');
    if (missingFile || Object.keys(fieldErrors).length) return;
    setUploading(true);
    try {
      let next = value;
      await withMinimumDelay(async () => {
        if (file) {
          const uploaded = await onboardingApi.uploadCertification({
            uri: file.uri,
            name: file.name,
            mimeType: file.mimeType ?? 'application/octet-stream',
            file: file.file ?? undefined,
          });
          next = {...value, remotePath: uploaded.path, originalName: uploaded.originalName, mimeType: uploaded.mimeType, fileSize: uploaded.fileSize ?? file.size};
        }
      });
      onSave(next);
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : 'Dokumen gagal diunggah. Silakan coba lagi.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={uploading ? undefined : uploadError ? () => setUploadError('') : onCancel}>
      <SafeAreaView style={styles.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
          <View style={[styles.card, (uploading || uploadError) && styles.loadingCard]}>
            {uploading ? (
              <View accessibilityRole="alert" accessibilityLiveRegion="assertive" accessibilityState={{busy: true}} style={styles.loadingContent}>
                <View style={styles.loadingIcon}><ActivityIndicator size="large" color="#087BFF" /></View>
                <Text style={styles.loadingTitle}>Mohon tunggu</Text>
                <Text style={styles.loadingMessage}>Mengunggah dan menyimpan berkas...</Text>
              </View>
            ) : uploadError ? (
              <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.loadingContent}>
                <View style={[styles.loadingIcon, styles.errorIcon]}><Ionicons name="close" size={52} color="white" /></View>
                <Text style={[styles.loadingTitle, styles.errorTitle]}>Gagal Mengunggah</Text>
                <Text style={styles.loadingMessage}>{uploadError}</Text>
                <Pressable onPress={() => setUploadError('')} style={styles.errorButton}><LinearGradient colors={['#E5313D', '#B31222']} end={{x: 1, y: 0}} start={{x: 0, y: 0}} style={styles.errorButtonGradient}><Text style={styles.errorButtonText}>OK</Text></LinearGradient></Pressable>
              </View>
            ) : (
              <>
            <View style={styles.header}>
              <View><Text style={styles.title}>{initialValue ? 'Edit Berkas' : 'Tambah Berkas'}</Text><Text style={styles.subtitle}>Tambahkan dokumen atau sertifikasi pendukung</Text></View>
              <Pressable accessibilityLabel="Tutup modal sertifikasi" onPress={onCancel} hitSlop={10}><Ionicons name="close" size={25} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
              <View style={styles.segmented}>{(['document', 'certification'] as const).map(type => <Pressable key={type} onPress={() => update('type', type)} style={[styles.segment, value.type === type && styles.segmentActive]}><Text style={[styles.segmentText, value.type === type && styles.segmentTextActive]}>{type === 'document' ? 'Dokumen' : 'Sertifikasi'}</Text></Pressable>)}</View>
              <TextField tone="light" label={value.type === 'document' ? 'Nama Dokumen' : 'Nama Sertifikat'} required error={attempted ? fieldErrors.name : undefined} value={value.name} onChangeText={next => update('name', next)} placeholder={value.type === 'document' ? 'Contoh: CV terbaru' : 'Contoh: Google Data Analytics'} />
              {value.type === 'certification' ? <>
                <TextField tone="light" label="Penerbit" required error={attempted ? fieldErrors.issuer : undefined} value={value.issuer} onChangeText={next => update('issuer', next)} placeholder="Nama lembaga penerbit" />
                <DateField tone="light" label="Tanggal Terbit" required error={attempted ? fieldErrors.issuedDate : undefined} value={value.issuedDate} onChange={next => update('issuedDate', next)} maximumDate={new Date()} />
                <DateField tone="light" label="Tanggal Kedaluwarsa (Opsional)" disabled={value.noExpiry} error={attempted ? fieldErrors.expiredDate : undefined} value={value.expiredDate} onChange={next => update('expiredDate', next)} minimumDate={isoToLocalDate(value.issuedDate) ?? undefined} />
                <CheckboxField tone="light" label="Tidak memiliki tanggal kedaluwarsa" checked={value.noExpiry} onChange={next => { update('noExpiry', next); if (next) update('expiredDate', ''); }} />
                <TextField tone="light" label="ID Kredensial (Opsional)" error={attempted ? fieldErrors.credentialId : undefined} value={value.credentialId} onChangeText={next => update('credentialId', next)} placeholder="ID kredensial" />
              </> : null}
              <FormFieldPressable accessibilityRole="button" accessibilityLabel="Pilih dokumen sertifikat" containerStyle={styles.fileButton} onPress={pickFile}>
                <Ionicons name="cloud-upload-outline" size={23} color="#087BFF" />
                <View style={styles.fileCopy}><Text style={styles.fileTitle}>{file?.name ?? value.originalName ?? 'Pilih dokumen'}</Text><Text style={styles.fileHint}>PDF, JPG, atau PNG · maksimal 2 MB</Text></View>
              </FormFieldPressable>
              {error ? <Text style={styles.error} accessibilityLiveRegion="assertive">{error}</Text> : null}
            </ScrollView>
            <View style={styles.actions}>
              <Pressable onPress={onCancel} style={styles.cancel}><Text style={styles.cancelText}>Batal</Text></Pressable>
              <Pressable onPress={save} style={styles.save}><LinearGradient colors={['#0B5CFF', '#00D8F4']} end={{x: 1, y: 0}} start={{x: 0, y: 0}} style={styles.saveGradient}><Text style={styles.saveText}>{initialValue ? 'Simpan' : 'Tambah'}</Text></LinearGradient></Pressable>
            </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: 'rgba(1,5,20,0.78)', justifyContent: 'center', padding: 12},
  keyboard: {maxHeight: '92%', width: '100%', maxWidth: 460, alignSelf: 'center'},
  card: {backgroundColor: 'white', borderRadius: 24, overflow: 'hidden', maxHeight: '100%'},
  loadingCard: {minHeight: 330, justifyContent: 'center'},
  loadingContent: {alignItems: 'center', padding: 30},
  loadingIcon: {width: 104, height: 104, borderRadius: 52, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center'},
  loadingTitle: {fontFamily: 'PlusJakartaSans_700Bold', color: '#087BFF', fontSize: 28, marginTop: 18},
  loadingMessage: {fontFamily: 'PlusJakartaSans_400Regular', color: '#222', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 10},
  errorIcon: {backgroundColor: '#EF3340'},
  errorTitle: {color: '#D91E2B'},
  errorButton: {height: 48, minWidth: 170, borderRadius: 12, overflow: 'hidden', marginTop: 24},
  errorButtonText: {fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white', fontSize: 14},
  header: {paddingHorizontal: 18, paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: '#E7E9ED', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'},
  title: {fontFamily: 'PlusJakartaSans_700Bold', fontSize: 21, color: '#111'},
  subtitle: {fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, color: '#555', marginTop: 5},
  content: {padding: 18},
  segmented: {flexDirection: 'row', borderRadius: 11, backgroundColor: '#EEF3FA', padding: 4, marginBottom: 18},
  segment: {flex: 1, minHeight: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center'},
  segmentActive: {backgroundColor: '#087BFF'},
  segmentText: {fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, color: '#64748B'},
  segmentTextActive: {color: 'white'},
  fileButton: {minHeight: 72, borderRadius: 12, borderStyle: 'dashed', borderColor: '#80AEFF', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14},
  fileCopy: {flex: 1},
  fileTitle: {fontFamily: 'PlusJakartaSans_600SemiBold', color: '#172036', fontSize: 13},
  fileHint: {fontFamily: 'PlusJakartaSans_400Regular', color: '#687386', fontSize: 10, marginTop: 3},
  error: {fontFamily: 'PlusJakartaSans_400Regular', color: '#D91E2B', fontSize: 11, marginTop: 10},
  actions: {flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingBottom: 18},
  cancel: {flex: 1, height: 50, borderRadius: 10, borderWidth: 1, borderColor: '#AEB4BE', alignItems: 'center', justifyContent: 'center'},
  cancelText: {fontFamily: 'PlusJakartaSans_500Medium', fontSize: 14},
  save: {flex: 1, height: 50, borderRadius: 10, overflow: 'hidden'},
  saveGradient: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  saveText: {fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 14, color: 'white'},
  errorButtonGradient: {flex: 1, alignItems: 'center', justifyContent: 'center'},
});
