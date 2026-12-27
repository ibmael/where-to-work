import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideBookmark,
  lucideBookmarkCheck,
  lucideCamera,
  lucideFootprints,
  lucideGlobe,
  lucideMapPin,
  lucideNavigation,
  lucidePhone,
} from '@ng-icons/lucide';
import { I18n } from '../../../core/i18n';
import { ExploreStore } from '../data/explore-store';
import { SavedCompanies } from '../data/saved-companies';
import type { StreetSpot } from '../map/street-spot';
import { googleMapsUrl, streetViewUrl } from '../trip/directions';
import { sectorLook } from '../data/sectors';
import { SIZE_RANGE } from '../data/company.models';
import { SavedDetails } from './saved-details';
import { StateMessage } from './state-message';

@Component({
  selector: 'wtw-company-panel',
  imports: [NgIcon, SavedDetails, StateMessage],
  providers: [
    provideIcons({
      lucideArrowLeft,
      lucideBookmark,
      lucideBookmarkCheck,
      lucideCamera,
      lucideFootprints,
      lucideGlobe,
      lucideMapPin,
      lucideNavigation,
      lucidePhone,
    }),
  ],
  templateUrl: './company-panel.html',
  styleUrl: './company-panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyPanel {
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected readonly store = inject(ExploreStore);
  protected readonly saved = inject(SavedCompanies);
  protected readonly i18n = inject(I18n);

  /** Where to stand to see the company. Until it is known, the company's own position is used. */
  readonly streetSpot = input<StreetSpot | null>(null);
  readonly closed = output<void>();
  readonly directions = output<void>();
  readonly walk = output<void>();

  protected readonly company = computed(() =>
    this.store.details.hasValue() ? this.store.details.value() : null,
  );
  protected readonly name = computed(() => {
    const slug = this.store.selectedSlug();
    const known = this.company() ?? this.store.companies().find((c) => c.slug === slug);
    return known ? this.i18n.pick(known.name) : '';
  });
  protected readonly look = computed(
    () => this.store.looks().get(this.company()?.category.slug ?? '') ?? sectorLook(''),
  );
  protected readonly googleMapsUrl = googleMapsUrl;
  protected readonly streetUrl = computed(() => {
    const [spot, company] = [this.streetSpot(), this.company()];
    if (spot) return streetViewUrl(spot.at, spot.heading);
    return company ? streetViewUrl([company.longitude, company.latitude], 0) : null;
  });
  protected readonly size = computed(() => {
    const size = this.company()?.size;
    return size ? SIZE_RANGE[size] : null;
  });
  protected readonly links = computed(() => {
    const company = this.company();
    const t = this.i18n.t();
    if (!company) return [];
    return [
      {
        label: t.website,
        href: company.websiteUrl,
        text: company.websiteUrl?.replace(/^https?:\/\/(www\.)?|\/$/g, ''),
      },
      { label: t.linkedin, href: company.linkedInUrl, text: company.linkedInUrl },
      {
        label: t.email,
        href: company.contactEmail && `mailto:${company.contactEmail}`,
        text: company.contactEmail,
      },
      {
        label: t.phone,
        href: company.contactPhone && `tel:${company.contactPhone}`,
        text: company.contactPhone,
      },
    ].filter((link) => !!link.href);
  });

  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus({ preventScroll: true }));
  }
}
