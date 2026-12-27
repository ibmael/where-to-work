import { Line, Position, bearingTo, distanceBetween, locateOn, pointAt, toLine } from '../trip/line';
import type { EngineMap } from './map-engine';

/** A place on a street to stand and look at a company. */
export interface StreetSpot {
  readonly at: Position;
  readonly heading: number;
}

export interface Street {
  readonly points: readonly Position[];
  readonly main: boolean;
}

/** Google has photographed few side streets here, so a main street this close is the better place to stand. */
const MAIN_STREET_REACH_M = 250;
const STEP_BACK_M = 45;
const MAIN = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
const DRIVABLE = new Set([...MAIN, 'minor', 'service']);

export interface StreetSpots {
  /** Most likely to have street photos. */
  readonly photos: StreetSpot;
  /** On the closest street, a little way along it, so that the building fits in view. */
  readonly walk: StreetSpot;
}

export function findStreetSpots(streets: readonly Street[], company: Position): StreetSpots | null {
  const near = { main: Infinity, any: Infinity };
  let main: Position | null = null;
  let any: { line: Line; along: number } | null = null;
  for (const { points, main: isMain } of streets) {
    const line = toLine(points);
    const { along, offset } = locateOn(line, company);
    if (offset < near.any) [near.any, any] = [offset, { line, along }];
    if (isMain && offset < near.main) [near.main, main] = [offset, pointAt(line, along)];
  }
  if (!any) return null;
  const { line, along } = any;
  const back = along >= STEP_BACK_M ? along - STEP_BACK_M : Math.min(line.length, along + STEP_BACK_M);
  const start = pointAt(line, back);
  const [toDoor, toCompany] = [bearingTo(start, pointAt(line, along)), bearingTo(start, company)];
  const between = ((toCompany - toDoor + 540) % 360) - 180;
  const facing = (at: Position) => ({
    at,
    heading: distanceBetween(at, company) < 1 ? 0 : bearingTo(at, company),
  });
  return {
    photos: facing(main && near.main <= MAIN_STREET_REACH_M ? main : pointAt(line, along)),
    // Half towards the company and half along the street, so that a wall does not fill the view.
    walk: { at: start, heading: (toDoor + between / 2 + 360) % 360 },
  };
}

/** Streets in the map tiles that are loaded now. */
export function loadedStreets(map: EngineMap): Street[] {
  return map
    .querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' })
    .filter(({ properties }) => DRIVABLE.has(properties['class']))
    .flatMap(({ geometry, properties }) => {
      const lines: readonly (readonly number[][])[] =
        geometry.type === 'LineString'
          ? [geometry.coordinates]
          : geometry.type === 'MultiLineString'
            ? geometry.coordinates
            : [];
      return lines.map((points) => ({
        points: points as unknown as Position[],
        main: MAIN.has(properties['class']),
      }));
    });
}
