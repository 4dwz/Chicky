import React, { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useRepo } from '../../data/RepoProvider';
import { useI18n } from '../../i18n';
import { CompleteResult } from '../../data/repository';
import { TaskView } from '../../data/types';
import {
  Button,
  Card,
  Header,
  Icon,
  IconName,
  Pill,
  PhotoView,
  Row,
  Screen,
  SkeletonList,
  StatusPill,
  Toast,
  Txt,
} from '../../ui/components';
import { colors, radius, space } from '../../ui/theme';
import { useCatalog, useLabels } from '../../ui/labels';
import { CameraCapture } from '../../ui/CameraCapture';
import { QrScanner } from '../../ui/QrScanner';
import { NumberPad } from '../../ui/NumberPad';

export default function TaskScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { user } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const task = useQuery((r) => (user && key ? r.getTask(user.id, key) : Promise.resolve(null)), [user?.id, key], { live: true });
  const [result, setResult] = useState<CompleteResult | null>(null);

  const title = task.data ? L.taskName(task.data.template) : ' ';
  return (
    <Screen testID="task-screen" header={<Header back title={title} subtitle={task.data ? L.sectionName(task.data.sectionId) : undefined} />}>
      {task.error ? (
        <Toast tone="accent" text={t('notAllowed')} />
      ) : task.loading || !catalog.data ? (
        <SkeletonList rows={3} />
      ) : !task.data ? (
        <Txt>{t('none')}</Txt>
      ) : result ? (
        <ResultView view={task.data} result={result} />
      ) : (
        <TaskBody view={task.data} onDone={setResult} />
      )}
    </Screen>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <Card style={{ gap: space.md, borderColor: done ? colors.primary : colors.border, borderWidth: done ? 1.5 : 1 }}>
      <Row gap={space.sm}>
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: done ? colors.primary : colors.neutralSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {done ? <Icon name="check" size={18} color="#fff" /> : <Txt weight="bold">{n}</Txt>}
        </View>
        <Txt weight="bold" style={{ flex: 1 }}>
          {title}
        </Txt>
      </Row>
      {children}
    </Card>
  );
}

