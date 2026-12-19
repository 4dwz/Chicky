import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { ShortageCategory } from '../data/types';
import { Button, Card, Header, Screen, SectionTitle, SkeletonList, Toast, Txt } from '../ui/components';
import { colors, fonts, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { QtyInput } from '../ui/shortages';

const ORDER: ShortageCategory[] = ['meat', 'bread', 'cheese', 'veg', 'sauce', 'sides'];

/** Warehouse records something it sent to a branch without a request, so the owner still sees every movement. */
export default function WarehouseSend() {
  const { repo, user, ready } = useRepo();
  const { t, tl, dir } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [category, setCategory] = useState<ShortageCategory | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const branches = useMemo(() => [...(catalog.data?.branches ?? [])].sort((a, b) => a.sortOrder - b.sortOrder), [catalog.data]);
  const bId = branchId ?? branches[0]?.id ?? null;
  const items = useQuery((r) => (user && bId ? r.listShortageItems(user.id, bId) : Promise.resolve([])), [user?.id, bId]);
  const categories = useMemo(() => ORDER.filter((c) => items.data?.some((i) => i.category === c)), [items.data]);
  const cat = category && categories.includes(category) ? category : (categories[0] ?? null);
  const list = (items.data ?? []).filter((i) => i.category === cat);
  const item = items.data?.find((i) => i.id === itemId);

  if (ready && !user) return <Redirect href="/login" />;
  if (ready && user && user.role !== 'warehouse' && user.role !== 'owner') return <Redirect href="/" />;

  const send = async () => {
    if (!user || !bId || !itemId || !(qty > 0)) return;
    setSaving(true);
    try {
      await repo.createWarehouseSend(user.id, { branchId: bId, itemId, qty, note });
      setDone(true);
      setTimeout(() => router.back(), 900);
    } finally {
      setSaving(false);
    }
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
      testID="warehouse-send"
      header={<Header back title={t('warehouseSend')} subtitle={t('warehouseSendHint')} />}
      footer={
        done ? (
          <Toast text={t('sendRecorded')} />
        ) : (
          <Button testID="send-unrequested" icon="truck-delivery-outline" label={t('send')} disabled={!itemId || !(qty > 0)} loading={saving} onPress={send} />
        )
      }
    >
      {catalog.loading ? (
        <SkeletonList rows={3} />
      ) : (
        <>
          <SectionTitle title={t('chooseBranch')} />
          <View style={{ gap: space.sm }}>
            {branches.map((b) => (
              <Pressable
                key={b.id}
                testID={`branch-${b.id}`}
                onPress={() => {
                  setBranchId(b.id);
                  setItemId(null);
                }}
                style={chip(b.id === bId)}
              >
                <Txt weight="semibold">{L.branchBrands(b)}</Txt>
                <Txt size="sm" color={colors.muted}>
                  {L.branchLocation(b)}
                </Txt>
              </Pressable>
            ))}
          </View>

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
                style={chip(c === cat)}
              >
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
              <Card>
                <QtyInput testID="unrequested-qty" value={qty} onChange={setQty} unit={tl(item.unit)} />
              </Card>

              <SectionTitle title={t('noteOptional')} />
              <TextInput
                testID="unrequested-note"
                value={note}
                onChangeText={setNote}
                maxLength={200}
                style={[
                  dir.textStart,
                  { fontFamily: fonts.regular, fontSize: 17, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius, padding: space.md, color: colors.text },
                ]}
              />
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
