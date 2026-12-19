import React, { useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '../i18n';
import { Button, Icon, Row, Toast, Txt } from './components';
import { colors, space } from './theme';

/**
 * Scans the QR code fixed at a place (bathroom door, fridge) to prove the
 * employee was there. The demo also has a "simulate" button because the
 * printed codes do not exist yet.
 */
export function QrScanner({
  visible,
  expected,
  onClose,
  onScanned,
}: {
  visible: boolean;
  expected: string;
  onClose: () => void;
  onScanned: () => void;
}) {
  const { t } = useI18n();
  const [permission, requestPermission] = useCameraPermissions();
  const [wrong, setWrong] = useState(false);
  const handled = useRef(false);

  const accept = () => {
    if (handled.current) return;
    handled.current = true;
    onScanned();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onShow={() => {
        handled.current = false;
        setWrong(false);
      }}
      onRequestClose={onClose}
      presentationStyle="fullScreen"
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }} testID="qr-screen">
        <View style={{ flex: 1 }}>
          {permission?.granted ? (
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              // On phones the scanner is native. The web build only offers the simulate button.
              {...(Platform.OS === 'web'
                ? {}
                : {
                    barcodeScannerSettings: { barcodeTypes: ['qr' as const] },
                    onBarcodeScanned: (r: { data: string }) => {
                      if (handled.current) return;
                      if (r.data === expected) accept();
                      else setWrong(true);
                    },
                  })}
            />
          ) : (
            <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.md, backgroundColor: colors.bg }}>
              <Icon name="qrcode-scan" size={48} color={colors.primary} style={{ alignSelf: 'center' }} />
              <Txt size="lg" weight="semibold" align="center">
                {t('cameraPermission')}
              </Txt>
              {permission ? <Button label={t('allowCamera')} onPress={requestPermission} /> : null}
            </View>
          )}
          {permission?.granted ? (
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
              <View style={styles.frame} />
              <Txt color="#fff" weight="semibold" align="center" style={{ marginTop: space.lg }}>
                {t('pointQr')}
              </Txt>
            </View>
          ) : null}
        </View>
        <View style={{ padding: space.lg, gap: space.md, backgroundColor: '#000' }}>
          {wrong ? <Toast tone="accent" text={t('wrongQr')} /> : null}
          <Button testID="simulate-scan" icon="qrcode" variant="accent" label={t('simulateScan')} onPress={accept} />
          <Row>
            <Pressable onPress={onClose} style={{ flex: 1, padding: space.sm }} testID="qr-close">
              <Txt color="#fff" align="center">
                {t('cancel')}
              </Txt>
            </Pressable>
          </Row>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: 230,
    height: 230,
    borderWidth: 4,
    borderColor: '#fff',
    borderRadius: 12,
  },
});
