import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { ShortageCategory } from '../data/types';
import { Button, Card, Header, Icon, IconName, Row, Screen, SectionTitle, SkeletonList, Stepper, Toast, Txt } from '../ui/components';
import { colors, radius, space } from '../ui/theme';

const CATEGORY_ICON: Record<ShortageCategory, IconName> = {
  meat: 'food-drumstick-outline',
  bread: 'baguette',
  cheese: 'cheese',
  veg: 'carrot',
  sauce: 'bottle-tonic-outline',
  sides: 'cup-outline',
};
const ORDER: ShortageCategory[] = ['meat', 'bread', 'cheese', 'veg', 'sauce', 'sides'];

/** Report a missing item: type, item, quantity, urgent. Only items this section uses. */
export default function NewShortage() {
  const { repo, user } = useRepo();
  const { t, tl, dir } = useI18n();
  const items = useQuery((r) => (user ? r.listShortageItems(user.id) : Promise.resolve([])), [user?.id]);
  const categories = useMemo(() => ORDER.filter((c) => items.data?.some((i) => i.category === c)), [items.data]);
  const [category, setCategory] = useState<ShortageCategory | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [urgent, setUrgent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);

  const cat = category ?? categories[0] ?? null;
  const list = (items.data ?? []).filter((i) => i.category === cat);
  const item = items.data?.find((i) => i.id === itemId);

  const send = async () => {
    if (!user || !itemId) return;
    setSaving(true);
    await repo.createShortage(user.id, { itemId, qty, urgent });
    setSaving(false);
    setSent(true);
    setTimeout(() => router.back(), 900);
  };

  const chip = (active: boolean) => ({
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    borderRadius: radius,
    borderWidth: 1.5,
    borderColor: active ? colors.primary : colors.border,
    backgroundColor: active ? colors.primarySoft : colors.surface,
  });

  return (
    <Screen
      testID="shortage-new"
      header={<Header back title={t('reportShortage')} />}
      footer={
        sent ? (
          <Toast text={t('sentOk')} />
        ) : (
          <Button testID="send-shortage" icon="send" label={t('send')} disabled={!itemId || qty <= 0} loading={saving} onPress={send} />
        )
      }
    >
      {items.loading ? (
        <SkeletonList rows={3} />
      ) : (
        <>
          <SectionTitle title={t('chooseCategory')} />
          <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]}>
            {categories.map((c) => (
              <Pressable
                key={c}
                testID={`cat-${c}`}
                onPress={() => {
                  setCategory(c);
                  setItemId(null);
                }}
                style={[chip(c === cat), dir.row, { alignItems: 'center', gap: 6 }]}
              >
                <Icon name={CATEGORY_ICON[c]} size={20} color={c === cat ? colors.primary : colors.muted} />
                <Txt weight="semibold">{t(`cat_${c}`)}</Txt>
              </Pressable>
            ))}
          </View>

          <SectionTitle title={t('chooseItem')} />
          <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]}>
            {list.map((i) => (
              <Pressable key={i.id} testID={`item-${i.name.en}`} onPress={() => setItemId(i.id)} style={[chip(i.id === itemId), { minWidth: '47%', flexGrow: 1 }]}>
                <Txt weight="semibold" align="center">
                  {tl(i.name)}
                </Txt>
              </Pressable>
            ))}
          </View>

          {item ? (
            <>
              <SectionTitle title={t('quantity')} />
              <Card style={{ gap: space.md, alignItems: 'center' }}>
                <Stepper testID="qty" value={qty} onChange={setQty} min={1} max={999} format={(v) => `${v} ${tl(item.unit)}`} />
                <Row gap={space.sm} wrap justify="center">
                  {[2, 5, 10, 20, 50].map((n) => (
                    <Pressable key={n} onPress={() => setQty(n)} style={[chip(qty === n), { paddingVertical: space.sm }]}>
                      <Txt weight="semibold">{n}</Txt>
                    </Pressable>
                  ))}
                </Row>
              </Card>

              <SectionTitle title={t('urgent')} />
              <Row gap={space.sm}>
                <Pressable testID="urgent-no" onPress={() => setUrgent(false)} style={[chip(!urgent), { flex: 1 }]}>
                  <Txt weight="bold" align="center">
                    {t('notUrgent')}
                  </Txt>
                </Pressable>
                <Pressable
                  testID="urgent-yes"
                  onPress={() => setUrgent(true)}
                  style={[chip(urgent), { flex: 1 }, urgent && { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}
                >
                  <Txt weight="bold" align="center">
                    {t('urgent')}
                  </Txt>
                </Pressable>
              </Row>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
