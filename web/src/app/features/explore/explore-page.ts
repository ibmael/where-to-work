import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLanguages } from '@ng-icons/lucide';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { I18n } from '../../core/i18n';
import { ExploreStore } from './data/explore-store';
import { SavedCompanies } from './data/saved-companies';
import { CityMap, MapStatus } from './map/city-map';
import { LANDING_VIEWS } from './map/city-views';
import type { StreetSpots } from './map/street-spot';
import { Trip } from './trip/trip';
import { UserLocation } from './trip/user-location';
import { StreetWalk } from './walk/street-walk';
import { CategorySwitches } from './ui/category-switches';
import { CompanyPanel } from './ui/company-panel';
import { Landing } from './ui/landing';
import { ResultsPanel } from './ui/results-panel';
import { SearchBox } from './ui/search-box';
import { TripPanel } from './ui/trip-panel';

@Component({
  selector: 'wtw-explore-page',
  imports: [
    RouterLink,
    Landing,
    NgIcon,
    CityMap,
    SearchBox,
    CategorySwitches,
    ResultsPanel,
    CompanyPanel,
    TripPanel,
    StreetWalk,
  ],
  providers: [ExploreStore, UserLocation, Trip, provideIcons({ lucideLanguages })],
  templateUrl: './explore-page.html',
  styleUrl: './explore-page.css',
  host: { '(document:keydown.escape)': 'back()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExplorePage {
  protected readonly store = inject(ExploreStore);
  protected readonly saved = inject(SavedCompanies);
  protected readonly trip = inject(Trip);
  protected readonly i18n = inject(I18n);

  protected readonly streetSpots = signal<StreetSpots | null>(null);
  protected readonly walking = signal(false);
  protected readonly selected = computed(() =>
    this.store.companies().find((c) => c.slug === this.store.selectedSlug()),
  );
  protected readonly mapStatus = signal<MapStatus>('loading');
  /** Whether the card shows the whole list or only its heading. */
  protected readonly listOpen = signal(window.innerWidth >= 1024);
  protected readonly view = signal(0);
  private readonly url = toSignal(
    inject(Router).events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: inject(Router).currentNavigation()?.finalUrl?.toString() ?? inject(Router).url },
  );
  protected readonly landing = computed(() => !this.url().startsWith('/map'));
  protected readonly tourView = computed(() => (this.landing() ? LANDING_VIEWS[this.view()] : null));
  protected readonly driving = computed(() => this.trip.phase() !== 'off');
  protected readonly sheetOpen = computed(
    () => this.listOpen() || !!this.store.selectedSlug() || this.driving(),
  );

  constructor() {
    effect(() => {
      if (!this.landing()) return;
      untracked(() => {
        this.view.set(0);
        this.walking.set(false);
        this.trip.end();
        this.store.select(null);
        this.store.clearFilters();
        this.store.savedOnly.set(false);
      });
    });
  }

  protected select(slug: string | null): void {
    if (this.driving()) return;
    this.store.select(slug);
  }

  protected go(): void {
    const company = this.selected();
    if (company) this.trip.begin(company);
  }

  protected back(): void {
    if (this.walking()) this.walking.set(false);
    else if (this.driving()) this.trip.end();
    else this.store.select(null);
  }
}
