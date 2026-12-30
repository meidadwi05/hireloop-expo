import {normalizePhone, validPhone} from '../phone';
import Ionicons from '@expo/vector-icons/Ionicons';
import {LinearGradient} from 'expo-linear-gradient';
import React, {useMemo, useState} from 'react';
import {Pressable, StyleSheet, Text, View, useWindowDimensions} from 'react-native';

import {calculateAge} from '../onboarding.schemas';
import {IdentityFeedback, useIdentityCheck} from './IdentityFeedback';
import type {EducationDraft, MasterOption, OnboardingAction, OnboardingDraft, RunOnboardingAction} from '../onboarding.types';
import {AddressFields} from './AddressFields';
import {DateField} from './DateField';
import {EducationModal} from './EducationModal';
import {AddField, CheckboxField, SelectField, TextField} from './FormControls';
import {IdentityUploadCards} from './IdentityUploadCards';
import {onboardingApi, type KtpExtractedData} from '../api/onboarding.api';
import {PhotoValidationError} from '../prepare-photo';
import {resolveKtpAddress} from '../ktp-ocr';
import {ConfirmActionModal} from './ConfirmActionModal';
import {ActionOverlayModal, type ActionOverlay} from '../../../shared/components/ActionOverlayModal';

const genderOptions: MasterOption[] = [{value: 'male', label: 'Laki-laki'}, {value: 'female', label: 'Perempuan'}];
const maritalOptions: MasterOption[] = [{value: 'single', label: 'Belum Menikah'}, {value: 'married', label: 'Menikah'}, {value: 'other', label: 'Lainnya'}];

