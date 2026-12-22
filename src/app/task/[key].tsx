import React, { useState } from 'react';
import { View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useRepo } from '../../data/RepoProvider';
import { temp, useI18n } from '../../i18n';
import { CompleteResult } from '../../data/repository';
import { TaskView } from '../../data/types';
import { Button, Card, ConfirmSheet, EmptyState, ErrorState, Header, Icon, IconName, PhotoView, Pill, Row, Screen, SkeletonList, StatusPill, Toast, Txt } from '../../ui/components';
import { colors, radius, space } from '../../ui/theme';
import { useCatalog, useLabels } from '../../ui/labels';
import { CameraCapture } from '../../ui/CameraCapture';
import { QrScanner } from '../../ui/QrScanner';
import { NumberPad, parseTemp } from '../../ui/NumberPad';
import { Guard, useLeaveGuard } from '../../ui/Guard';
import { buzz, goBack, useAction } from '../../ui/useAction';
import { MIN } from '../../lib/time';

export default function TaskScreen() {
  const { t } = useI18n();
  // Opening another task starts clean: nothing typed for one task may end up in the next.
  const { key } = useLocalSearchParams<{ key: string }>();
  return (
    <Guard roles={['employee', 'manager', 'owner']} title={t('taskLabel')}>
      <TaskLoader key={key} taskKey={key} />
    </Guard>
  );
}

function TaskLoader({ taskKey }: { taskKey: string }) {
  const { user } = useRepo();
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const task = useQuery((r) => r.getTask(user!.id, taskKey), [user?.id, taskKey], { live: true });
  const [result, setResult] = useState<CompleteResult | null>(null);

  const title = task.data ? L.taskName(task.data.template) : t('taskLabel');
  if (task.error || task.loading || !catalog.data || !task.data) {
    return (
      <Screen testID="task-screen" header={<Header back title={title} />}>
        {task.error ? (
          <ErrorState error={task.error} onRetry={task.reload} />
        ) : task.loading || !catalog.data ? (
          <SkeletonList rows={3} />
        ) : (
          <>
            <EmptyState icon="clipboard-remove-outline" text={t('errTaskGone')} />
            <Button label={t('back')} onPress={goBack} />
          </>
        )}
      </Screen>
    );
  }
  if (result) return <ResultView view={task.data} result={result} title={title} />;
  const canDo = user?.role === 'employee' && !task.data.completion && ['open', 'due', 'overdue'].includes(task.data.status);
  return canDo ? <DoTask view={task.data} title={title} onDone={setResult} /> : <ReadTask view={task.data} title={title} />;
}

function Facts({ view }: { view: TaskView }) {
  const { now } = useRepo();
  const { t, tl, duration } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const tpl = view.template;
  return (
    <View style={{ gap: space.sm }}>
      <Row gap={space.sm} wrap>
        <StatusPill status={view.status} />
        {view.isRecheck ? <Pill tone="danger" label={t('recheck')} icon="refresh" /> : null}
        <Txt weight="medium">{t('dueAt', { time: L.clock(view.dueAt) })}</Txt>
        {view.status === 'overdue' ? (
          <Txt weight="semibold" color={colors.danger}>
            {t('minutesLate', { n: duration(Math.floor((now - view.dueAt) / MIN)) })}
          </Txt>
        ) : null}
      </Row>
      {tpl.instruction || tpl.exampleImage ? (
        <Row gap={space.md} align="flex-start">
          {tpl.exampleImage ? <PhotoView photo={{ kind: 'sample', key: tpl.exampleImage }} style={{ width: 88, height: 66 }} /> : null}
          <View style={{ flex: 1 }}>
            <Txt size="xs" weight="semibold" color={colors.muted}>
              {t(tl(tpl.instruction) ? 'instruction' : 'example')}
            </Txt>
            {tpl.instruction ? <Txt size="sm">{tl(tpl.instruction)}</Txt> : null}
          </View>
        </Row>
      ) : null}
      {tpl.restrictedPhoto ? (
        <Row gap={6}>
          <Icon name="lock-outline" size={20} color={colors.muted} />
          <Txt size="sm" color={colors.muted} style={{ flex: 1 }}>
            {t('restrictedNote')}
          </Txt>
        </Row>
      ) : null}
    </View>
  );
}

function StepLine({ n, title, done, right }: { n: number; title: string; done: boolean; right?: React.ReactNode }) {
  return (
    <Row gap={space.md} style={{ minHeight: 48 }}>
      <View style={{ width: 32, height: 32, borderRadius: radius, backgroundColor: done ? colors.primary : colors.neutralSoft, alignItems: 'center', justifyContent: 'center' }}>
        {done ? <Icon name="check-bold" size={20} color="#fff" /> : <Txt weight="bold">{n}</Txt>}
      </View>
      <Txt weight="bold" style={{ flex: 1 }}>
        {title}
      </Txt>
      {right}
    </Row>
  );
}

