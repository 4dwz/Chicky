import React, { useRef, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '../i18n';
import { Button, Icon, Row, Txt } from './components';
import { colors, space } from './theme';

/** Full-screen live camera. No gallery: photos must be taken now. */
export function CameraCapture({
  visible,
  onClose,
  onCapture,
  initialFacing = 'back',
}: {
  visible: boolean;
  onClose: () => void;
  onCapture: (uri: string) => void;
  initialFacing?: CameraType;
}) {
  const { t } = useI18n();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>(initialFacing);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const cam = useRef<CameraView>(null);

  const shoot = async () => {
    if (!cam.current || busy) return;
    setBusy(true);
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.5 });
      if (pic?.uri) setPreview(pic.uri);
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setPreview(null);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }} testID="camera-screen">
        {!permission ? (
          <View style={{ flex: 1 }} />
        ) : !permission.granted ? (
          <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg, backgroundColor: colors.bg }}>
            <Icon name="camera" size={48} color={colors.primary} style={{ alignSelf: 'center' }} />
            <Txt size="lg" weight="semibold" align="center">
              {t('cameraPermission')}
            </Txt>
            <Button testID="allow-camera" label={t('allowCamera')} onPress={requestPermission} />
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
                  setPreview(null);
                  onCapture(uri);
                }}
                style={{ flex: 1 }}
              />
            </Row>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <CameraView ref={cam} style={{ flex: 1 }} facing={facing} onCameraReady={() => setReady(true)} />
            <View style={[StyleSheet.absoluteFill, { justifyContent: 'space-between' }]} pointerEvents="box-none">
              <Row justify="space-between" style={{ padding: space.lg }}>
                <Pressable testID="camera-close" onPress={close} style={styles.round} accessibilityLabel={t('close')}>
                  <Icon name="close" color="#fff" size={28} />
                </Pressable>
                <Pressable onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))} style={styles.round} accessibilityLabel="flip">
                  <Icon name="camera-flip-outline" color="#fff" size={28} />
                </Pressable>
              </Row>
              <View style={{ alignItems: 'center', paddingBottom: space.xl, gap: space.sm }}>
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
    </Modal>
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
