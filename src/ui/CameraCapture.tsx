import React, { useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '../i18n';
import { AppModal, Button, Icon, Row, Toast, Txt } from './components';
import { colors, space } from './theme';

/** Full-screen live camera. No gallery: photos must be taken now. */
export function CameraCapture({
  visible,
  onClose,
  onCapture,
  initialFacing = 'back',
  privacyNotice,
}: {
  visible: boolean;
  onClose: () => void;
  onCapture: (uri: string) => void;
  initialFacing?: CameraType;
  /** Remind that nobody may be in the picture, before the camera starts. */
  privacyNotice?: boolean;
}) {
  const { t } = useI18n();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>(initialFacing);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const cam = useRef<CameraView>(null);

  const shoot = async () => {
    if (!cam.current || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.5 });
      if (!pic?.uri) throw new Error('no_photo');
      setReady(false); // the camera restarts if they retake
      setPreview(pic.uri);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const clean = () => {
    setPreview(null);
    setReady(false);
    setFailed(false);
    setAgreed(false);
  };
  const close = () => {
    clean();
    onClose();
  };

  return (
    <AppModal visible={visible} animationType="slide" onRequestClose={close} presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }} testID="camera-screen">
        {privacyNotice && !agreed ? (
          <View style={{ flex: 1, justifyContent: 'flex-end', padding: space.lg, gap: space.lg, backgroundColor: colors.accent }} testID="privacy-notice">
            <View style={{ flex: 1, justifyContent: 'center', gap: space.md }}>
              <Icon name="account-off-outline" size={72} color={colors.onAccent} style={{ alignSelf: 'center' }} />
              <Txt size="xl" weight="display" align="center">
                {t('privacyTitle')}
              </Txt>
              <Txt size="lg" weight="semibold" align="center">
                {t('privacyBody')}
              </Txt>
            </View>
            <Button testID="privacy-ok" variant="dark" icon="camera" label={t('privacyOk')} onPress={() => setAgreed(true)} />
            <Button variant="ghost" label={t('cancel')} onPress={close} />
          </View>
        ) : !permission ? (
          <View style={{ flex: 1 }} />
        ) : !permission.granted ? (
          <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg, backgroundColor: colors.bg }}>
            <Icon name="camera" size={48} color={colors.primary} style={{ alignSelf: 'center' }} />
            <Txt size="lg" weight="semibold" align="center">
              {t(permission.canAskAgain ? 'cameraPermission' : 'cameraBlocked')}
            </Txt>
            <AskCamera canAsk={permission.canAskAgain} ask={requestPermission} />
            <Button variant="ghost" label={t('cancel')} onPress={close} />
          </View>
        ) : preview ? (
          <View style={{ flex: 1 }}>
            <Image source={{ uri: preview }} style={{ flex: 1 }} resizeMode="contain" testID="camera-preview" />
            <Row gap={space.md} style={{ padding: space.lg, backgroundColor: '#000' }}>
              <Button variant="outline" label={t('retake')} icon="camera-retake" onPress={() => setPreview(null)} style={{ flex: 1 }} />
              <Button
                testID="use-photo"
                label={t('usePhoto')}
                icon="check"
                onPress={() => {
                  const uri = preview;
                  clean();
                  onCapture(uri);
                }}
                style={{ flex: 1 }}
              />
            </Row>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <CameraView ref={cam} style={{ flex: 1 }} facing={facing} onCameraReady={() => setReady(true)} onMountError={() => setFailed(true)} />
            <View style={[StyleSheet.absoluteFill, { justifyContent: 'space-between' }]} pointerEvents="box-none">
              <Row justify="space-between" style={{ padding: space.lg }}>
                <Pressable testID="camera-close" onPress={close} style={styles.round} accessibilityLabel={t('close')}>
                  <Icon name="close" color="#fff" size={28} />
                </Pressable>
                <Pressable accessibilityRole="button"
                  onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} style={styles.round} accessibilityLabel={t('flipCamera')}>
                  <Icon name="camera-flip-outline" color="#fff" size={28} />
                </Pressable>
              </Row>
              <View style={{ alignItems: 'center', paddingBottom: space.xl, paddingHorizontal: space.lg, gap: space.sm }}>
                {failed ? <Toast tone="accent" text={t('cameraFailed')} /> : null}
                <Txt size="sm" color="#fff" align="center">
                  {t('liveOnly')}
                </Txt>
                <Pressable
                  testID="shutter"
                  accessibilityLabel={t('takePhoto')}
                  onPress={shoot}
                  disabled={!ready || busy}
                  style={[styles.shutter, { opacity: ready && !busy ? 1 : 0.5 }]}
                >
                  <View style={styles.shutterInner} />
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </SafeAreaView>
    </AppModal>
  );
}

/** Once the phone stops asking, only its settings can turn the camera back on. */
export function AskCamera({ canAsk, ask }: { canAsk: boolean; ask: () => Promise<unknown> }) {
  const { t } = useI18n();
  return canAsk ? (
    <Button testID="allow-camera" label={t('allowCamera')} onPress={() => void ask().catch(() => {})} />
  ) : Platform.OS === 'web' ? null : (
    <Button testID="open-settings" icon="cog-outline" label={t('openSettings')} onPress={() => void Linking.openSettings().catch(() => {})} />
  );
}

const styles = StyleSheet.create({
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 5,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#fff',
  },
});
