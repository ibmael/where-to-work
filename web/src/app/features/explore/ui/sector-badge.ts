import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { SECTOR_ICONS, SectorLook } from '../data/sectors';

/** A sector's icon on a tint of its colour. */
@Component({
  selector: 'wtw-sector-badge',
  imports: [NgIcon],
  providers: [provideIcons(SECTOR_ICONS)],
  template: `<ng-icon [name]="look().icon" />`,
  host: { 'aria-hidden': 'true', '[style.--sector]': 'look().color' },
  styles: `
    :host {
      display: grid;
      flex: none;
      place-items: center;
      width: 2.75rem;
      height: 2.75rem;
      border-radius: 0.9rem;
      font-size: 1.2rem;
      color: var(--sector);
      background: color-mix(in srgb, var(--sector) 11%, white);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectorBadge {
  readonly look = input.required<SectorLook>();
}
