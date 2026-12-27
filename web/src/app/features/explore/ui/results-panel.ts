import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBookmark } from '@ng-icons/lucide';
import { I18n, Lang } from '../../../core/i18n';
import { ExploreStore } from '../data/explore-store';
import { SavedCompanies } from '../data/saved-companies';
import { sectorLook } from '../data/sectors';
import { formatDistance } from '../trip/directions';
import { Position, distanceBetween } from '../trip/line';
import { UserLocation } from '../trip/user-location';
import { SectorBadge } from './sector-badge';
import { StateMessage } from './state-message';
import { StatusLabel } from './status-label';

const PAGE = 40;
const RIYADH: Position = [46.69, 24.72];
const CITY_RADIUS_M = 60_000;

@Component({
  selector: 'wtw-results-panel',
  imports: [NgIcon, SectorBadge, StateMessage, StatusLabel],
  providers: [provideIcons({ lucideBookmark })],
  templateUrl: './results-panel.html',
  styleUrl: './results-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultsPanel {
  protected readonly store = inject(ExploreStore);
  protected readonly i18n = inject(I18n);
  private readonly saved = inject(SavedCompanies);
  private readonly location = inject(UserLocation);
  protected readonly skeletons = Array.from({ length: 7 }, (_, i) => i);

  /** Long lists open a page at a time. A new filter starts again from the first page. */
  private readonly shown = linkedSignal({ source: this.store.shown, computation: () => PAGE });
  protected readonly total = computed(() => this.store.shown()?.length ?? 0);

  private readonly inCity = computed(() => {
    const fix = this.location.fix();
    return !!fix && distanceBetween(fix.at, RIYADH) < CITY_RADIUS_M;
  });
  protected readonly note = computed(() => {
    const t = this.i18n.t();
    if (this.location.fix()) return this.inCity() ? '' : t.outsideRiyadh;
    const status = this.location.status();
    return status === 'asking'
      ? t.locating
      : status === 'denied'
        ? t.denied
        : status === 'unavailable'
          ? t.unavailable
          : '';
  });

  private readonly ordered = computed(() => {
    const companies = this.store.shown() ?? [];
    const from = this.inCity() ? this.location.fix()!.at : null;
    if (!from) return companies.map((company) => ({ company, metres: null }));
    return companies
      .map((company) => ({ company, metres: distanceBetween(from, [company.longitude, company.latitude]) }))
      .sort((a, b) => a.metres - b.metres);
  });

  /** Saved companies with an appointment ahead come first, the soonest at the top. */
  private readonly nextFirst = computed(() => {
    const now = Date.now();
    const time = (slug: string) => {
      const at = Date.parse(this.saved.get(slug)?.at ?? '');
      return at >= now ? at : Infinity;
    };
    return this.ordered()
      .map((item) => ({ item, at: time(item.company.slug) }))
      .sort((a, b) => (a.at === b.at ? 0 : a.at - b.at))
      .map(({ item }) => item);
  });

  protected readonly rows = computed(() => {
    const lang = this.i18n.lang();
    const companies = this.store.savedOnly() ? this.nextFirst() : this.ordered();
    return companies.slice(0, this.shown()).map(({ company, metres }) => ({
      slug: company.slug,
      saved: this.savedLine(company.slug),
      name: this.i18n.pick(company.name),
      look: this.store.looks().get(company.categorySlug) ?? sectorLook(''),
      distance: metres === null ? '' : formatDistance(metres, lang),
      about: [
        this.store.categoryNames().get(company.categorySlug),
        this.store.districtNames().get(company.districtSlug),
      ]
        .filter((name) => !!name)
        .map((name) => this.i18n.pick(name!))
        .join(lang === 'ar' ? '، ' : ', '),
    }));
  });

  private savedLine(slug: string) {
    const entry = this.saved.get(slug);
    return entry && { status: entry.status, at: entry.at && formatAppointment(entry.at, this.i18n.lang()) };
  }

  protected showMore(): void {
    this.shown.update((count) => count + PAGE);
  }
}

const formatAppointment = (at: string, lang: Lang): string =>
  new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-ca-gregory-nu-latn' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(at));
