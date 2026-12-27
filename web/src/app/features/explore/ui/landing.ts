import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLocateFixed } from '@ng-icons/lucide';
import { I18n } from '../../../core/i18n';
import { ExploreStore } from '../data/explore-store';
import { sectorLook } from '../data/sectors';
import { UserLocation } from '../trip/user-location';
import { SearchBox } from './search-box';
import { SectorBadge } from './sector-badge';

/** The first page. Every way in from here leads to the same map that is already running behind it. */
@Component({
  selector: 'wtw-landing',
  imports: [NgIcon, SearchBox, SectorBadge],
  providers: [provideIcons({ lucideLocateFixed })],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Landing {
  protected readonly i18n = inject(I18n);
  protected readonly store = inject(ExploreStore);
  private readonly location = inject(UserLocation);
  private readonly router = inject(Router);
  readonly viewChange = output<number>();
  protected readonly current = signal(0);

  protected readonly views = computed(() => {
    const t = this.i18n.t();
    return [t.viewOlaya, t.viewKafd, t.viewKingdom];
  });
  protected readonly sectors = computed(() =>
    this.store
      .sectors()
      .map(({ slug, name, companyCount }) => ({
        slug,
        name: this.i18n.pick(name),
        count: companyCount,
        look: sectorLook(slug),
      }))
      .sort((a, b) => b.count - a.count),
  );

  protected show(index: number): void {
    this.current.set(index);
    this.viewChange.emit(index);
  }

  protected open(sector = ''): void {
    this.store.category.set(sector);
    void this.router.navigateByUrl('/map');
  }

  protected near(): void {
    this.location.start();
    this.open();
  }
}
