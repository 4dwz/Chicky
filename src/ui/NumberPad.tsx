import React from 'react';
import { Pressable, View } from 'react-native';
import { useI18n } from '../i18n';
import { Icon, Txt } from './components';
import { colors, radius, space } from './theme';

/** Big keypad for temperatures, so nobody has to fight the phone keyboard with wet hands. */
export function NumberPad({ value, onChange, outOfRange }: { value: string; onChange: (v: string) => void; outOfRange?: boolean }) {
  const { dir } = useI18n();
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
  const border = outOfRange ? colors.danger : value ? colors.primary : colors.border;
  return (
    <View style={{ gap: space.sm }}>
      <View style={[dir.ltrRow, { alignItems: 'center', gap: space.sm }]}>
        <View
          testID="temp-display"
          style={{ flex: 1, height: 64, borderWidth: 2, borderColor: border, borderRadius: radius, backgroundColor: outOfRange ? colors.dangerSoft : colors.surface, justifyContent: 'center', paddingHorizontal: space.lg }}
        >
          <Txt size="xxl" weight="bold" align="center" color={outOfRange ? colors.danger : colors.text}>
            {value ? `${value} °C` : '— °C'}
          </Txt>
        </View>
        <Pressable testID="key-del" accessibilityLabel="delete" onPress={() => press('del')} style={keyStyle(64, 64)}>
          <Icon name="backspace-outline" size={28} color={colors.text} />
        </Pressable>
      </View>
      {rows.map((r) => (
        <View key={r.join('')} style={[dir.ltrRow, { gap: space.sm }]}>
          {r.map((k) => (
            <Pressable key={k} testID={`key-${k}`} onPress={() => press(k)} style={({ pressed }) => [keyStyle(56), { flex: 1, opacity: pressed ? 0.6 : 1 }]}>
              <Txt size="xl" weight="semibold" align="center">
                {k}
              </Txt>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

function keyStyle(height: number, width?: number) {
  return {
    height,
    width,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
}
