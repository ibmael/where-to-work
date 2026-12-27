import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import type { Position } from './line';

export interface Fix {
  readonly at: Position;
  /** Radius in metres that the device is sure of. Zero for a start chosen by hand. */
  readonly accuracy: number;
  readonly source: 'device' | 'chosen';
}

export type LocationStatus = 'off' | 'asking' | 'on' | 'denied' | 'unavailable';

/** The visitor's position. Nothing is read until they ask, and nothing is stored. */
@Injectable()
export class UserLocation {
  readonly status = signal<LocationStatus>('off');
  readonly fix = signal<Fix | null>(null);
  private watch: number | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  start(): void {
    if (this.watch !== null) return;
    if (!('geolocation' in navigator)) return this.status.set('unavailable');
    if (this.fix()?.source === 'chosen') this.fix.set(null);
    this.status.set('asking');
    this.watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        this.status.set('on');
        this.fix.set({
          at: [coords.longitude, coords.latitude],
          accuracy: coords.accuracy,
          source: 'device',
        });
      },
      (error) => {
        // A lost signal keeps the last position. The watch goes on and recovers by itself.
        if (error.code !== error.PERMISSION_DENIED && this.fix()) return;
        this.stop();
        this.status.set(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20_000 },
    );
  }

  stop(): void {
    if (this.watch !== null) navigator.geolocation.clearWatch(this.watch);
    this.watch = null;
    this.status.set('off');
    if (this.fix()?.source === 'device') this.fix.set(null);
  }

  choose(at: Position): void {
    this.stop();
    this.fix.set({ at, accuracy: 0, source: 'chosen' });
  }
}
