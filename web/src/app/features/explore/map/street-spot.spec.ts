import { distanceBetween } from '../trip/line';
import { Street, findStreetSpots } from './street-spot';

const company = [46.67, 24.7] as const;
/** A street running east to west, some metres north of the company. */
const street = (metres: number, main: boolean): Street => {
  const lat = 24.7 + metres / 111_320;
  return {
    points: [
      [46.66, lat],
      [46.68, lat],
    ],
    main,
  };
};

describe('findStreetSpots', () => {
  it('prefers a main street close by and looks at the company', () => {
    const spot = findStreetSpots([street(20, false), street(120, true)], company)!.photos;
    expect(spot.at[1]).toBeCloseTo(24.7 + 120 / 111_320, 6);
    expect(spot.at[0]).toBeCloseTo(46.67, 5);
    expect(spot.heading).toBeCloseTo(180, 0);
  });

  it('uses the side street when the main street is far away', () => {
    const spot = findStreetSpots([street(20, false), street(600, true)], company)!.photos;
    expect(spot.at[1]).toBeCloseTo(24.7 + 20 / 111_320, 6);
  });

  it('starts a walk on the closest street, back from the company', () => {
    const { at, heading } = findStreetSpots([street(20, false), street(120, true)], company)!.walk;
    expect(at[1]).toBeCloseTo(24.7 + 20 / 111_320, 6);
    expect(distanceBetween(at, company)).toBeGreaterThan(40);
    expect(heading).toBeGreaterThan(90);
    expect(heading).toBeLessThan(180);
  });

  it('finds nothing without streets', () => {
    expect(findStreetSpots([], company)).toBeNull();
  });
});
