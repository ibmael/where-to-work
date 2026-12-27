import { isInside } from './company-building';

describe('isInside', () => {
  const lShape: [number, number][] = [
    [0, 0],
    [4, 0],
    [4, 2],
    [2, 2],
    [2, 4],
    [0, 4],
    [0, 0],
  ];
  it('tells a building from the yard beside it', () => {
    expect(isInside([1, 3], lShape)).toBe(true);
    expect(isInside([3, 3], lShape)).toBe(false);
  });
});