export function PersonalDataStep({nikLocked, storedKtp, production, draft, dispatch, majorOptions, majorLoading, majorError, onRetryMajors, onNext, runAction, errors = {}}: {
  nikLocked?: boolean;
  storedKtp?: boolean;
  production?: boolean;
  draft: OnboardingDraft;
  dispatch: React.Dispatch<OnboardingAction>;
  majorOptions: MasterOption[];
  majorLoading?: boolean;
  majorError?: boolean;
  onRetryMajors?: () => void;
  onNext: () => void;
  runAction: RunOnboardingAction;
  errors?: Record<string, string>;
}) {
  const {width} = useWindowDimensions();
  const [educationOpen, setEducationOpen] = useState(false);
  const [editingEducation, setEditingEducation] = useState<EducationDraft | null>(null);
  const [educationToRemove, setEducationToRemove] = useState<EducationDraft | null>(null);
  const [localOverlay, setLocalOverlay] = useState<ActionOverlay | null>(null);
  const phone = normalizePhone(draft.phone);
  const nikCheck = useIdentityCheck(!nikLocked && /^\d{16}$/.test(draft.nik) ? draft.nik : '', 'NIK', onboardingApi.checkNik);
  const emailCheck = useIdentityCheck(draft.email.trim(), 'email', onboardingApi.checkEmail);
  const phoneCheck = useIdentityCheck(validPhone(phone) ? phone : '', 'nomor HP', onboardingApi.checkPhone);
  const phoneError = errors.phone || (phone && !validPhone(phone) ? 'Tolong masukkan nomor HP yang valid' : undefined);
  const nikError = errors.nik || (draft.nik && draft.nik.length !== 16 ? 'NIK harus terdiri dari tepat 16 digit angka' : undefined);
  const age = useMemo(() => calculateAge(draft.birthDate), [draft.birthDate]);
  const birthDateLimits = useMemo(() => {
    const today = new Date();
    return {
      minimumDate: new Date(today.getFullYear() - 101, today.getMonth(), today.getDate() + 1, 12),
      maximumDate: new Date(today.getFullYear() - 15, today.getMonth(), today.getDate(), 12),
    };
  }, []);
  const setField = <K extends keyof OnboardingDraft>(field: K, value: OnboardingDraft[K]) => dispatch({type: 'set-field', field, value});
  const applyOcr = async (extracted: KtpExtractedData) => {
    if (!nikLocked && extracted.nik) setField('nik', extracted.nik.replace(/\D/g, '').slice(0, 16));
    if (extracted.full_name) setField('fullName', extracted.full_name);
    if (extracted.birth_place) setField('birthPlace', extracted.birth_place);
    if (extracted.birth_date) setField('birthDate', extracted.birth_date);
    if (extracted.gender) setField('gender', extracted.gender);
    if (extracted.marital_status) setField('maritalStatus', extracted.marital_status);
    try {
      const resolvedAddress = await resolveKtpAddress(extracted, draft.identityAddress);
      dispatch({type: 'set-address', target: 'identityAddress', address: resolvedAddress});
    } catch {
      const addressLine = extracted.full_address || extracted.address;
      if (addressLine) dispatch({type: 'set-address', target: 'identityAddress', address: {...draft.identityAddress, addressLine}});
    }
  };

  const continueWhenNikValid = () => {
    if (nikCheck?.status === 'checking') {
      setLocalOverlay({kind: 'error', title: 'NIK Sedang Diperiksa', message: 'Tunggu hingga pemeriksaan NIK selesai.'});
      return;
    }
    if (nikCheck?.status === 'invalid') {
      setLocalOverlay({kind: 'error', title: 'NIK Belum Dapat Digunakan', message: nikCheck.message || 'Periksa kembali NIK Anda.'});
      return;
    }
    onNext();
  };

  const openEducation = (item: EducationDraft | null = null) => {
    setEditingEducation(item);
    setEducationOpen(true);
  };
  const saveEducation = (education: EducationDraft) => {
    setEducationOpen(false);
    runAction({
      loadingMessage: 'Menyimpan pendidikan...',
      successTitle: 'Berhasil!',
      successMessage: 'Pendidikan ditambahkan ke draf pendaftaran.',
    }, () => dispatch({type: 'set-education', education}));
  };
  const removeEducation = (item: EducationDraft) => setEducationToRemove(item);

  return (
    <View testID="personal-data-step" style={styles.stepContent}>
      <IdentityUploadCards
        avatarUrl={draft.avatarUrl}
        initialNoKtp={draft.noKtp}
        onNoKtpChange={value => setField('noKtp', value)}
        stored={storedKtp}
        ktpPath={draft.ktpPath}
        ktpUrl={draft.ktpUrl}
        onAvatarUploaded={result => {
          setField('avatarPath', result.path);
          setField('avatarUrl', result.url);
        }}
        previewUri={draft.previewKtp?.input.uri}
        onClearPreview={() => {
          if (!nikLocked && draft.previewKtp?.nik === draft.nik) setField('nik', '');
          setField('previewKtp', undefined);
        }}
        onKtpUploaded={async (input, extracted) => {
          const nik = String(extracted.nik);
          if (nikLocked && nik !== draft.nik) throw new PhotoValidationError('KTP Tidak Sesuai', 'NIK pada foto tidak sesuai dengan NIK tersimpan.');
          setField('previewKtp', {input, nik});
          await applyOcr(extracted);
        }}
      />
      {errors.avatarPath || errors.ktpPath ? <Text style={styles.inlineError}>{errors.avatarPath || errors.ktpPath}</Text> : null}
      <View testID="personal-information-card" style={[styles.card, width < 390 && styles.cardNarrow]}>
        <View style={styles.sectionTitle}><Ionicons name="person-outline" size={25} color="#2F7FFF" /><Text style={styles.sectionTitleText}>Informasi Pribadi</Text></View>
        <TextField
          label="Nomor Induk Kependudukan (NIK)"
          disabled={nikLocked}
          required={production}
          value={draft.nik}
          onChangeText={value => setField('nik', value.replace(/\D/g, '').slice(0, 16))}
          keyboardType="number-pad"
          maxLength={16}
          placeholder="Contoh: 3275010101900001"
          error={nikError || (nikCheck?.status === 'invalid' ? nikCheck.message : undefined)}
        />
        <View style={styles.nikNotice}>
          <Ionicons name="alert-circle-outline" size={16} color="#2563EB" style={styles.nikNoticeIcon} />
          <Text style={styles.nikNoticeText}>silahkan lengkapi NIK dan unggah KTP apabila sudah tersedia</Text>
        </View>
        <Text style={styles.nikWarning}>NIK tidak dapat diedit setelah disimpan.</Text>
        {!nikError && nikCheck?.status !== 'invalid' && <IdentityFeedback feedback={nikCheck} />}
        <TextField label="Nama Lengkap" required value={draft.fullName} onChangeText={value => setField('fullName', value)} placeholder="Contoh: Andi Permana" error={errors.fullName} />
      <TextField label="Email" disabled value={draft.email} placeholder="Email akun" />
      <IdentityFeedback feedback={emailCheck} />
      <SelectField label="Jenis Kelamin" required value={draft.gender} onChange={value => setField('gender', value as OnboardingDraft['gender'])} options={genderOptions} placeholder="Pilih jenis kelamin" error={errors.gender} />
      <View style={[styles.columns, width < 390 && styles.columnsNarrow]}>
        <View style={styles.column}><TextField label="Tempat Lahir" required value={draft.birthPlace} onChangeText={value => setField('birthPlace', value)} placeholder="Contoh: Jakarta" error={errors.birthPlace} /></View>
        <View style={styles.column}><DateField label="Tanggal Lahir" required value={draft.birthDate} onChange={value => setField('birthDate', value)} {...birthDateLimits} error={errors.birthDate} /></View>
      </View>
      <TextField label="Usia" disabled value={age === null ? '-' : String(age)} />
      <SelectField label="Status Pernikahan" required value={draft.maritalStatus} onChange={value => setField('maritalStatus', value as OnboardingDraft['maritalStatus'])} options={maritalOptions} placeholder="Pilih status pernikahan" error={errors.maritalStatus} />
      <TextField label="No. Handphone / WhatsApp" required value={phone}
        onChangeText={value => setField('phone', normalizePhone(value).slice(0, 15))}
        keyboardType="phone-pad" placeholder="628xxxxxxxxxx"
        error={phoneError || (phoneCheck?.status === 'invalid' ? phoneCheck.message : undefined)} />
      {!phoneError && phoneCheck?.status !== 'invalid' && <IdentityFeedback feedback={phoneCheck} />}
      <AddressFields label="Alamat KTP" value={draft.identityAddress} onChange={address => dispatch({type: 'set-address', target: 'identityAddress', address})} errors={errors} errorPrefix="identityAddress" error={errors.identityAddress} />
      <AddressFields
        label="Alamat Domisili"
        disabled={draft.domicileSameAsIdentity}
        value={draft.domicileAddress}
        errors={errors} errorPrefix="domicileAddress" error={errors.domicileAddress}
        onChange={address => dispatch({type: 'set-address', target: 'domicileAddress', address})}
        afterAddressLine={(
          <View style={styles.sameAddress} testID="same-address-after-domicile">
            <CheckboxField label="Sama dengan alamat di KTP" checked={draft.domicileSameAsIdentity} onChange={value => setField('domicileSameAsIdentity', value)} />
          </View>
        )}
      />

      <AddField label="Pendidikan Terakhir" required placeholder={draft.educations.length ? 'Tambah pendidikan lainnya' : 'Belum ada pendidikan ditambahkan'} onPress={() => openEducation()} />
      {errors.educations ? <Text style={styles.inlineError}>{errors.educations}</Text> : null}
      {draft.educations.map(item => (
        <View key={item.id} style={styles.itemCard}>
          <View style={styles.itemIcon}><Ionicons name="school" size={17} color="#0B66EE" /></View>
          <View style={styles.itemCopy}>
            <Text style={styles.itemTitle}>{item.educationLevel}{item.schoolName ? ` - ${item.schoolName}` : ''}</Text>
            {item.majorName ? <Text style={styles.itemMeta}>Jurusan: {item.majorName}</Text> : null}
            {item.startDate ? <Text style={styles.itemMeta}>{item.startDate}{item.ongoing ? ' - Sekarang' : item.endDate ? ` - ${item.endDate}` : ''}</Text> : null}
          </View>
          <View style={styles.itemActions}>
            <Pressable accessibilityLabel="Edit pendidikan" onPress={() => openEducation(item)} style={styles.itemAction}><Ionicons name="create-outline" size={20} color="#087BFF" /></Pressable>
            <Pressable accessibilityLabel="Hapus pendidikan" onPress={() => removeEducation(item)} style={styles.itemAction}><Ionicons name="trash-outline" size={20} color="#FF3347" /></Pressable>
          </View>
        </View>
      ))}

      <View style={styles.privacy}><Ionicons name="shield-checkmark-outline" size={25} color="#3B86FF" /><Text style={styles.privacyText}>Data yang Anda berikan ke sistem kami akan dilindungi dan hanya digunakan untuk kebutuhan rekrutmen.</Text></View>
      <Pressable accessibilityRole="button" onPress={continueWhenNikValid} style={styles.primaryButton}>
        <LinearGradient colors={['#0B5CFF', '#00D8F4']} end={{x: 1, y: 0}} start={{x: 0, y: 0}} style={styles.gradient}><Text style={styles.primaryText}>Selanjutnya</Text></LinearGradient>
      </Pressable>

        {educationOpen ? <EducationModal visible initialValue={editingEducation} majorOptions={majorOptions} majorLoading={majorLoading} majorError={majorError} onRetryMajors={onRetryMajors} onCancel={() => setEducationOpen(false)} onSave={saveEducation} /> : null}
        <ConfirmActionModal
          visible={Boolean(educationToRemove)}
          destructive
          title="Hapus pendidikan?"
          message={educationToRemove ? `${educationToRemove.educationLevel} - ${educationToRemove.schoolName}. Data yang dihapus tidak dapat dikembalikan.` : ''}
          onCancel={() => setEducationToRemove(null)}
          onConfirm={() => {
            if (educationToRemove) dispatch({type: 'remove-education', id: educationToRemove.id});
            setEducationToRemove(null);
          }}
        />
        {localOverlay ? <ActionOverlayModal overlay={localOverlay} onClose={() => setLocalOverlay(null)} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stepContent: {width: '100%', gap: 16},
  card: {width: '100%', maxWidth: 620, alignSelf: 'center', backgroundColor: '#061D52', borderRadius: 22, paddingHorizontal: 24, paddingTop: 31, paddingBottom: 30},
  cardNarrow: {borderRadius: 18, paddingHorizontal: 16, paddingTop: 25},
  sectionTitle: {flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 31},
  sectionTitleText: {fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white', fontSize: 19},
  columns: {flexDirection: 'row', gap: 12},
  columnsNarrow: {flexDirection: 'column', gap: 0},
  column: {flex: 1, minWidth: 0},
  sameAddress: {marginBottom: 10},
  nikNotice: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 12,
    backgroundColor: '#EFF6FF', paddingHorizontal: 16, paddingVertical: 12, marginBottom: 8,
  },
  nikNoticeIcon: {marginTop: 2},
  nikNoticeText: {flex: 1, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 20, color: '#1E3A8A'},
  nikWarning: {color: '#FACC15', marginBottom: 14},
  itemCard: {backgroundColor: 'white', borderRadius: 11, padding: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 9},
  itemIcon: {width: 28, height: 28, borderRadius: 14, backgroundColor: '#E8F1FF', alignItems: 'center', justifyContent: 'center'},
  itemCopy: {flex: 1, minWidth: 0},
  itemActions: {flexDirection: 'row', alignItems: 'center'},
  itemAction: {width: 40, height: 44, alignItems: 'center', justifyContent: 'center'},
  itemTitle: {fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, color: '#172036'},
  itemMeta: {fontFamily: 'PlusJakartaSans_400Regular', fontSize: 9, color: '#616A79', marginTop: 2},
  privacy: {flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#0B2A62', borderRadius: 12, padding: 14, marginTop: 14, marginBottom: 22},
  privacyText: {flex: 1, fontFamily: 'PlusJakartaSans_400Regular', fontSize: 10, lineHeight: 15, color: '#438AFF'},
  primaryButton: {height: 56, borderRadius: 11, overflow: 'hidden'},
  gradient: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  primaryText: {fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white', fontSize: 15},
  inlineError: {fontFamily: 'PlusJakartaSans_400Regular', color: '#FF8B93', fontSize: 11, marginTop: -14, marginBottom: 14},
});