function TaskBody({ view, onDone }: { view: TaskView; onDone: (r: CompleteResult) => void }) {
  const { repo, user } = useRepo();
  const { t, tl } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const tpl = view.template;
  const device = L.device(tpl.deviceId);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [qrDone, setQrDone] = useState(false);
  const [temp, setTemp] = useState('');
  const [camera, setCamera] = useState(false);
  const [qr, setQr] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEmployee = user?.role === 'employee';
  const actionable = isEmployee && !view.completion && (view.status === 'open' || view.status === 'due' || view.status === 'overdue');
  const tempNum = temp === '' || temp === '-' ? undefined : Number(temp);
  const outOfRange = device && tempNum !== undefined && (tempNum < device.min || tempNum > device.max);
  const ready = (!tpl.requirePhoto || !!photoUri) && (!tpl.qrCode || qrDone) && (!device || tempNum !== undefined);

  const openCamera = () => (tpl.privacyNotice ? setPrivacy(true) : setCamera(true));
  const finish = async () => {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      const res = await repo.completeTask(user.id, { instanceKey: view.key, photoUri: photoUri ?? undefined, temperature: tempNum, qrScanned: qrDone });
      onDone(res);
    } catch (e) {
      setError(t('saveFailed') + ` (${(e as Error).message})`);
    } finally {
      setSaving(false);
    }
  };

  let n = 0;
  return (
    <View style={{ gap: space.md }}>
      <Card style={{ gap: space.sm }}>
        <Row gap={space.sm} wrap>
          <StatusPill status={view.status} />
          {view.isRecheck ? <Pill tone="danger" label={t('recheck')} icon="refresh" /> : null}
          <Txt color={colors.muted}>{t('dueAt', { time: L.clock(view.dueAt) })}</Txt>
        </Row>
        {tpl.instruction ? (
          <Txt size="sm" color={colors.muted}>
            {tl(tpl.instruction)}
          </Txt>
        ) : null}
        {tpl.exampleImage ? (
          <Row gap={space.sm}>
            <PhotoView photo={{ kind: 'sample', key: tpl.exampleImage }} style={{ width: 120, height: 90 }} />
            <Txt size="sm" color={colors.muted}>
              {t('example')}
            </Txt>
          </Row>
        ) : null}
        {tpl.restrictedPhoto ? (
          <Row gap={6}>
            <Icon name="lock-outline" size={18} color={colors.muted} />
            <Txt size="sm" color={colors.muted}>
              {t('restrictedNote')}
            </Txt>
          </Row>
        ) : null}
      </Card>

      {view.completion ? (
        <DoneDetails view={view} />
      ) : view.status === 'missed' ? (
        <Toast tone="danger" text={t('taskMissed')} />
      ) : view.status === 'upcoming' ? (
        <Toast tone="accent" text={t('opensAt', { time: L.clock(view.availableAt) })} />
      ) : !actionable ? null : (
        <>
          {tpl.qrCode ? (
            <Step n={++n} title={t('scanQr')} done={qrDone}>
              {qrDone ? (
                <Pill tone="primary" icon="check-circle" label={t('scanned')} />
              ) : (
                <Button testID="scan-qr" icon="qrcode-scan" label={t('scanBtn')} onPress={() => setQr(true)} />
              )}
            </Step>
          ) : null}
          {tpl.requirePhoto ? (
            <Step n={++n} title={t('takePhoto')} done={!!photoUri}>
              {photoUri ? (
                <Row gap={space.md}>
                  <PhotoView testID="taken-photo" photo={{ kind: 'uri', uri: photoUri }} style={{ width: 120, height: 120 }} />
                  <Button size="md" variant="outline" icon="camera-retake" label={t('retake')} onPress={openCamera} style={{ flex: 1 }} />
                </Row>
              ) : (
                <Button testID="open-camera" icon="camera" label={t('openCamera')} onPress={openCamera} />
              )}
            </Step>
          ) : null}
          {device ? (
            <Step n={++n} title={`${t('enterTemp')} · ${tl(device.name)}`} done={tempNum !== undefined && !outOfRange}>
              <Txt size="sm" color={outOfRange ? colors.danger : colors.muted} weight={outOfRange ? 'semibold' : 'regular'}>
                {t('allowed', { min: device.min, max: device.max })}
              </Txt>
              <NumberPad value={temp} onChange={setTemp} outOfRange={!!outOfRange} />
            </Step>
          ) : null}
          {error ? <Toast tone="accent" text={error} /> : null}
          <Button testID="finish-task" icon="check-bold" label={t('finish')} disabled={!ready} loading={saving} onPress={finish} />
        </>
      )}

      <PrivacyNotice
        visible={privacy}
        onOk={() => {
          setPrivacy(false);
          setCamera(true);
        }}
        onCancel={() => setPrivacy(false)}
      />
      <CameraCapture
        visible={camera}
        initialFacing={tpl.restrictedPhoto ? 'front' : 'back'}
        onClose={() => setCamera(false)}
        onCapture={(uri) => {
          setPhotoUri(uri);
          setCamera(false);
        }}
      />
      {tpl.qrCode ? (
        <QrScanner
          visible={qr}
          expected={tpl.qrCode}
          onClose={() => setQr(false)}
          onScanned={() => {
            setQrDone(true);
            setQr(false);
          }}
        />
      ) : null}
    </View>
  );
}

function PrivacyNotice({ visible, onOk, onCancel }: { visible: boolean; onOk: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: space.lg }}>
        <Card style={{ gap: space.md, borderColor: colors.accent, borderWidth: 2, backgroundColor: colors.accentSoft }} testID="privacy-notice">
          <Row gap={space.sm}>
            <Icon name="account-off-outline" size={30} color={colors.text} />
            <Txt size="lg" weight="bold" style={{ flex: 1 }}>
              {t('privacyTitle')}
            </Txt>
          </Row>
          <Txt size="lg">{t('privacyBody')}</Txt>
          <Button testID="privacy-ok" icon="camera" label={t('privacyOk')} onPress={onOk} />
          <Pressable onPress={onCancel} style={{ paddingVertical: space.sm }}>
            <Txt align="center" color={colors.muted}>
              {t('cancel')}
            </Txt>
          </Pressable>
        </Card>
      </View>
    </Modal>
  );
}

