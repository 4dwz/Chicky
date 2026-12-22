import { Catalog } from '../data/repository';
import { useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Branch, TaskTemplate } from '../data/types';
import { StringKey } from '../i18n/strings';
import { formatClock } from '../lib/time';

/** Names of branches, sections and people. Shared by the whole app. */
export function useCatalog(): { data: Catalog | null; loading: boolean } {
  const { catalog } = useRepo();
  return { data: catalog, loading: !catalog };
}

/** Display helpers. A branch is always brand + area: two branches are in Khalda. */
export function useLabels(catalog: Catalog | null | undefined) {
  const { t, tl, lang } = useI18n();
  const brandNames = (b: Branch) => b.brandIds.map((id) => tl(catalog?.brands.find((x) => x.id === id)?.name)).join(' + ');
  const location = (b: Branch) => {
    const lm = tl(b.landmark);
    return lm ? `${tl(b.name)} (${lm})` : tl(b.name);
  };
  return {
    /** "Chicky · Khalda". Short, and still different for every branch. */
    branchShort: (b?: Branch) => (b ? `${tl(catalog?.brands.find((x) => x.id === b.brandIds[0])?.name)} · ${tl(b.name)}` : ''),
    branchFull: (b?: Branch) => (b ? `${brandNames(b)} · ${location(b)}` : ''),
    branchBrands: brandNames,
    branchLocation: location,
    branchById: (id?: string) => catalog?.branches.find((b) => b.id === id),
    userName: (id?: string) => tl(catalog?.users.find((u) => u.id === id)?.name) || t('nobody'),
    sectionName: (id?: string) => tl(catalog?.sections.find((s) => s.id === id)?.name),
    sectionIcon: (id?: string) => catalog?.sections.find((s) => s.id === id)?.icon ?? 'circle-outline',
    device: (id?: string) => catalog?.devices.find((d) => d.id === id),
    clock: (ms: number) => formatClock(ms, lang),
    intervalLabel: (min?: number) => {
      const key = `every${min}` as StringKey;
      return min && ['every15', 'every30', 'every60', 'every120'].includes(key) ? t(key) : t('everyN', { n: min ?? 0 });
    },
    taskName: (tpl?: TaskTemplate) => tl(tpl?.name),
  };
}
