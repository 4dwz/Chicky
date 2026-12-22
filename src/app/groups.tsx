import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useI18n } from '../i18n';
import { Card, Header, Icon, IconName, Pill, Row, Screen, Txt } from '../ui/components';
import { colors, space } from '../ui/theme';
import { Guard } from '../ui/Guard';
import { StringKey } from '../i18n/strings';

const GROUPS: { key: StringKey; icon: IconName; path?: string }[] = [
  { key: 'g_shortages', icon: 'package-variant-closed', path: '/shortages' },
  { key: 'g_purchases', icon: 'cart-outline' },
  { key: 'g_invoices', icon: 'receipt' },
  { key: 'g_warehouse', icon: 'warehouse' },
  { key: 'g_prep', icon: 'chef-hat' },
  { key: 'g_accountant', icon: 'calculator-variant-outline' },
  { key: 'g_cashiers', icon: 'cash-register' },
  { key: 'g_callcenter', icon: 'headset' },
];

/** Overview of the sections that replace the WhatsApp groups. Only shortages works in the demo. */
export default function Groups() {
  const { t } = useI18n();
  return (
    <Guard roles={['owner', 'manager']} title={t('groups')}>
      <Screen testID="groups-screen" header={<Header back title={t('groups')} subtitle={t('groupsIntro')} />}>
        <View style={{ gap: space.sm }}>
          {GROUPS.map((g) => (
            <Card key={g.key} onPress={g.path ? () => router.push(g.path as never) : undefined} style={{ backgroundColor: g.path ? colors.surface : 'transparent' }} testID={`group-${g.key}`}>
              <Row gap={space.md}>
                <Icon name={g.icon} size={28} color={g.path ? colors.primary : colors.muted} />
                <Txt weight="semibold" color={g.path ? colors.text : colors.muted} style={{ flex: 1 }}>
                  {t(g.key)}
                </Txt>
                {g.path ? <Pill tone="primary" label={t('openNow')} /> : <Pill label={t('comingSoon')} />}
              </Row>
            </Card>
          ))}
        </View>
      </Screen>
    </Guard>
  );
}
