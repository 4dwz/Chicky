import React, { useMemo, useState } from 'react';
import { ShortageCategory, ShortageItem } from '../data/types';
import { useI18n } from '../i18n';
import { Chip, ChipRow, IconName, SectionTitle } from './components';

const CATEGORY_ICON: Record<ShortageCategory, IconName> = {
  meat: 'food-drumstick-outline',
  bread: 'baguette',
  cheese: 'cheese',
  veg: 'carrot',
  sauce: 'bottle-tonic-outline',
  sides: 'cup-outline',
};
const ORDER: ShortageCategory[] = ['meat', 'bread', 'cheese', 'veg', 'sauce', 'sides'];

/** Category, then item. Used by the branch asking and by the warehouse sending. */
export function ItemPicker({ items, value, onChange }: { items: ShortageItem[]; value: string | null; onChange: (id: string | null) => void }) {
  const { t, tl } = useI18n();
  const [category, setCategory] = useState<ShortageCategory | null>(null);
  const categories = useMemo(() => ORDER.filter((c) => items.some((i) => i.category === c)), [items]);
  const cat = category && categories.includes(category) ? category : categories[0];
  return (
    <>
      <SectionTitle title={t('chooseCategory')} />
      <ChipRow>
        {categories.map((c) => (
          <Chip
            key={c}
            testID={`cat-${c}`}
            icon={CATEGORY_ICON[c]}
            label={t(`cat_${c}`)}
            active={c === cat}
            onPress={() => {
              setCategory(c);
              onChange(null);
            }}
          />
        ))}
      </ChipRow>
      <SectionTitle title={t('chooseItem')} />
      <ChipRow>
        {items
          .filter((i) => i.category === cat)
          .map((i) => (
            <Chip key={i.id} testID={`item-${i.name.en}`} label={tl(i.name)} active={i.id === value} onPress={() => onChange(i.id)} style={{ minWidth: '47%', flexGrow: 1, minHeight: 56 }} />
          ))}
      </ChipRow>
    </>
  );
}
