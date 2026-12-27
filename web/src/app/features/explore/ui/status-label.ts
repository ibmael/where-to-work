import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18n } from '../../../core/i18n';
import type { SavedStatus } from '../data/saved-companies';

export const STATUS_COLOR: Readonly<Record<SavedStatus, string>> = {
  interested: '#56665e',
  applied: '#1558b8',
  interview: '#8f5600',
  offer: '#0b6b4c',
  rejected: '#a8322b',
};

/** How far an application is, in its own colour. */
@Component({
  selector: 'wtw-status-label',
  template: `{{ i18n.t()[status()] }}`,
  host: { '[style.--status]': 'color[status()]' },
  styles: `
    :host {
      display: inline-block;
      padding: 0.1rem 0.6rem;
      border-radius: 1rem;
      font-size: 0.75rem;
      font-weight: 500;
      color: var(--status);
      background: color-mix(in srgb, var(--status) 12%, white);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusLabel {
  protected readonly i18n = inject(I18n);
  protected readonly color = STATUS_COLOR;
  readonly status = input.required<SavedStatus>();
}
