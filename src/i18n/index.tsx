import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager, TextStyle, ViewStyle } from 'react-native';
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
  const flip = wantRTL !== I18nManager.isRTL;
  const row: ViewStyle = { flexDirection: flip ? 'row-reverse' : 'row' };
  const textStart: TextStyle = { textAlign: flip ? 'right' : 'left', writingDirection: wantRTL ? 'rtl' : 'ltr' };
  const textEnd: TextStyle = { textAlign: flip ? 'left' : 'right', writingDirection: wantRTL ? 'rtl' : 'ltr' };
  const alignStart: ViewStyle = { alignItems: flip ? 'flex-end' : 'flex-start' };
  const alignEnd: ViewStyle = { alignItems: flip ? 'flex-start' : 'flex-end' };
  return {
    isRTL: wantRTL,
    row,
    /** Always left-to-right, e.g. a number keypad. */
    ltrRow: { flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row' } as ViewStyle,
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
  tl: (value: L10n | undefined) => string;
  setLang: (lang: Lang) => void;
  toggle: () => void;
  dir: Dir;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('ar');

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY).then((v) => {
      if (v === 'ar' || v === 'en') setLangState(v);
    });
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    void AsyncStorage.setItem(LANG_KEY, l);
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
