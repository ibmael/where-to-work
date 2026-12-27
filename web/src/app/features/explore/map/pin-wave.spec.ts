import { LEVEL, levelAt, waveDelay } from './pin-wave';

describe('pin wave', () => {
  it('waits for its delay, then reaches exactly the target', () => {
    expect(levelAt(LEVEL.hidden, LEVEL.shown, 300, 299)).toBe(0);
    expect(levelAt(LEVEL.hidden, LEVEL.shown, 300, 500)).toBeGreaterThan(0);
    expect(levelAt(LEVEL.hidden, LEVEL.shown, 300, 5000)).toBe(1);
    expect(levelAt(LEVEL.focused, LEVEL.hidden, 0, Infinity)).toBe(0);
  });

  it('reaches far pins later, up to a limit', () => {
    const near = waveDelay([46.7, 24.6], [46.71, 24.61]);
    const far = waveDelay([46.7, 24.6], [46.75, 24.7]);
    expect(near).toBeLessThan(far);
    expect(waveDelay([0, 0], [90, 90])).toBe(1500);
  });
});
