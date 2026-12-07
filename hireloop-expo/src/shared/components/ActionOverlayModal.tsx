import Ionicons from '@expo/vector-icons/Ionicons';
import {LinearGradient} from 'expo-linear-gradient';
import React, {createContext, useContext} from 'react';
import {ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';

const EMPTY_SAFE_AREA_INSETS = {bottom: 0, left: 0, right: 0, top: 0};
const FallbackSafeAreaInsetsContext = createContext(EMPTY_SAFE_AREA_INSETS);

export type ActionOverlay =
  | {kind: 'loading'; message: string}
  | {kind: 'success'; title: string; message: string}
  | {kind: 'error'; title: string; message: string};

export function ActionOverlayModal({overlay, onClose}: {
  overlay: ActionOverlay;
  onClose: () => void;
}) {
  const {height, width} = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext ?? FallbackSafeAreaInsetsContext) ?? EMPTY_SAFE_AREA_INSETS;
  const loading = overlay.kind === 'loading';
  const success = overlay.kind === 'success';
  const color = success ? '#087BFF' : '#D91E2B';

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={loading ? undefined : onClose}
      statusBarTranslucent
    >
      <ScrollView
        bounces={false}
        contentContainerStyle={[
          styles.overlay,
          {
            minHeight: height,
            paddingBottom: Math.max(20, insets.bottom + 16),
            paddingHorizontal: width < 360 ? 16 : 28,
            paddingTop: Math.max(20, insets.top + 16),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          accessibilityState={{busy: loading}}
          style={[styles.card, {maxWidth: Math.min(320, Math.max(248, width - 32))}]}
        >
          {loading ? (
            <>
              <View style={[styles.icon, styles.loadingIcon]}>
                <ActivityIndicator size="small" color="#087BFF" />
              </View>
              <Text style={[styles.title, styles.loadingTitle]}>Mohon tunggu</Text>
              <Text style={styles.message}>{overlay.message}</Text>
            </>
          ) : (
            <>
              <View style={[styles.icon, {backgroundColor: success ? '#35C763' : '#EF3340'}]}>
                <Ionicons name={success ? 'checkmark' : 'close'} size={34} color="white" />
              </View>
              <Text style={[styles.title, {color}]}>{overlay.title}</Text>
              <Text style={styles.message}>{overlay.message}</Text>
              <Pressable accessibilityRole="button" onPress={onClose} style={styles.button}>
                <LinearGradient colors={success ? ['#0051FD', '#00DAFD'] : ['#E5313D', '#B31222']} end={{x: 1, y: 0}} start={{x: 0, y: 0}} style={styles.buttonGradient}>
                  <Text style={styles.buttonText}>OK</Text>
                </LinearGradient>
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {flexGrow: 1, backgroundColor: 'rgba(1,5,20,0.78)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28},
  card: {width: '100%', maxWidth: 320, backgroundColor: 'white', borderRadius: 18, paddingHorizontal: 20, paddingVertical: 22, alignItems: 'center'},
  icon: {width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center'},
  loadingIcon: {backgroundColor: '#EEF5FF'},
  title: {fontFamily: 'PlusJakartaSans_700Bold', fontSize: 20, lineHeight: 27, marginTop: 14, textAlign: 'center'},
  loadingTitle: {color: '#087BFF'},
  message: {fontFamily: 'PlusJakartaSans_400Regular', color: '#475467', fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7},
  button: {height: 42, minWidth: 140, borderRadius: 10, overflow: 'hidden', marginTop: 18},
  buttonGradient: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  buttonText: {fontFamily: 'PlusJakartaSans_600SemiBold', color: 'white', fontSize: 14},
});
