import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { PhotoItem } from '../data/repository';
import { L10n } from '../data/types';
import { Button, Card, Chip, ChipRow, ErrorState, Header, PhotoView, Screen, SectionTitle, Segmented, Skeleton, SkeletonList, StatusPill, Txt } from '../ui/components';
import { colors, space } from '../ui/theme';
import { useCatalog, useLabels } from '../ui/labels';
import { PhotoViewer } from '../ui/photos';
import { Guard } from '../ui/Guard';
import { addDays } from '../lib/time';

/** Owner: the same task's photo from every branch, side by side. */
export default function ComparePhotos() {
  const { t } = useI18n();
  return (
    <Guard roles={['owner']} title={t('comparePhotos')}>
      <Compare />
    </Guard>
  );
}

function Compare() {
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
  const [choosing, setChoosing] = useState(false);
  const date = catalog.data ? (which === 'today' ? catalog.data.today : addDays(catalog.data.today, -1)) : '';
  const photos = useQuery((r) => (user && date ? r.getComparePhotos(user.id, key, date) : Promise.resolve([] as PhotoItem[])), [user?.id, key, date]);
  const [open, setOpen] = useState<PhotoItem | null>(null);
  const grace = (catalog.data?.settings.onTimeGraceMin ?? 5) * 60_000;
  const branches = useMemo(() => (catalog.data?.branches ?? []).filter((b) => b.sectionIds.length), [catalog.data]);

  return (
    <Screen testID="compare-screen" header={<Header back title={t('comparePhotos')} subtitle={t('comparePhotosHint')} />}>
      <Segmented value={which} onChange={setWhich} options={[{ value: 'today', label: t('today') }, { value: 'yesterday', label: t('yesterday') }]} />
      <SectionTitle title={t('taskLabel')} />
      {keys.error || photos.error ? (
        <ErrorState error={keys.error ?? photos.error} onRetry={keys.reload} />
      ) : keys.loading ? (
        <SkeletonList rows={1} />
      ) : (
        // Folded after choosing, so the photos stay on screen.
        <ChipRow>
          {(keys.data ?? [])
            .filter((k) => choosing || k.key === key)
            .map((k) => (
              <Chip
                key={k.key}
                testID={`ck-${k.key}`}
                label={tl(k.name)}
                active={key === k.key}
                onPress={() => {
                  setKey(k.key);
                  setChoosing(!choosing);
                }}
              />
            ))}
          {choosing ? null : <Button testID="change-task" size="sm" variant="outline" icon="swap-horizontal" label={t('changeTask')} onPress={() => setChoosing(true)} />}
        </ChipRow>
      )}
      <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm, marginTop: space.lg }]} testID="compare-grid">
        {photos.loading || !catalog.data
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} height={210} width="48.5%" />)
          : branches.map((b) => {
              const p = photos.data?.find((x) => x.branch.id === b.id);
              return (
                <Card key={b.id} onPress={p ? () => setOpen(p) : undefined} style={{ width: '48.5%', padding: 0, overflow: 'hidden' }} testID={`cmp-${b.id}`}>
                  <PhotoView photo={p?.completion.photo} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 0 }} />
                  <View style={{ padding: space.sm, gap: 2 }}>
                    <Txt size="sm" weight="bold">
                      {L.branchShort(b)}
                    </Txt>
                    {p ? (
                      <>
                        <Txt size="xs" color={colors.muted}>
                          {L.clock(p.completion.doneAt)} · {L.userName(p.completion.userId)}
                        </Txt>
                        <StatusPill status={p.completion.doneAt > p.completion.dueAt + grace ? 'late' : 'on_time'} />
                      </>
                    ) : (
                      <Txt size="xs" color={colors.muted}>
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
