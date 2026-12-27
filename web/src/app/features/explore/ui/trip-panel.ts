import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  output,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowUp,
  lucideCornerUpLeft,
  lucideCornerUpRight,
  lucideFlag,
  lucideLocateFixed,
  lucideNavigation,
  lucideRotateCcw,
  lucideUndo2,
} from '@ng-icons/lucide';
import { I18n } from '../../../core/i18n';
import {
  StepIcon,
  describeStep,
  formatDistance,
  formatDuration,
  googleMapsUrl,
  stepIcon,
} from '../trip/directions';
import { Trip } from '../trip/trip';

const ICONS: Readonly<Record<StepIcon, string>> = {
  left: 'lucideCornerUpLeft',
  right: 'lucideCornerUpRight',
  back: 'lucideUndo2',
  straight: 'lucideArrowUp',
  round: 'lucideRotateCcw',
  flag: 'lucideFlag',
};

/** The way to a company: asking for the position, the route, then live tracking. */
@Component({
  selector: 'wtw-trip-panel',
  imports: [NgIcon],
  providers: [
    provideIcons({
      lucideArrowUp,
      lucideCornerUpLeft,
      lucideCornerUpRight,
      lucideFlag,
      lucideLocateFixed,
      lucideNavigation,
      lucideRotateCcw,
      lucideUndo2,
    }),
  ],
  templateUrl: './trip-panel.html',
  styles: `
    :host {
      display: block;
      overflow-y: auto;
    }
    .turn {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1.25rem;
      padding: 1rem 1.25rem;
      border-radius: 1.25rem;
      color: white;
      background: var(--color-route);
    }
    .waiting {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-height: 3rem;
    }
    .waiting::before {
      content: '';
      width: 0.8rem;
      height: 0.8rem;
      border-radius: 50%;
      background: var(--color-route);
      animation: pulse 1.6s ease-out infinite;
    }
    @keyframes pulse {
      from {
        box-shadow: 0 0 0 0 rgb(23 105 224 / 0.5);
      }
      to {
        box-shadow: 0 0 0 0.9rem rgb(23 105 224 / 0);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripPanel {
  protected readonly trip = inject(Trip);
  protected readonly i18n = inject(I18n);
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  readonly ended = output<void>();

  protected readonly isLive = computed(() => this.trip.location.fix()?.source === 'device');
  protected readonly blocked = computed(() => {
    const status = this.trip.location.status();
    const t = this.i18n.t();
    return status === 'denied' ? t.denied : status === 'unavailable' ? t.unavailable : '';
  });
  protected readonly distance = computed(() => formatDistance(this.trip.metresLeft(), this.i18n.lang()));
  protected readonly duration = computed(() => formatDuration(this.trip.secondsLeft(), this.i18n.lang()));
  protected readonly arrival = computed(() =>
    new Date(Date.now() + this.trip.secondsLeft() * 1000).toLocaleTimeString(
      this.i18n.lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en',
      { hour: 'numeric', minute: '2-digit' },
    ),
  );
  protected readonly step = computed(() => {
    const step = this.trip.nextStep();
    const lang = this.i18n.lang();
    return (
      step && {
        icon: ICONS[stepIcon(step)],
        text: describeStep(step, lang),
        distance: formatDistance(step.metres, lang),
      }
    );
  });
  protected readonly googleUrl = computed(() => googleMapsUrl(this.trip.destination()!));

  constructor() {
    afterNextRender(() => this.heading().nativeElement.focus({ preventScroll: true }));
  }
}
