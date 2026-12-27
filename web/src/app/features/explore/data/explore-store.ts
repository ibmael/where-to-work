import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { CompanyApi } from './company-api';
import { SavedCompanies } from './saved-companies';
import { sectorLook } from './sectors';
import { Category, CompanyPoint, Lookup, LookupWithCount } from './company.models';

const NO_FILTER = { search: '', category: '', district: '' };

/** State of the explore page. The map and the list both read from here. */
@Injectable()
export class ExploreStore {
  private readonly api = inject(CompanyApi);
  private readonly saved = inject(SavedCompanies);

  readonly search = signal('');
  readonly category = signal('');
  readonly district = signal('');
  /** Shows only the companies that the visitor saved. */
  readonly savedOnly = signal(false);
  readonly selectedSlug = signal<string | null>(null);
  readonly hoveredSlug = signal<string | null>(null);

  private readonly everyCompany = this.api.points(() => NO_FILTER);
  private readonly matching = this.api.points(() => ({
    search: this.search(),
    category: this.category(),
    district: this.district(),
  }));
  private readonly categoryList = this.api.categories();
  private readonly districtList = this.api.districts();
  readonly details = this.api.details(this.selectedSlug);

  readonly companies = computed<CompanyPoint[]>(() =>
    this.everyCompany.hasValue() ? this.everyCompany.value() : [],
  );

  /** Keeps the last answer while the next one loads, so the map does not empty between filters. */
  readonly matches = linkedSignal<CompanyPoint[] | undefined, CompanyPoint[] | undefined>({
    source: () => (this.matching.hasValue() ? this.matching.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });

  readonly categories = computed<Category[]>(() =>
    this.categoryList.hasValue() ? this.categoryList.value().filter((c) => c.companyCount) : [],
  );
  readonly districts = computed<LookupWithCount[]>(() =>
    this.districtList.hasValue() ? this.districtList.value().filter((d) => d.companyCount) : [],
  );
  readonly categoryNames = computed(() => namesBySlug(this.categories()));
  readonly sectors = computed(() => this.categories().filter((c) => !c.parentSlug));
  /** The look of the sector that each category belongs to. */
  readonly looks = computed(
    () => new Map(this.categories().map((c) => [c.slug, sectorLook(c.parentSlug ?? c.slug)])),
  );
  readonly districtNames = computed(() => namesBySlug(this.districts()));

  /** What the list and the map show. */
  readonly shown = computed(() => {
    const [matches, saved] = [this.matches(), this.saved.slugs()];
    return this.savedOnly() ? matches?.filter((company) => saved.has(company.slug)) : matches;
  });
  readonly shownSlugs = computed(() => new Set((this.shown() ?? []).map((company) => company.slug)));
  readonly savedCount = computed(() => {
    const saved = this.saved.slugs();
    return this.companies().filter((company) => saved.has(company.slug)).length;
  });
  readonly hasFilter = computed(() => !!(this.search() || this.category() || this.district()));
  readonly failed = computed(() =>
    [this.everyCompany, this.matching, this.categoryList, this.districtList].some((r) => r.error()),
  );
  readonly firstLoad = computed(() => !this.matches() && !this.failed());

  select(slug: string | null): void {
    this.selectedSlug.set(slug);
  }

  clearFilters(): void {
    this.search.set('');
    this.category.set('');
    this.district.set('');
  }

  retry(): void {
    for (const resource of [this.everyCompany, this.matching, this.categoryList, this.districtList]) {
      if (resource.error()) resource.reload();
    }
  }
}

function namesBySlug(items: readonly Lookup[]) {
  return new Map(items.map((item) => [item.slug, item.name]));
}
