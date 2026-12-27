import type { Position } from '../trip/line';

export type Move = 'forward' | 'back' | 'left' | 'right' | 'up' | 'down';

export interface Stance {
  readonly at: Position;
  /** Degrees from north. */
  readonly heading: number;
  readonly pitch: number;
  /** Metres between the ground and the eyes. */
  readonly eye: number;
}

export const EYE = { lowest: 1.7, start: 2.4, highest: 260 };
const TURN_PER_S = 55;
const M_PER_LAT = 111_320;

/** Faster from higher up, because the city then seems to pass more slowly. */
const speedAt = (eye: number) => 7 + eye * 0.7;

/** Where the visitor stands after some seconds of holding these moves. */
export function step(from: Stance, moves: ReadonlySet<Move>, seconds: number): Stance {
  const on = (positive: Move, negative: Move) => Number(moves.has(positive)) - Number(moves.has(negative));
  const heading = (from.heading + on('right', 'left') * TURN_PER_S * seconds + 360) % 360;
  const eye = clamp(from.eye * Math.exp(on('up', 'down') * 1.1 * seconds), EYE.lowest, EYE.highest);
  const metres = on('forward', 'back') * speedAt(eye) * seconds;
  const angle = (heading * Math.PI) / 180;
  const [lng, lat] = from.at;
  return {
    ...from,
    heading,
    eye,
    at: metres
      ? [
          lng + (metres * Math.sin(angle)) / (M_PER_LAT * Math.cos((lat * Math.PI) / 180)),
          lat + (metres * Math.cos(angle)) / M_PER_LAT,
        ]
      : from.at,
  };
}

export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

const KEYS: Readonly<Record<string, Move>> = {
  ArrowUp: 'forward',
  KeyW: 'forward',
  ArrowDown: 'back',
  KeyS: 'back',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyE: 'up',
  PageUp: 'up',
  KeyQ: 'down',
  PageDown: 'down',
};
/** By key position, so it also works with an Arabic keyboard. */
export const moveForKey = (code: string): Move | undefined => KEYS[code];
