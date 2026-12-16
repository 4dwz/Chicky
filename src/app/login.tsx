import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Button, Card, DemoBadge, Icon, IconName, Row, Screen, Toast, Txt } from '../ui/components';
import { colors, fonts, radius, space } from '../ui/theme';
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
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const signIn = async (u: string, p: string, key = 'form') => {
    setBusy(key);
    setError(false);
    const user = await repo.login(u, p);
    setBusy(null);
    if (!user) {
      setError(true);
      return;
    }
    router.replace('/');
  };

  const inputStyle = [
    dir.textStart,
    {
      fontFamily: fonts.regular,
      fontSize: 17,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius,
      paddingHorizontal: space.md,
      height: 52,
      color: colors.text,
    },
  ];

  return (
    <Screen testID="login-screen">
      <Row justify="space-between">
        <DemoBadge />
        <Pressable testID="lang-toggle" onPress={toggle} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
          <Txt weight="bold" color={colors.primary}>
            {lang === 'ar' ? 'English' : 'عربي'}
          </Txt>
        </Pressable>
      </Row>

      <View style={{ alignItems: 'center', marginVertical: space.xl, gap: space.xs }}>
        <View style={{ width: 64, height: 64, borderRadius: radius * 2, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="clipboard-check-outline" size={38} color="#fff" />
        </View>
        <Txt size="xxl" weight="bold" align="center">
          {t('appName')}
        </Txt>
        <Txt color={colors.muted} align="center">
          {t('tagline')}
        </Txt>
      </View>

      <Txt size="lg" weight="bold" style={{ marginBottom: space.sm }}>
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
                {busy === r.key ? <Txt color={colors.muted}>…</Txt> : <Icon name={dir.forwardIcon} size={26} color={colors.faint} />}
              </Row>
            </Card>
          );
        })}
      </View>

      <Txt weight="semibold" color={colors.muted} style={{ marginTop: space.xl, marginBottom: space.sm }}>
        {t('orUsername')}
      </Txt>
      <View style={{ gap: space.sm }}>
        <TextInput
          testID="username"
          value={username}
          onChangeText={setUsername}
          placeholder={t('username')}
          placeholderTextColor={colors.faint}
          autoCapitalize="none"
          autoCorrect={false}
          style={inputStyle}
        />
        <TextInput
          testID="password"
          value={password}
          onChangeText={setPassword}
          placeholder={t('password')}
          placeholderTextColor={colors.faint}
          secureTextEntry
          style={inputStyle}
          onSubmitEditing={() => signIn(username, password)}
        />
        {error ? <Toast tone="accent" text={t('wrongLogin')} /> : null}
        <Button testID="sign-in" label={t('signIn')} loading={busy === 'form'} onPress={() => signIn(username, password)} />
        <Txt size="xs" color={colors.faint} align="center">
          {t('demoPasswordHint')}
        </Txt>
      </View>
    </Screen>
  );
}
