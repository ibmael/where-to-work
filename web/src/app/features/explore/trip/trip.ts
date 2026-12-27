import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Subscription } from 'rxjs';
import type { CompanyPoint } from '../data/company.models';
import { Position, distanceBetween, locateOn } from './line';
import { Route, RouteApi } from './route-api';
import { UserLocation } from './user-location';

/**
 * off        no trip
 * locating   waiting for the device's position
 * choosing   waiting for a start picked on the map
 * planning   waiting for a route
 * ready      the route is on the map
 * moving     following the visitor along the route
 * arrived    close to the company
 * far        too far from Riyadh to drive
 * failed     no route
 */
export type TripPhase =
  'off' | 'locating' | 'choosing' | 'planning' | 'ready' | 'moving' | 'arrived' | 'far' | 'failed';

/** The road only changes its name, or the trip has just begun. */
const NOT_A_TURN = new Set(['depart', 'new name', 'notification']);
const TOO_FAR_M = 300_000;
const ARRIVED_M = 45;
const OFF_ROUTE_M = 70;
const REPLAN_PAUSE_MS = 10_000;

/** One trip from the visitor to a company. */
@Injectable()
export class Trip {
  private readonly api = inject(RouteApi);
  readonly location = inject(UserLocation);

  readonly destination = signal<CompanyPoint | null>(null);
  readonly phase = signal<TripPhase>('off');
  readonly route = signal<Route | null>(null);
  /** False after the visitor drags the map away from their position. */
  readonly keepCentred = signal(true);

  private request?: Subscription;
  private plannedAt = 0;
  private screenLock: WakeLockSentinel | null = null;

  readonly onRoute = computed(() => {
    const [route, fix] = [this.route(), this.location.fix()];
    return route && fix ? locateOn(route.line, fix.at) : null;
  });
  readonly metresLeft = computed(() => {
    const route = this.route();
    return route ? Math.max(0, route.line.length - (this.onRoute()?.along ?? 0)) : 0;
  });
  readonly secondsLeft = computed(() => {
    const route = this.route();
    return route?.line.length ? (route.seconds * this.metresLeft()) / route.line.length : 0;
  });
  readonly nextStep = computed(() => {
    const along = this.onRoute()?.along ?? 0;
    const step = this.route()?.steps.find((s) => !NOT_A_TURN.has(s.type) && s.at > along + 8);
    return step ? { ...step, metres: step.at - along } : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.end());
    effect(() => {
      const fix = this.location.fix();
      if (fix) untracked(() => this.react());
    });
  }

  begin(destination: CompanyPoint): void {
    this.route.set(null);
    this.destination.set(destination);
    this.keepCentred.set(true);
    if (this.location.fix()) return this.plan();
    this.phase.set('locating');
    this.location.start();
  }

  /** Forgets a start chosen by hand and asks the device instead. */
  useDevice(): void {
    this.phase.set('locating');
    this.location.start();
    if (this.location.fix()) this.plan();
  }

  chooseStart(): void {
    this.request?.unsubscribe();
    this.route.set(null);
    this.phase.set('choosing');
  }

  startFrom(at: Position): void {
    this.phase.set('planning');
    this.location.choose(at);
  }

  follow(): void {
    this.keepCentred.set(true);
    this.phase.set('moving');
    this.holdScreen();
    this.react();
  }

  plan(): void {
    const [from, company] = [this.location.fix(), this.destination()];
    if (!from || !company) return;
    const to: Position = [company.longitude, company.latitude];
    if (distanceBetween(from.at, to) > TOO_FAR_M) return this.phase.set('far');

    const moving = this.phase() === 'moving';
    if (!moving) this.phase.set('planning');
    this.plannedAt = Date.now();
    this.request?.unsubscribe();
    this.request = this.api.drive(from.at, to).subscribe({
      next: (route) => {
        this.route.set(route);
        if (!moving) this.phase.set('ready');
      },
      // While moving, the old route is still better than none.
      error: () => moving || this.phase.set('failed'),
    });
  }

  end(): void {
    this.request?.unsubscribe();
    this.phase.set('off');
    this.route.set(null);
    this.destination.set(null);
    void this.screenLock?.release().catch(() => undefined);
    this.screenLock = null;
  }

  private react(): void {
    const phase = this.phase();
    const [fix, company] = [this.location.fix(), this.destination()];
    if (!fix || !company) return;
    if (phase === 'locating' || (phase === 'planning' && fix.source === 'chosen')) return this.plan();
    if (phase !== 'moving') return;

    const atDoor = distanceBetween(fix.at, [company.longitude, company.latitude]) < ARRIVED_M;
    const lost = (this.onRoute()?.offset ?? 0) > Math.max(OFF_ROUTE_M, fix.accuracy * 1.5);
    if (atDoor || (!lost && this.metresLeft() < ARRIVED_M / 2)) return this.phase.set('arrived');
    if (lost && Date.now() - this.plannedAt > REPLAN_PAUSE_MS) this.plan();
  }

  private holdScreen(): void {
    navigator.wakeLock
      ?.request('screen')
      .then((lock) => {
        if (this.phase() === 'off') void lock.release();
        else this.screenLock = lock;
      })
      .catch(() => undefined);
  }
}
