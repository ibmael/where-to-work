import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch, lucideX } from '@ng-icons/lucide';
import { I18n } from '../../../core/i18n';

const TYPING_PAUSE_MS = 250;

@Component({
  selector: 'wtw-search-box',
  imports: [NgIcon],
  providers: [provideIcons({ lucideSearch, lucideX })],
  template: `
    <label
      class="flex h-13 items-center gap-3 rounded-2xl bg-surface px-4 ring-1 ring-line transition-shadow focus-within:ring-2 focus-within:ring-accent"
    >
      <ng-icon name="lucideSearch" class="shrink-0 text-lg text-muted" aria-hidden="true" />
      <input
        #box
        type="text"
        role="searchbox"
        maxlength="100"
        autocomplete="off"
        class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
        [value]="text()"
        [placeholder]="i18n.t().search"
        [attr.aria-label]="i18n.t().search"
        (input)="type(box.value)"
      />
      @if (text()) {
        <button
          type="button"
          class="grid size-8 place-items-center text-muted hover:text-ink"
          [attr.aria-label]="i18n.t().clearSearch"
          (click)="clear(); box.focus()"
        >
          <ng-icon name="lucideX" />
        </button>
      }
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchBox {
  protected readonly i18n = inject(I18n);
  readonly value = input.required<string>();
  readonly valueChange = output<string>();
  protected readonly text = linkedSignal(() => this.value());
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected type(text: string): void {
    this.text.set(text);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.valueChange.emit(text.trim()), TYPING_PAUSE_MS);
  }

  protected clear(): void {
    clearTimeout(this.timer);
    this.text.set('');
    this.valueChange.emit('');
  }
}
