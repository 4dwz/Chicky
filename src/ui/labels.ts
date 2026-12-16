import { Catalog } from '../data/repository';
import { useQuery, useRepo } from '../data/RepoProvider';
import { useI18n } from '../i18n';
import { Branch, TaskTemplate } from '../data/types';
import { StringKey } from '../i18n/strings';
import { formatClock } from '../lib/time';

export function useCatalog() {
  const { user } = useRepo();
  return useQuery<Catalog | null>((repo) => (user ? repo.getCatalog(user.id) : Promise.resolve(null)), [user?.id]);
}

/** Display helpers. Always show the brand together with the location. */
export function useLabels(catalog: Catalog | null | undefined) {
  const { t, tl, lang } = useI18n();
  const brandNames = (b: Branch) => b.brandIds.map((id) => tl(catalog?.brands.find((x) => x.id === id)?.name)).join(' + ');
  const location = (b: Branch) => {
    const lm = tl(b.landmark);
    return lm ? `${tl(b.name)} (${lm})` : tl(b.name);
  };
  return {
    branchFull: (b?: Branch) => (b ? `${brandNames(b)} · ${location(b)}` : ''),
    branchBrands: brandNames,
    branchLocation: location,
    branchById: (id?: string) => catalog?.branches.find((b) => b.id === id),
    userName: (id?: string) => tl(catalog?.users.find((u) => u.id === id)?.name) || '—',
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