/** Steps on top, one big button at the bottom that is always the next thing to do. */
function DoTask({ view, title, onDone }: { view: TaskView; title: string; onDone: (r: CompleteResult) => void }) {
  const { repo, user } = useRepo();
  const { t, tl } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const tpl = view.template;
  const device = L.device(tpl.deviceId);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [qrDone, setQrDone] = useState(false);
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState<'camera' | 'qr' | 'check' | null>(null);
  const action = useAction();
  const guard = useLeaveGuard(!!photoUri);

  const reading = parseTemp(typed);
  const outOfRange = !!device && reading !== undefined && (reading < device.min || reading > device.max);
  const range = device ? { min: temp(device.min), max: temp(device.max) } : { min: '', max: '' };
  const needsQr = !!tpl.qrCode && !qrDone;
  const needsPhoto = tpl.requirePhoto && !photoUri;

  const save = async () => {
    setOpen(null);
    let res: CompleteResult | undefined;
    const ok = await action.run(async () => {
      res = await repo.completeTask(user!.id, { instanceKey: view.key, photoUri: photoUri ?? undefined, temperature: reading, qrScanned: qrDone });
    });
    if (!ok || !res) return;
    buzz(res.outOfRange ? 'warning' : 'success');
    onDone(res);
  };

  let n = 0;
  return (
    <Screen
      testID="task-screen"
      header={<Header back onBack={guard.back} title={title} />}
      footer={
        <View style={{ gap: space.sm }}>
          {action.error ? <Toast tone="accent" text={action.error} /> : null}
          {needsQr ? (
            <Button testID="scan-qr" icon="qrcode-scan" label={t('scanBtn')} onPress={() => setOpen('qr')} />
          ) : needsPhoto ? (
            <Button testID="open-camera" icon="camera" label={t('openCamera')} onPress={() => setOpen('camera')} />
          ) : (
            <Button
              testID="finish-task"
              icon="check-bold"
              label={t('finish')}
              disabled={!!device && reading === undefined}
              loading={action.busy}
              onPress={() => (outOfRange ? setOpen('check') : void save())}
            />
          )}
        </View>
      }
    >
      <Stack.Screen options={{ gestureEnabled: !photoUri }} />
      <View style={{ gap: space.md }}>
        <Facts view={view} />
        <Card style={{ paddingVertical: space.sm }}>
          {tpl.qrCode ? <StepLine n={++n} title={qrDone ? t('scanned') : t('scanQr')} done={qrDone} /> : null}
          {tpl.requirePhoto ? (
            <StepLine
              n={++n}
              title={photoUri ? t('photoTaken') : t('takePhoto')}
              done={!!photoUri}
              right={
                photoUri ? (
                  <Row gap={space.sm}>
                    <PhotoView testID="taken-photo" photo={{ kind: 'uri', uri: photoUri }} style={{ width: 64, height: 48 }} />
                    <Button size="sm" variant="light" label={t('retake')} onPress={() => setOpen('camera')} />
                  </Row>
                ) : null
              }
            />
          ) : null}
          {device ? (
            <View style={{ gap: space.sm }}>
              <StepLine n={++n} title={`${t('enterTemp')}: ${tl(device.name)}`} done={reading !== undefined && !outOfRange} />
              <Txt size="sm" color={outOfRange ? colors.danger : colors.muted} weight={outOfRange ? 'bold' : 'medium'}>
                {t('allowed', range)}
              </Txt>
              <NumberPad value={typed} onChange={setTyped} outOfRange={outOfRange} />
            </View>
          ) : null}
        </Card>
      </View>

      {guard.sheet}
      <ConfirmSheet
        visible={open === 'check'}
        title={t('checkTempTitle', { temp: temp(reading ?? 0) })}
        body={t('checkTempBody', range)}
        yes={t('checkTempYes')}
        no={t('checkTempNo')}
        onYes={() => void save()}
        onNo={() => setOpen(null)}
      />
      <CameraCapture
        visible={open === 'camera'}
        privacyNotice={tpl.privacyNotice}
        initialFacing={tpl.restrictedPhoto ? 'front' : 'back'}
        onClose={() => setOpen(null)}
        onCapture={(uri) => {
          setPhotoUri(uri);
          setOpen(null);
        }}
      />
      {tpl.qrCode ? (
        <QrScanner
          visible={open === 'qr'}
          expected={tpl.qrCode}
          onClose={() => setOpen(null)}
          onScanned={() => {
            setQrDone(true);
            setOpen(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

/** Finished, missed or not open yet: nothing to do here, only to read. */
function ReadTask({ view, title }: { view: TaskView; title: string }) {
  const { t } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const c = view.completion;
  const device = L.device(view.template.deviceId);
  return (
    <Screen testID="task-screen" header={<Header back title={title} />}>
      <View style={{ gap: space.md }}>
        {view.status === 'missed' ? <Toast tone="danger" text={t('taskMissed')} /> : null}
        {view.status === 'upcoming' ? <Toast tone="accent" text={t('opensAt', { time: L.clock(view.availableAt) })} /> : null}
        <Facts view={view} />
        {c ? (
          <Card style={{ gap: space.sm }}>
            <Txt weight="semibold">{t('completedBy', { name: L.userName(c.userId), time: L.clock(c.doneAt) })}</Txt>
            {c.temperature !== undefined ? (
              <Row gap={space.sm}>
                <Icon name="thermometer" size={28} color={c.outOfRange ? colors.danger : colors.muted} />
                <Txt size="xl" weight="display" color={c.outOfRange ? colors.danger : colors.text}>
                  {temp(c.temperature)}
                </Txt>
                {device ? (
                  <Txt size="sm" color={colors.muted}>
                    {t('allowed', { min: temp(device.min), max: temp(device.max) })}
                  </Txt>
                ) : null}
              </Row>
            ) : null}
            {c.uploadedLate ? <Pill tone="accent" label={t('uploadedLate')} /> : null}
            {c.photo ? <PhotoView photo={c.photo} style={{ width: '100%', aspectRatio: 4 / 3 }} /> : null}
          </Card>
        ) : null}
        <Button variant="outline" label={t('back')} onPress={goBack} />
      </View>
    </Screen>
  );
}

function ResultView({ view, result, title }: { view: TaskView; result: CompleteResult; title: string }) {
  const { user } = useRepo();
  const { t, tl } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const onTime = result.completion.doneAt <= view.dueAt + (catalog.data?.settings.onTimeGraceMin ?? 5) * MIN;
  // Mid-rush there is often a second task waiting: go straight to it.
  const mine = useQuery((r) => r.getMyTasks(user!.id), [user?.id], { live: true });
  const next = mine.data?.find((v) => v.status === 'due' || v.status === 'overdue');
  const go = (key: string) => router.replace({ pathname: '/task/[key]', params: { key } });
  const backButton = <Button testID="back-to-tasks" variant={next || result.recheckKey ? 'outline' : 'primary'} label={t('backToTasks')} onPress={goBack} />;

  if (result.outOfRange && result.device) {
    return (
      <Screen
        testID="result-out-of-range"
        header={<Header back title={title} />}
        footer={
          <View style={{ gap: space.sm }}>
            {result.recheckKey ? <Button testID="do-recheck" icon="refresh" label={t('doRecheck')} onPress={() => go(result.recheckKey!)} /> : null}
            {backButton}
          </View>
        }
      >
        <View style={{ gap: space.md }}>
          <View style={{ backgroundColor: colors.danger, borderRadius: radius, padding: space.lg, gap: space.xs }}>
            <Txt size="xl" weight="display" color="#fff">
              {t('outOfRangeTitle')}
            </Txt>
            <Txt size="xxl" weight="display" color="#fff" style={{ fontSize: 56, lineHeight: 68 }}>
              {temp(result.completion.temperature ?? 0)}
            </Txt>
            <Txt weight="semibold" color="#fff">
              {t('allowed', { min: temp(result.device.min), max: temp(result.device.max) })}
            </Txt>
          </View>
          <Card style={{ gap: space.xs }}>
            <Txt size="lg" weight="bold">
              {t('fixSteps')}
            </Txt>
            <Txt>{tl(result.device.fixSteps)}</Txt>
          </Card>
          <InfoLine icon="refresh" text={t('recheckNeeded')} />
          <InfoLine icon="account-alert" text={t('managerAlerted')} />
        </View>
      </Screen>
    );
  }
  return (
    <Screen
      testID="result-done"
      header={<Header back title={title} />}
      footer={
        <View style={{ gap: space.sm }}>
          {next ? <Button testID="next-task" variant="accent" label={t('nextTask', { name: L.taskName(next.template) })} onPress={() => go(next.key)} /> : null}
          {backButton}
        </View>
      }
    >
      <View style={{ backgroundColor: onTime ? colors.primary : colors.dangerSoft, borderRadius: radius, alignItems: 'center', gap: space.sm, padding: space.xl }}>
        <Icon name={onTime ? 'check-bold' : 'clock-alert-outline'} size={72} color={onTime ? colors.accent : colors.danger} />
        <Txt size="xl" weight="display" align="center" color={onTime ? '#fff' : colors.danger}>
          {onTime ? t('doneOnTime') : t('doneLate')}
        </Txt>
      </View>
      {result.completion.photo ? <PhotoView photo={result.completion.photo} style={{ width: '100%', aspectRatio: 4 / 3, marginTop: space.md }} /> : null}
    </Screen>
  );
}

function InfoLine({ icon, text }: { icon: IconName; text: string }) {
  return (
    <Row gap={space.sm}>
      <Icon name={icon} size={26} color={colors.danger} />
      <Txt weight="semibold" style={{ flex: 1 }}>
        {text}
      </Txt>
    </Row>
  );
}
