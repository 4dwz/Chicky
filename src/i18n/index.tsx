import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager, Platform, TextStyle, ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ar, en, StringKey } from './strings';
import { L10n, Lang } from '../data/types';

const LANG_KEY = 'dawam.lang';

/**
 * Right-to-left without restarting the app:
 * we lay out rows and text ourselves based on the chosen language, and
 * correct for the phone's own direction (an Arabic phone may already flip
 * everything natively).
 */
function makeDir(lang: Lang) {
  const wantRTL = lang === 'ar';
  // The web build has no isRTL at all, so an absent value must count as left-to-right.
  const nativeRTL = I18nManager.isRTL === true;
  const flip = wantRTL !== nativeRTL;
  const row: ViewStyle = { flexDirection: flip ? 'row-reverse' : 'row' };
  const textStart: TextStyle = { textAlign: flip ? 'right' : 'left', writingDirection: wantRTL ? 'rtl' : 'ltr' };
  const textEnd: TextStyle = { textAlign: flip ? 'left' : 'right', writingDirection: wantRTL ? 'rtl' : 'ltr' };
  const alignStart: ViewStyle = { alignItems: flip ? 'flex-end' : 'flex-start' };
  const alignEnd: ViewStyle = { alignItems: flip ? 'flex-start' : 'flex-end' };
  return {
    isRTL: wantRTL,
    row,
    /** Always left-to-right, e.g. a number keypad. */
    ltrRow: { flexDirection: nativeRTL ? 'row-reverse' : 'row' } as ViewStyle,
    textStart,
    textEnd,
    alignStart,
    alignEnd,
    /** Icon that points "forward" in reading direction. */
    forwardIcon: (wantRTL ? 'chevron-left' : 'chevron-right') as 'chevron-left' | 'chevron-right',
    backIcon: (wantRTL ? 'arrow-right' : 'arrow-left') as 'arrow-right' | 'arrow-left',
  };
}

export type Dir = ReturnType<typeof makeDir>;

interface I18nValue {
  lang: Lang;
  t: (key: StringKey, params?: Record<string, string | number>) => string;
  count: (n: number, unit: Unit) => string;
  /** How long: minutes, or hours and minutes. */
  duration: (min: number) => string;
  tl: (value: L10n | undefined) => string;
  setLang: (lang: Lang) => void;
  toggle: () => void;
  dir: Dir;
}

type Unit = 'min' | 'task' | 'times';
const AR_UNITS: Record<Unit, [one: string, two: string, few: string, many: string]> = {
  min: ['دقيقة', 'دقيقتين', 'دقايق', 'دقيقة'],
  task: ['مهمة وحدة', 'مهمتين', 'مهام', 'مهمة'],
  times: ['مرة', 'مرتين', 'مرات', 'مرة'],
};
const EN_UNITS: Record<Unit, [string, string]> = { min: ['min', 'min'], task: ['task', 'tasks'], times: ['time', 'times'] };

/** "5 دقايق", "11 دقيقة", "مرتين": Arabic nouns change with the number. */
export function countOf(n: number, unit: Unit, lang: Lang): string {
  if (lang === 'en') return `${n} ${EN_UNITS[unit][n === 1 ? 0 : 1]}`;
  const [one, two, few, many] = AR_UNITS[unit];
  if (n === 1) return one;
  if (n === 2) return two;
  return `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
}

/** Keeps numbers with a sign or unit in reading order inside Arabic text: 27°, 54%. */
export const ltr = (s: string | number) => `\u200E${s}\u200E`;
export const temp = (n: number | string) => ltr(`${n}°`);

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('ar');

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY)
      .then((v) => {
        if (v === 'ar' || v === 'en') setLangState(v);
      })
      .catch(() => {}); // Arabic stays the default
  }, []);

  // Browsers and screen readers need to know the language of the page.
  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(LANG_KEY, l).catch(() => {});
  }, []);

  const value = useMemo<I18nValue>(() => {
    const dict = lang === 'ar' ? ar : en;
    return {
      lang,
      t: (key, params) => {
        let s: string = dict[key] ?? key;
        if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
        return s;
      },
      count: (n, unit) => countOf(n, unit, lang),
      duration: (min) => {
        if (min < 60) return countOf(min, 'min', lang);
        const h = Math.floor(min / 60);
        const m = min % 60;
        if (lang === 'en') return m ? `${h} h ${m} min` : `${h} h`;
        const hours = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${h} ${h <= 10 ? 'ساعات' : 'ساعة'}`;
        return m ? `${hours} و${countOf(m, 'min', lang)}` : hours;
      },
      tl: (v) => (v ? (lang === 'ar' ? v.ar || v.en : v.en || v.ar) : ''),
      setLang,
      toggle: () => setLang(lang === 'ar' ? 'en' : 'ar'),
      dir: makeDir(lang),
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const v = useContext(I18nContext);
  if (!v) throw new Error('I18nProvider missing');
  return v;
}
