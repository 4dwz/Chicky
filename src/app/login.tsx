import React, { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Button, Card, Checker, ConfirmSheet, DemoBadge, Field, Icon, IconName, Row, Screen, Toast, Txt } from '../ui/components';
import { useAction } from '../ui/useAction';
import { colors, radius, space, TAP } from '../ui/theme';
import { DEMO_ROLES } from '../ui/demoContext';
import { StringKey } from '../i18n/strings';

const HINTS: Record<string, { name: { ar: string; en: string }; hint?: StringKey }> = {
  owner: { name: { ar: '', en: '' }, hint: 'ownerHint' },
  manager: { name: { ar: 'رامي · خلدا', en: 'Rami · Khalda' } },
  pizza: { name: { ar: 'يوسف · خلدا', en: 'Yousef · Khalda' } },
  dining: { name: { ar: 'عمر · خلدا', en: 'Omar · Khalda' } },
  warehouse: { name: { ar: 'سامر', en: 'Samer' }, hint: 'warehouseHint' },
};

export default function Login() {
  const { repo } = useRepo();
  const { t, lang, toggle, dir } = useI18n();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<'wrong' | 'failed' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const lock = useRef(false);

  const signIn = async (u: string, p: string, key = 'form') => {
    if (lock.current) return;
    lock.current = true;
    setBusy(key);
    setError(null);
    try {
      const user = await repo.login(u.trim(), p);
      if (user) router.replace('/');
      else setError('wrong');
    } catch {
      setError('failed');
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  return (
    <Screen
      testID="login-screen"
      header={
        <View>
          <View style={{ backgroundColor: colors.primary, paddingTop: insets.top + space.sm, paddingHorizontal: space.lg, paddingBottom: space.lg }}>
            <Row justify="space-between">
              <DemoBadge />
              <Pressable testID="lang-toggle" accessibilityRole="button" onPress={toggle} style={{ minHeight: TAP, justifyContent: 'center', paddingHorizontal: space.lg, borderRadius: radius, borderWidth: 1.5, borderColor: '#4F8D84' }}>
                <Txt weight="bold" color={colors.onPrimary}>
                  {lang === 'ar' ? 'English' : 'عربي'}
                </Txt>
              </Pressable>
            </Row>
            <Txt weight="display" color={colors.accent} style={{ fontSize: 60, lineHeight: 80 }}>
              {t('appName')}
            </Txt>
            <Txt color={colors.onPrimary}>{t('tagline')}</Txt>
          </View>
          <Checker />
        </View>
      }
    >
      <StaleNotice />
      <Txt size="xl" weight="display" style={{ marginBottom: space.sm }}>
        {t('quickLogin')}
      </Txt>
      <View style={{ gap: space.sm }}>
        {DEMO_ROLES.map((r) => {
          const h = HINTS[r.key];
          const sub = h.hint ? t(h.hint) : h.name[lang];
          const small = r.key === 'warehouse';
          return (
            <Card key={r.key} testID={`login-${r.key}`} onPress={() => signIn(r.username, '1234', r.key)} style={{ paddingVertical: small ? space.md : space.lg }}>
              <Row gap={space.md}>
                <View style={{ width: 46, height: 46, borderRadius: radius, backgroundColor: small ? colors.neutralSoft : colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={r.icon as IconName} size={26} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt size={small ? 'md' : 'lg'} weight="bold">
                    {t(r.label as StringKey)}
                  </Txt>
                  {sub ? (
                    <Txt size="sm" color={colors.muted}>
                      {sub}
                    </Txt>
                  ) : null}
                </View>
                {busy === r.key ? <Txt color={colors.muted}>…</Txt> : <Icon name={dir.forwardIcon} size={26} color={colors.muted} />}
              </Row>
            </Card>
          );
        })}
      </View>

      <Txt weight="semibold" color={colors.muted} style={{ marginTop: space.xl, marginBottom: space.sm }}>
        {t('orUsername')}
      </Txt>
      <View style={{ gap: space.sm }}>
        <Field testID="username" label={t('username')} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        <Field testID="password" label={t('password')} value={password} onChangeText={setPassword} secureTextEntry onSubmitEditing={() => signIn(username, password)} />
        {error ? <Toast tone="accent" text={t(error === 'wrong' ? 'wrongLogin' : 'errLoad')} /> : null}
        <Button testID="sign-in" label={t('signIn')} disabled={!username.trim() || !password} loading={busy === 'form'} onPress={() => signIn(username, password)} />
        <Txt size="sm" color={colors.muted} align="center">
          {t('demoPasswordHint')}
        </Txt>
      </View>
    </Screen>
  );
}

/** Demo data from an earlier day looks broken (everything missed). Offer a fresh start, never do it alone. */
function StaleNotice() {
  const { repo, ready } = useRepo();
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const action = useAction();
  if (!ready || !repo.demoInfo().stale) return null;
  return (
    <Card testID="stale-demo" style={{ gap: space.sm, marginBottom: space.lg, backgroundColor: colors.accentSoft }}>
      <Txt weight="bold">{t('staleTitle')}</Txt>
      <Txt size="sm">{t('staleBody')}</Txt>
      {action.error ? <Toast tone="accent" text={action.error} /> : null}
      <Button testID="stale-reset" size="md" variant="outline" label={t('resetDemo')} onPress={() => setAsking(true)} />
      <ConfirmSheet
        visible={asking}
        title={t('resetDemo')}
        body={t('resetConfirm')}
        yes={t('resetYes')}
        no={t('cancel')}
        busy={action.busy}
        onNo={() => setAsking(false)}
        onYes={async () => {
          await action.run(() => repo.demoReset());
          setAsking(false);
        }}
      />
    </Card>
  );
}
