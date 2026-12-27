import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'wtw-state-message',
  template: `
    <div class="px-5 py-8" role="status">
      <p class="text-lg font-medium">{{ heading() }}</p>
      <p class="mt-1 text-sm leading-relaxed text-muted">{{ body() }}</p>
      <button type="button" class="button button-main mt-4" (click)="action.emit()">
        {{ actionLabel() }}
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StateMessage {
  readonly heading = input.required<string>();
  readonly body = input('');
  readonly actionLabel = input.required<string>();
  readonly action = output<void>();
}
