import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { PhotoItem } from '../data/repository';
import { L10n } from '../data/types';
import { Card, Header, PhotoView, Screen, SectionTitle, Segmented, SkeletonList, StatusPill, Txt } from '../ui/components';
import { colors, radius, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { PhotoViewer } from '../ui/photos';
import { addDays } from '../lib/time';

/** Owner: the same task's photo from every branch, side by side. */
export default function ComparePhotos() {
  const { user } = useRepo();
  const { t, tl, dir } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  const [which, setWhich] = useState<'today' | 'yesterday'>('today');
  const keys = useQuery(async (r) => {
    if (!user) return [] as { key: string; name: L10n }[];
    const c = await r.getCatalog(user.id);
    const map = new Map<string, L10n>();
    for (const b of c.branches) for (const tpl of await r.listTemplates(user.id, b.id)) if (tpl.compareKey && !map.has(tpl.compareKey)) map.set(tpl.compareKey, tpl.name);
    return [...map.entries()].map(([key, name]) => ({ key, name }));
  }, [user?.id]);
  const [key, setKey] = useState('pizza_table');
  const date = catalog.data ? (which === 'today' ? catalog.data.today : addDays(catalog.data.today, -1)) : '';
  const photos = useQuery((r) => (user && date ? r.getComparePhotos(user.id, key, date) : Promise.resolve([] as PhotoItem[])), [user?.id, key, date]);
  const [open, setOpen] = useState<PhotoItem | null>(null);
  const grace = (catalog.data?.settings.onTimeGraceMin ?? 5) * 60_000;
  const branches = useMemo(() => (catalog.data?.branches ?? []).filter((b) => b.sectionIds.length), [catalog.data]);

  return (
    <Screen testID="compare-screen" header={<Header back title={t('comparePhotos')} subtitle={t('comparePhotosHint')} />}>
      <Segmented value={which} onChange={setWhich} options={[{ value: 'today', label: t('today') }, { value: 'yesterday', label: t('yesterday') }]} />
      <SectionTitle title={t('taskLabel')} />
      {keys.loading ? (
        <SkeletonList rows={1} />
      ) : (
        <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]}>
          {(keys.data ?? []).map((k) => (
            <Pressable
              key={k.key}
              testID={`ck-${k.key}`}
              onPress={() => setKey(k.key)}
              style={{ paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius, borderWidth: 1.5, borderColor: key === k.key ? colors.primary : colors.border, backgroundColor: key === k.key ? colors.primarySoft : colors.surface }}
            >
              <Txt size="sm" weight="semibold">
                {tl(k.name)}
              </Txt>
            </Pressable>
          ))}
        </View>
      )}
      <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm, marginTop: space.lg }]} testID="compare-grid">
        {photos.loading
          ? null
          : branches.map((b) => {
              const p = photos.data?.find((x) => x.branch.id === b.id);
              return (
                <Card key={b.id} onPress={p ? () => setOpen(p) : undefined} style={{ width: '48.5%', padding: 0, overflow: 'hidden' }} testID={`cmp-${b.id}`}>
                  <PhotoView photo={p?.completion.photo} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 0 }} />
                  <View style={{ padding: space.sm, gap: 2 }}>
                    <Txt size="xs" weight="bold" numberOfLines={1}>
                      {L.branchBrands(b)}
                    </Txt>
                    <Txt size="xs" color={colors.muted} numberOfLines={1}>
                      {L.branchLocation(b)}
                    </Txt>
                    {p ? (
                      <>
                        <Txt size="xs" color={colors.muted}>
                          {L.clock(p.completion.doneAt)} · {L.userName(p.completion.userId)}
                        </Txt>
                        <StatusPill status={p.completion.doneAt > p.completion.dueAt + grace ? 'late' : 'on_time'} />
                      </>
                    ) : (
                      <Txt size="xs" color={colors.faint}>
                        {t('noPhoto')}
                      </Txt>
                    )}
                  </View>
                </Card>
              );
            })}
      </View>
      <PhotoViewer item={open} onClose={() => setOpen(null)} />
    </Screen>
  );
}
