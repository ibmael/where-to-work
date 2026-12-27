import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideChevronsDown,
  lucideChevronsUp,
  lucideMapPin,
  lucideRotateCcw,
  lucideRotateCw,
  lucideX,
} from '@ng-icons/lucide';
import { I18n } from '../../../core/i18n';
import { prefersReducedMotion } from '../../../core/motion';
import type { CompanyPoint } from '../data/company.models';
import type { StreetSpot } from '../map/street-spot';
import { googleEarthUrl } from '../trip/directions';
import { StateMessage } from '../ui/state-message';
import { ScreenPoint, WalkScene } from './walk-scene';
import { Move, moveForKey } from './walker';

/** Walks through the streets in front of a company. */
@Component({
  selector: 'wtw-street-walk',
  imports: [NgIcon, StateMessage],
  providers: [
    provideIcons({
      lucideArrowDown,
      lucideArrowUp,
      lucideChevronsDown,
      lucideChevronsUp,
      lucideMapPin,
      lucideRotateCcw,
      lucideRotateCw,
      lucideX,
    }),
  ],
  templateUrl: './street-walk.html',
  styleUrl: './street-walk.css',
  host: {
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-label]': 'i18n.t().walk',
    '(document:keydown)': 'press($event)',
    '(document:keyup)': 'release($event)',
    '(window:blur)': 'stop()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StreetWalk {
  protected readonly i18n = inject(I18n);
  private readonly city = viewChild.required<ElementRef<HTMLElement>>('city');
  private readonly credits = viewChild.required<ElementRef<HTMLElement>>('credits');
  private readonly sign = viewChild.required<ElementRef<HTMLElement>>('sign');
  private readonly exit = viewChild.required<ElementRef<HTMLElement>>('exit');

  readonly company = input.required<CompanyPoint>();
  readonly spot = input<StreetSpot | null>(null);
  readonly closed = output<void>();

  protected readonly status = signal<'loading' | 'ready' | 'failed'>('loading');
  protected readonly googleEarthUrl = googleEarthUrl;
  protected readonly pad: readonly {
    move: Move;
    icon: string;
    text: 'walkForward' | 'walkBack' | 'turnLeft' | 'turnRight' | 'goUp' | 'goDown';
  }[] = [
    { move: 'left', icon: 'lucideRotateCcw', text: 'turnLeft' },
    { move: 'forward', icon: 'lucideArrowUp', text: 'walkForward' },
    { move: 'right', icon: 'lucideRotateCw', text: 'turnRight' },
    { move: 'down', icon: 'lucideChevronsDown', text: 'goDown' },
    { move: 'back', icon: 'lucideArrowDown', text: 'walkBack' },
    { move: 'up', icon: 'lucideChevronsUp', text: 'goUp' },
  ];
  protected scene: WalkScene | null = null;
  private destroyed = false;
  private grabbed: { id: number; x: number; y: number } | null = null;

  constructor() {
    const opener = inject(DOCUMENT).activeElement as HTMLElement | null;
    afterNextRender(() => {
      this.exit().nativeElement.focus();
      void this.start();
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.scene?.destroy();
      // The page behind can only take the focus again once this is gone.
      setTimeout(() => opener?.focus());
    });
  }

  protected async start(): Promise<void> {
    this.status.set('loading');
    this.scene?.destroy();
    this.scene = null;
    try {
      const { longitude, latitude } = this.company();
      this.scene = new WalkScene(
        this.city().nativeElement,
        this.spot() ?? { at: [longitude, latitude - 0.0005], heading: 0 },
        [longitude, latitude],
        prefersReducedMotion(),
        (point) => this.placeSign(point),
      );
      await this.scene.load();
      if (this.destroyed) return;
      this.credits().nativeElement.textContent = this.scene.credits;
      this.status.set('ready');
    } catch (error) {
      console.error('The walk could not start:', error);
      if (!this.destroyed) this.status.set('failed');
    }
  }

  protected press(event: KeyboardEvent): void {
    const move = moveForKey(event.code);
    if (!move || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    this.scene?.moves.add(move);
  }

  protected release(event: KeyboardEvent): void {
    const move = moveForKey(event.code);
    if (move) this.scene?.moves.delete(move);
  }

  protected stop(): void {
    this.scene?.moves.clear();
  }

  protected grab(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.grabbed = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  protected drag(event: PointerEvent): void {
    if (this.grabbed?.id !== event.pointerId) return;
    this.scene?.look(event.clientX - this.grabbed.x, event.clientY - this.grabbed.y);
    this.grabbed = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  protected letGo(): void {
    this.grabbed = null;
  }

  /** Runs on every frame, so it writes to the element and not to Angular state. */
  private placeSign(point: ScreenPoint | null): void {
    const { style } = this.sign().nativeElement;
    style.visibility = point ? 'visible' : 'hidden';
    if (point) style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -100%)`;
  }
}
