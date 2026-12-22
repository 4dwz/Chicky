import React from 'react';
import { useI18n } from '../i18n';
import { Catalog } from '../data/repository';
import { Segmented } from './components';
import { addDays, formatDate } from '../lib/time';

/** Today, yesterday, and any other day that still has full detail. */
export function DayPicker({ catalog, value, onChange }: { catalog: Catalog; value: string; onChange: (d: string) => void }) {
  const { t, lang } = useI18n();
  const days = [0, 1, 2].map((n) => addDays(catalog.today, -n)).filter((d) => d === catalog.today || d >= catalog.reportFrom);
  if (days.length < 2) return null;
  const label = (d: string, i: number) => (i === 0 ? t('today') : i === 1 ? t('yesterday') : formatDate(d, lang).split(/,| /)[0]);
  return <Segmented value={value} onChange={onChange} options={days.map((d, i) => ({ value: d, label: label(d, i) }))} testPrefix="day" indexTest />;
}
