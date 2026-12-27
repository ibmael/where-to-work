import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { APP_ENV } from '../../../core/app-env';
import { Line, Position, toLine } from './line';

export interface Step {
  /** Metres from the start of the route to this manoeuvre. */
  readonly at: number;
  readonly type: string;
  readonly modifier: string;
  readonly road: string;
}

export interface Route {
  readonly line: Line;
  readonly seconds: number;
  readonly steps: readonly Step[];
}

interface OsrmAnswer {
  readonly routes: readonly {
    readonly duration: number;
    readonly distance: number;
    readonly geometry: { readonly coordinates: readonly Position[] };
    readonly legs: readonly {
      readonly steps: readonly {
        readonly distance: number;
        readonly name: string;
        readonly maneuver: { readonly type: string; readonly modifier?: string };
      }[];
    }[];
  }[];
}

/** Driving routes from an OSRM server. Both ends of the trip are sent to it. */
@Injectable({ providedIn: 'root' })
export class RouteApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(APP_ENV).routingUrl;

  drive(from: Position, to: Position): Observable<Route> {
    const ends = [from, to].map(([lng, lat]) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(';');
    return this.http
      .get<OsrmAnswer>(`${this.base}/route/v1/driving/${ends}`, {
        params: { overview: 'full', geometries: 'geojson', steps: true },
      })
      .pipe(map(toRoute));
  }
}

export function toRoute({ routes: [route] }: OsrmAnswer): Route {
  const line = toLine(route.geometry.coordinates);
  // The server measures a little differently, so its steps are fitted to our line.
  const scale = route.distance ? line.length / route.distance : 1;
  let at = 0;
  const steps = route.legs
    .flatMap((leg) => leg.steps)
    .map(({ distance, name, maneuver }) => {
      const step = { at: at * scale, type: maneuver.type, modifier: maneuver.modifier ?? '', road: name };
      at += distance;
      return step;
    });
  return { line, seconds: route.duration, steps };
}
