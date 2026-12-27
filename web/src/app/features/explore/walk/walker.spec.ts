import { EYE, Stance, moveForKey, step } from './walker';

const start: Stance = { at: [46.67, 24.7], heading: 90, pitch: 0, eye: 10 };

describe('step', () => {
  it('walks in the direction the visitor faces', () => {
    const { at } = step(start, new Set(['forward']), 1);
    expect(at[0]).toBeGreaterThan(46.67);
    expect(at[1]).toBeCloseTo(24.7, 8);
  });

  it('turns through north without leaving 0 to 360', () => {
    const { heading } = step({ ...start, heading: 1 }, new Set(['left']), 1);
    expect(heading).toBeGreaterThan(300);
    expect(heading).toBeLessThan(360);
  });

  it('never goes below eye level', () => {
    expect(step(start, new Set(['down']), 60).eye).toBe(EYE.lowest);
  });

  it('stands still when opposite keys are held', () => {
    expect(step(start, new Set(['forward', 'back']), 1).at).toEqual(start.at);
  });
});

it('maps keys by position', () => {
  expect(moveForKey('KeyW')).toBe('forward');
  expect(moveForKey('Space')).toBeUndefined();
});
