import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowLeft } from '@ng-icons/lucide';
import { I18n } from '../../../core/i18n';
import { sectorLook } from '../data/sectors';
import { Category } from '../data/company.models';

/** A row of filters for sectors. Choosing one swaps the row for the categories inside it. */
@Component({
  selector: 'wtw-category-switches',
  imports: [NgIcon],
  providers: [provideIcons({ lucideArrowLeft })],
  template: `
    <div role="group" class="strip flex gap-2 overflow-x-auto" [attr.aria-label]="i18n.t().categories">
      @if (sector(); as sector) {
        <button
          type="button"
          class="switch"
          [attr.aria-label]="i18n.t().allSectors"
          (click)="activeChange.emit('')"
        >
          <ng-icon name="lucideArrowLeft" class="flip-rtl text-lg text-muted" aria-hidden="true" />
        </button>
      }
      @for (item of items(); track item.slug; let i = $index) {
        <button
          type="button"
          class="switch arriving"
          [style.animation-delay.ms]="i * 45"
          [class.is-on]="active() === item.slug"
          [attr.aria-pressed]="active() === item.slug"
          (click)="choose(item.slug)"
        >
          @if (!sector()) {
            <span class="dot" [style.background]="item.color" aria-hidden="true"></span>
          }
          {{ item.label }}
          <span class="text-xs tabular-nums opacity-65">{{ item.count }}</span>
        </button>
      }
    </div>
  `,
  styles: `
    .strip {
      padding-block: 0.25rem;
      scrollbar-width: none;
    }
    .switch {
      display: flex;
      flex: none;
      align-items: center;
      gap: 0.45rem;
      height: 2.5rem;
      padding-inline: 0.9rem;
      border-radius: 0.9rem;
      background: var(--color-surface);
      box-shadow: 0 1px 3px rgb(19 33 27 / 0.18);
      font-size: 0.875rem;
      white-space: nowrap;
      transition:
        background 0.25s,
        color 0.25s;
    }
    .switch:hover {
      background: var(--color-line);
    }
    /* Opening a sector brings in its categories one after another. */
    .arriving {
      animation: arrive 0.5s var(--ease-settle) backwards;
    }
    @keyframes arrive {
      from {
        opacity: 0;
        translate: calc(var(--dir) * 1.25rem) 0;
      }
    }
    .switch:focus-visible {
      outline-offset: -2px;
    }
    .dot {
      width: 0.55rem;
      height: 0.55rem;
      border-radius: 50%;
    }
    .is-on,
    .is-on:hover {
      color: white;
      background: var(--color-ink);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategorySwitches {
  protected readonly i18n = inject(I18n);
  readonly categories = input.required<readonly Category[]>();
  readonly active = input.required<string>();
  readonly activeChange = output<string>();

  /** The open sector: the active one, or the one that holds the active category. */
  protected readonly sector = computed(() => {
    const active = this.categories().find((c) => c.slug === this.active());
    return active?.parentSlug ? this.categories().find((c) => c.slug === active.parentSlug) : active;
  });

  protected readonly items = computed(() => {
    const sector = this.sector();
    const shown = this.categories().filter((c) => c.parentSlug === (sector?.slug ?? null));
    return (sector ? [sector, ...shown] : shown).map((c) => ({
      slug: c.slug,
      label: this.i18n.pick(c.name),
      count: c.companyCount,
      color: sectorLook(c.slug).color,
    }));
  });

  /** Choosing the active category again widens the filter by one step. */
  protected choose(slug: string): void {
    const sector = this.sector()?.slug ?? '';
    this.activeChange.emit(slug !== this.active() ? slug : slug === sector ? '' : sector);
  }
}
