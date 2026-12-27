/** How visible a company's pin is. Values between these are reached only while it changes. */
export const LEVEL = { hidden: 0, shown: 1, focused: 2 } as const;

export type LngLat = readonly [lng: number, lat: number];

const FADE_MS = 520;
const MS_PER_DEGREE = 9000;
const MAX_DELAY_MS = 1500;

/** The further a pin is from where the change began, the later it reacts. */
export function waveDelay(from: LngLat, to: LngLat): number {
  return Math.min(MAX_DELAY_MS, Math.hypot(to[0] - from[0], to[1] - from[1]) * MS_PER_DEGREE);
}

export function levelAt(from: number, target: number, delay: number, elapsed: number): number {
  const progress = Math.min(1, Math.max(0, (elapsed - delay) / FADE_MS));
  return from + (target - from) * (1 - (1 - progress) ** 3);
}
