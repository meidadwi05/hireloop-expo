import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {identityNotice} from './identity';

type Props =
  | {variant: 'profile'; onEdit: () => void}
  | {variant: 'onboarding' | 'personal' | 'edit' | 'apply'; onEdit?: never};

export function IdentityNotice({variant, onEdit}: Props) {
  const profile = variant === 'profile';
  return (
    <View testID="identity-notice" style={[styles.box, styles[variant]]}>
      <View style={[styles.row, (profile || variant === 'apply') && styles.wide]}>
        {variant !== 'edit' && (
          <Ionicons name="alert-circle-outline"
            size={profile ? 20 : 16} color="#2563EB" style={styles.icon} />
        )}
        <View style={styles.copy}>
          {profile && <Text style={styles.title}>Lengkapi Data NIK & KTP</Text>}
          <Text style={styles.body}>{variant === 'apply' ? 'Silakan lengkapi NIK dan unggah KTP apabila sudah tersedia' : identityNotice}</Text>
        </View>
      </View>
      {profile && (
        <Pressable accessibilityRole="button" accessibilityLabel="Lengkapi NIK / KTP" onPress={onEdit}
          style={({pressed}) => [styles.button, pressed && styles.pressed]}>
          <Ionicons name="card-outline" size={16} color="#FFFFFF" />
          <Text style={styles.buttonText}>Lengkapi NIK / KTP</Text>
        </Pressable>
      )}
    </View>
  );
}

export function NikWarning() {
  return (
    <View style={[styles.box, styles.row, styles.warning]}>
      <Ionicons name="warning-outline" size={16} color="#D97706" style={styles.icon} />
      <View style={styles.copy}>
        <Text style={styles.warningTitle}>Perhatian</Text>
        <Text style={[styles.body, styles.warningText]}>NIK hanya dapat diisi satu kali dan <Text style={styles.bold}>tidak dapat diubah kembali</Text> setelah disimpan. Pastikan 16 digit NIK sesuai dengan KTP atau Kartu Keluarga (KK).</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 12, backgroundColor: '#EFF6FFCC', padding: 12},
  onboarding: {paddingHorizontal: 16, marginBottom: 8, backgroundColor: '#EFF6FF'},
  personal: {paddingHorizontal: 14, paddingVertical: 10},
  edit: {marginBottom: 8},
  apply: {padding: 12},
  profile: {borderRadius: 16, padding: 16, gap: 12},
  row: {flexDirection: 'row', alignItems: 'flex-start', gap: 10},
  wide: {gap: 12},
  icon: {marginTop: 2},
  copy: {flex: 1, gap: 2},
  title: {color: '#172554', fontSize: 14, lineHeight: 20, fontWeight: '700'},
  body: {fontFamily: 'PlusJakartaSans_400Regular', fontSize: 12, lineHeight: 20, color: '#1E3A8A'},
  button: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 16, minHeight: 44, borderRadius: 12, backgroundColor: '#2563EB'},
  pressed: {backgroundColor: '#1D4ED8'},
  buttonText: {fontSize: 12, fontWeight: '700', color: '#FFFFFF'},
  warning: {borderColor: '#FDE68A', backgroundColor: '#FFFBEB'},
  warningTitle: {fontSize: 12, color: '#78350F', fontWeight: '600'},
  warningText: {color: '#92400E'},
  bold: {fontFamily: 'PlusJakartaSans_700Bold'},
});
