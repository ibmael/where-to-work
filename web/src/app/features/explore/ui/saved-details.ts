import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18n } from '../../../core/i18n';
import { NOTE_LENGTH, STATUSES, SavedCompanies, SavedCompany } from '../data/saved-companies';
import { STATUS_COLOR } from './status-label';

/** Where the visitor stands with a saved company: a step, an appointment and a note. */
@Component({
  selector: 'wtw-saved-details',
  template: `
    <fieldset>
      <legend class="text-sm text-muted">{{ i18n.t().myStatus }}</legend>
      <div class="mt-2 flex flex-wrap gap-1.5">
        @for (status of statuses; track status) {
          <label class="step" [style.--status]="colors[status]">
            <input
              type="radio"
              name="saved-status"
              class="sr-only"
              [checked]="entry().status === status"
              (change)="saved.change(entry().slug, { status })"
            />
            {{ i18n.t()[status] }}
          </label>
        }
      </div>
    </fieldset>
    <label class="mt-4 block text-sm">
      <span class="text-muted">{{ i18n.t().appointment }}</span>
      <input
        #at
        type="datetime-local"
        class="field h-11"
        [value]="entry().at"
        (change)="saved.change(entry().slug, { at: at.value })"
      />
    </label>
    <label class="mt-3 block text-sm">
      <span class="text-muted">{{ i18n.t().note }}</span>
      <textarea
        #note
        rows="2"
        dir="auto"
        class="field resize-none py-2.5"
        [maxLength]="noteLength"
        [placeholder]="i18n.t().noteExample"
        [value]="entry().note"
        (input)="saved.change(entry().slug, { note: note.value })"
      ></textarea>
    </label>
    @if (saved.notStored()) {
      <p class="mt-2 text-sm font-medium" role="alert">{{ i18n.t().notStored }}</p>
    } @else {
      <p class="mt-2 text-xs leading-relaxed text-muted">{{ i18n.t().savedHere }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 1rem;
      border-radius: 1.25rem;
      background: var(--color-raised);
    }
    .step {
      padding: 0.45rem 0.8rem;
      border-radius: 0.8rem;
      background: var(--color-surface);
      font-size: 0.85rem;
      cursor: pointer;
      transition: background 0.2s;
    }
    .step:has(:checked) {
      background: var(--status);
      color: var(--color-surface);
    }
    .step:has(:focus-visible) {
      outline: 2px solid var(--color-accent);
      outline-offset: 2px;
    }
    .field {
      display: block;
      width: 100%;
      margin-top: 0.4rem;
      padding-inline: 0.8rem;
      border-radius: 0.8rem;
      background: var(--color-surface);
      /* Phones zoom in on smaller text. */
      font-size: 1rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SavedDetails {
  protected readonly i18n = inject(I18n);
  protected readonly saved = inject(SavedCompanies);
  protected readonly statuses = STATUSES;
  protected readonly colors = STATUS_COLOR;
  protected readonly noteLength = NOTE_LENGTH;
  readonly entry = input.required<SavedCompany>();
}