function DoneDetails({ view }: { view: TaskView }) {
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const c = view.completion!;
  const device = L.device(view.template.deviceId);
  return (
    <Card style={{ gap: space.sm }}>
      <Txt weight="semibold">{t('completedBy', { name: L.userName(c.userId), time: L.clock(c.doneAt) })}</Txt>
      {c.temperature !== undefined ? (
        <Row gap={space.sm}>
          <Icon name="thermometer" color={c.outOfRange ? colors.danger : colors.muted} />
          <Txt weight="bold" color={c.outOfRange ? colors.danger : colors.text}>
            {c.temperature} °C
          </Txt>
          {device ? (
            <Txt size="sm" color={colors.muted}>
              ({t('allowed', { min: device.min, max: device.max })})
            </Txt>
          ) : null}
        </Row>
      ) : null}
      {c.uploadedLate ? <Pill tone="accent" label={t('uploadedLate')} /> : null}
      {c.photo ? <PhotoView photo={c.photo} style={{ width: '100%', aspectRatio: 4 / 3 }} /> : null}
    </Card>
  );
}

function ResultView({ view, result }: { view: TaskView; result: CompleteResult }) {
  const { t, tl } = useI18n();
  const catalog = useCatalog();
  const grace = (catalog.data?.settings.onTimeGraceMin ?? 5) * 60_000;
  const onTime = result.completion.doneAt <= view.dueAt + grace;
  if (result.outOfRange && result.device) {
    return (
      <View style={{ gap: space.md }} testID="result-out-of-range">
        <View style={{ backgroundColor: colors.danger, borderRadius: radius, padding: space.lg, gap: space.sm }}>
          <Row gap={space.sm}>
            <Icon name="thermometer-alert" size={32} color="#fff" />
            <Txt size="xl" weight="bold" color="#fff" style={{ flex: 1 }}>
              {t('outOfRangeTitle')}
            </Txt>
          </Row>
          <Txt size="lg" color="#fff">
            {result.completion.temperature} °C · {t('allowed', { min: result.device.min, max: result.device.max })}
          </Txt>
        </View>
        <Card style={{ gap: space.sm }}>
          <Txt weight="bold">{t('fixSteps')}</Txt>
          <Txt>{tl(result.device.fixSteps)}</Txt>
        </Card>
        <InfoLine icon="account-alert" text={t('managerAlerted')} />
        <InfoLine icon="refresh" text={t('recheckNeeded')} />
        {result.recheckKey ? (
          <Button testID="do-recheck" icon="refresh" label={t('doRecheck')} onPress={() => router.replace({ pathname: '/task/[key]', params: { key: result.recheckKey! } })} />
        ) : null}
        <Button variant="outline" label={t('backToTasks')} onPress={() => router.back()} />
      </View>
    );
  }
  return (
    <View style={{ gap: space.lg, alignItems: 'stretch' }} testID="result-done">
      <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xl }}>
        <Icon name={onTime ? 'check-circle' : 'clock-alert-outline'} size={80} color={onTime ? colors.primary : colors.danger} />
        <Txt size="xl" weight="bold" align="center" color={onTime ? colors.primary : colors.danger}>
          {onTime ? t('doneOnTime') : t('doneLate')}
        </Txt>
      </View>
      {result.completion.photo ? <PhotoView photo={result.completion.photo} style={{ width: '100%', aspectRatio: 4 / 3 }} /> : null}
      <Button testID="back-to-tasks" label={t('backToTasks')} onPress={() => router.back()} />
    </View>
  );
}

function InfoLine({ icon, text }: { icon: IconName; text: string }) {
  return (
    <Row gap={space.sm} style={{ backgroundColor: colors.dangerSoft, padding: space.md, borderRadius: radius }}>
      <Icon name={icon} color={colors.danger} />
      <Txt weight="semibold" color={colors.danger} style={{ flex: 1 }}>
        {text}
      </Txt>
    </Row>
  );
}
