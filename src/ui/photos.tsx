import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useI18n } from '../i18n';
import { PhotoItem } from '../data/repository';
import { Button, Icon, Pill, PhotoView, Row, StatusPill, Txt } from './components';
import { colors, radius, space } from './theme';
import { useCatalog, useLabels } from './labels';
import { dateKey, formatDate } from '../lib/time';

export function PhotoGrid({ items, onOpen, showBranch }: { items: PhotoItem[]; onOpen: (p: PhotoItem) => void; showBranch?: boolean }) {
  const { dir } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  return (
    <View style={[dir.row, { flexWrap: 'wrap', gap: space.sm }]} testID="photo-grid">
      {items.map((p) => (
        <Pressable key={p.completion.id} testID={`photo-${p.template.id.split('_').slice(1).join('_')}`} onPress={() => onOpen(p)} style={{ width: '48.5%' }}>
          <View style={{ backgroundColor: colors.surface, borderRadius: radius, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
            <PhotoView photo={p.available ? p.completion.photo : undefined} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 0 }} />
            <View style={{ padding: space.sm, gap: 2 }}>
              <Txt size="xs" weight="semibold" numberOfLines={2}>
                {L.taskName(p.template)}
              </Txt>
              <Row gap={4}>
                {p.template.restrictedPhoto ? <Icon name="lock-outline" size={13} color={colors.muted} /> : null}
                <Txt size="xs" color={colors.muted} numberOfLines={1} style={{ flex: 1 }}>
                  {L.clock(p.completion.doneAt)} · {showBranch ? L.branchLocation(p.branch) : L.userName(p.completion.userId)}
                </Txt>
              </Row>
            </View>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function PhotoViewer({ item, onClose }: { item: PhotoItem | null; onClose: () => void }) {
  const { t, lang } = useI18n();
  const catalog = useCatalog();
  const L = useLabels(catalog.data);
  if (!item) return null;
  const c = item.completion;
  const late = c.doneAt > c.dueAt + (catalog.data?.settings.onTimeGraceMin ?? 5) * 60_000;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#111' }} testID="photo-viewer">
        <ScrollView contentContainerStyle={{ paddingTop: 48, gap: space.md }}>
          {item.available ? (
            <PhotoView photo={c.photo} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 0 }} />
          ) : (
            <View style={{ padding: space.xl }}>
              <Txt color="#fff" align="center">
                {t('photoDeleted', { n: catalog.data?.settings.photoRetentionDays ?? 60 })}
              </Txt>
            </View>
          )}
          <View style={{ padding: space.lg, gap: space.sm }}>
            <Txt size="lg" weight="bold" color="#fff">
              {L.taskName(item.template)}
            </Txt>
            <Txt color="#ddd">{L.branchFull(item.branch)}</Txt>
            <Txt color="#ddd">
              {L.userName(c.userId)} · {formatDate(dateKey(c.doneAt), lang)} · {L.clock(c.doneAt)}
            </Txt>
            <Row gap={space.sm}>
              <StatusPill status={late ? 'late' : 'on_time'} />
              {c.temperature !== undefined ? <Pill tone={c.outOfRange ? 'danger' : 'neutral'} solid={c.outOfRange} icon="thermometer" label={`${c.temperature} °C`} /> : null}
              {c.photo?.kind === 'sample' ? <Pill label={lang === 'ar' ? 'صورة عيّنة' : 'Sample photo'} /> : null}
            </Row>
          </View>
        </ScrollView>
        <View style={{ padding: space.lg }}>
          <Button testID="close-viewer" variant="light" label={t('close')} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

