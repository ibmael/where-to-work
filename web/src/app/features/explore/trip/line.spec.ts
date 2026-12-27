import { circleAround, distanceBetween, locateOn, toLine } from './line';

describe('line', () => {
  const north = toLine([
    [46.7, 24.7],
    [46.7, 24.71],
    [46.72, 24.71],
  ]);

  it('measures in metres', () => {
    expect(distanceBetween([46.7, 24.7], [46.7, 24.71])).toBeCloseTo(1112, 0);
    expect(north.length).toBeGreaterThan(3000);
  });

  it('finds how far along the line a nearby position is', () => {
    const spot = locateOn(north, [46.7003, 24.705]);
    expect(spot.along).toBeCloseTo(556, 0);
    expect(spot.offset).toBeCloseTo(30, 0);
    expect(spot.bearing).toBeCloseTo(0);
  });

  it('stays within the ends and follows the turn', () => {
    expect(locateOn(north, [46.7, 24.6]).along).toBe(0);
    expect(locateOn(north, [46.71, 24.7101]).bearing).toBeCloseTo(90);
  });

  it('draws a circle of the asked size', () => {
    for (const point of circleAround([46.7, 24.7], 50))
      expect(distanceBetween([46.7, 24.7], point)).toBeCloseTo(50, 0);
  });
});
