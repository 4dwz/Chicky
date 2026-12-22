import React from 'react';
import { Pressable, View } from 'react-native';
import { temp, useI18n } from '../i18n';
import { Icon, Txt } from './components';
import { colors, radius, space } from './theme';

/** What was typed as a number, or undefined while it is not one yet ("", "-", "."). */
export function parseTemp(text: string): number | undefined {
  if (!/\d/.test(text)) return undefined;
  const n = Number(text);
  return Number.isFinite(n) ? n : undefined;
}

/** Big keypad for temperatures, so nobody has to fight the phone keyboard with wet hands. */
export function NumberPad({ value, onChange, outOfRange }: { value: string; onChange: (v: string) => void; outOfRange?: boolean }) {
  const { dir, t } = useI18n();
  const press = (k: string) => {
    if (k === 'del') return onChange(value.slice(0, -1));
    if (k === '±') return onChange(value.startsWith('-') ? value.slice(1) : `-${value}`);
    if (k === '.' && value.includes('.')) return;
    if (value.replace('-', '').length >= 5) return;
    onChange(value + k);
  };
  const rows = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['±', '0', '.'],
  ];
  const border = outOfRange ? colors.danger : value ? colors.primary : colors.borderStrong;
  return (
    <View style={{ gap: space.sm }}>
      <View style={[dir.ltrRow, { alignItems: 'center', gap: space.sm }]}>
        <View
          testID="temp-display"
          accessibilityLiveRegion="polite"
          style={{ flex: 1, height: 64, borderWidth: 2, borderColor: border, borderRadius: radius, backgroundColor: outOfRange ? colors.dangerSoft : colors.surface, justifyContent: 'center' }}
        >
          <Txt size="xxl" weight="display" align="center" color={outOfRange ? colors.danger : value ? colors.text : colors.faint}>
            {value && parseTemp(value) !== undefined ? temp(value) : value || '°'}
          </Txt>
        </View>
        <Pressable testID="key-del" accessibilityRole="button" accessibilityLabel={t('delete')} onPress={() => press('del')} onLongPress={() => onChange('')} style={({ pressed }) => [keyStyle(64, 72), pressed && pressedKey]}>
          <Icon name="backspace-outline" size={28} color={colors.text} />
        </Pressable>
      </View>
      {rows.map((r) => (
        <View key={r.join('')} style={[dir.ltrRow, { gap: space.sm }]}>
          {r.map((k) => (
            <Pressable key={k} testID={`key-${k}`} accessibilityRole="button" accessibilityLabel={k} onPress={() => press(k)} style={({ pressed }) => [keyStyle(56), { flex: 1 }, pressed && pressedKey]}>
              <Txt size="xl" weight="bold" align="center">
                {k}
              </Txt>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const pressedKey = { backgroundColor: colors.primarySoft, borderColor: colors.primary };

function keyStyle(height: number, width?: number) {
  return {
    height,
    width,
    borderRadius: radius,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
}
