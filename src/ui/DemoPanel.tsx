import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { formatClock, MIN } from '../lib/time';
import { AppModal, Button, Icon, IconName, Row, styles, Toast, Txt } from './components';
import { colors, radius, space, TAP } from './theme';
import { useAction } from './useAction';
import { DEMO_ROLES, DemoPanelContext } from './demoContext';
import { StringKey } from '../i18n/strings';

/** Hidden demo controls: skip time, jump to the next alarm, switch user, reset. */
export function DemoPanelProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const value = useMemo(() => ({ open: () => setVisible(true) }), []);
  return (
    <DemoPanelContext.Provider value={value}>
      {children}
      {visible ? <DemoPanel onClose={() => setVisible(false)} /> : null}
    </DemoPanelContext.Provider>
  );
}

function DemoPanel({ onClose }: { onClose: () => void }) {
  const { repo, user, now } = useRepo();
  const { t, lang, dir, count } = useI18n();
  const [confirmReset, setConfirmReset] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const action = useAction();

  const skip = async (ms: number) => {
    await repo.demoSkip(ms);
    await repo.checkAlarms();
    onClose();
  };
  const next = async () => {
    if (!user) return;
    const ok = await repo.demoSkipToNextAlarm(user.id);
    if (!ok) {
      setNote(t('noNextAlarm'));
      return;
    }
    await repo.checkAlarms();
    onClose();
  };
  const signIn = async (username: string) => {
    await repo.login(username, '1234');
    onClose();
    router.replace('/');
  };
  const reset = async () => {
    if (!(await action.run(() => repo.demoReset()))) return;
    onClose();
    router.replace('/');
  };

  return (
    <AppModal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable onPress={() => {}} style={styles.sheet}>
          <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }} testID="demo-panel">
            <Row justify="space-between">
              <Txt size="xl" weight="display">
                {t('demoTools')}
              </Txt>
              <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t('close')} testID="demo-close">
                <Icon name="close" size={26} />
              </Pressable>
            </Row>
            <Txt size="sm" color={colors.muted}>
              {t('hiddenNote')}
            </Txt>
            <View style={{ backgroundColor: colors.surface, borderRadius: radius, borderWidth: 1, borderColor: colors.border, padding: space.md }}>
              <Txt size="sm" color={colors.muted}>
                {t('demoClock')}
              </Txt>
              <Txt size="xxl" weight="display" testID="demo-clock">
                {formatClock(now, lang)}
              </Txt>
            </View>
            <Row gap={space.sm} wrap>
              {[1, 5, 15].map((n) => (
                <Button key={n} testID={`skip-${n}`} size="md" variant="outline" label={`+ ${count(n, 'min')}`} onPress={() => skip(n * MIN)} style={{ flexGrow: 1 }} />
              ))}
              <Button testID="skip-60" size="md" variant="outline" label={t('skipHour')} onPress={() => skip(60 * MIN)} style={{ flexGrow: 1 }} />
            </Row>
            {user ? <Button testID="skip-next-alarm" icon="alarm" variant="accent" label={t('nextAlarm')} onPress={next} /> : null}
            {note ? <Toast tone="accent" text={note} /> : null}
            {action.error ? <Toast tone="accent" text={action.error} /> : null}

            <Txt weight="semibold" style={{ marginTop: space.sm }}>
              {t('signInAs')}
            </Txt>
            <View style={{ gap: space.sm }}>
              {DEMO_ROLES.map((r) => (
                <Pressable
                  key={r.key}
                  testID={`demo-signin-${r.key}`}
                  onPress={() => signIn(r.username)}
                  style={[dir.row, { alignItems: 'center', gap: space.md, padding: space.md, minHeight: TAP, backgroundColor: colors.surface, borderRadius: radius, borderWidth: 1, borderColor: user?.username === r.username ? colors.primary : colors.border }]}
                >
                  <Icon name={r.icon as IconName} color={colors.primary} />
                  <Txt weight="medium" style={{ flex: 1 }}>
                    {t(r.label as StringKey)}
                  </Txt>
                </Pressable>
              ))}
            </View>

            {!confirmReset ? (
              <Button testID="reset-demo" icon="restore" variant="outline" label={t('resetDemo')} onPress={() => setConfirmReset(true)} style={{ marginTop: space.md }} />
            ) : (
              <View style={{ gap: space.sm, marginTop: space.md }}>
                <Txt weight="semibold">{t('resetConfirm')}</Txt>
                <Row gap={space.sm}>
                  <Button size="md" variant="outline" label={t('cancel')} onPress={() => setConfirmReset(false)} style={{ flex: 1 }} />
                  <Button testID="reset-confirm" size="md" label={t('resetYes')} loading={action.busy} onPress={reset} style={{ flex: 1 }} />
                </Row>
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </AppModal>
  );
}
