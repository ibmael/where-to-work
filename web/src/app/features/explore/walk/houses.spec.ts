import type { BuildingFeature } from 'three-map-terrain';
import { GLASS, areaOf, finish } from './houses';

/** A square building in Riyadh with sides of this many metres. */
const square = (metres: number, height?: number): BuildingFeature => {
  const [x, y] = [metres / (111_320 * Math.cos((24.7 * Math.PI) / 180)), metres / 111_320];
  const at = (i: number, j: number): [number, number] => [46.67 + i * x, 24.7 + j * y];
  const ring = [at(0, 0), at(1, 0), at(1, 1), at(0, 1), at(0, 0)];
  return { geometry: { type: 'Polygon', coordinates: [ring] }, height, properties: {} };
};

describe('finish', () => {
  it('keeps a height that the data has', () => {
    expect(finish(square(40, 180))).toMatchObject({ height: 180, color: GLASS });
  });

  it('gives a villa two or three floors, the same ones every time', () => {
    const villa = finish(square(20));
    expect(villa.height).toBeGreaterThan(7);
    expect(villa.height).toBeLessThan(12);
    expect(finish(square(20))).toEqual(villa);
  });
});

it('measures an outline in square metres', () => {
  const { geometry } = square(20);
  expect(areaOf(geometry.coordinates[0] as [number, number][])).toBeCloseTo(400, 0);
});
