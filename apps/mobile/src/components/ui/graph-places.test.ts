import { expect, it } from 'vitest';

import { graphPlaces, nearestPlace } from './graph-places';

const SIZE = { width: 100, height: 130 };
/** Of the lines of the grid, from the top. */
const SHARES = [0.15, 0.5, 0.85] as const;
const of = (...values: readonly number[]) => values.map((value, at) => ({ at, value }));

it('the points stand by their time and their value, with room over the greatest and under the least', () => {
  const { places, greatestAt } = graphPlaces(
    [
      { at: 10, value: 40 },
      { at: 15, value: 60 },
      { at: 50, value: 50 },
    ],
    SIZE,
    1,
  );
  // 20 minutes and 3 on each side of them are 26 on 130: 5 a minute.
  const expected = [
    [0, 115],
    [12.5, 15],
    [100, 65],
  ] as const;
  expect(places).toHaveLength(expected.length);
  expected.forEach(([x, y], index) => {
    expect(places[index]?.x).toBeCloseTo(x, 9);
    expect(places[index]?.y).toBeCloseTo(y, 9);
  });
  expect(greatestAt).toBe(1);
});

it('the greatest is the first of equal ones', () => {
  expect(graphPlaces(of(50, 51, 40, 51), SIZE, 1).greatestAt).toBe(1);
});

it.each([
  // 20 and 3 on each side: 63 at the top and 37 at the bottom; a line is 0.15 × 26 = 3.9 from each.
  ['far apart', of(40, 60), [59.1, 50, 40.9]],
  ['alike', of(40, 40), [41, 40, 39]],
  // Without the least step they would be 47.95, 47.5 and 47.05: two of them are 48.
  ['next to each other', of(47, 48), [48.5, 47.5, 46.5]],
])(
  'the lines of the grid have values that are written differently: %s',
  (_name, points, values) => {
    const { grid } = graphPlaces(points, SIZE, 1);
    expect(grid).toHaveLength(SHARES.length);
    grid.forEach(({ share, value }, index) => {
      expect(share).toBeCloseTo(SHARES[index] ?? NaN, 9);
      expect(value).toBeCloseTo(values[index] ?? NaN, 9);
    });
  },
);

it('a finger means the point that is nearest along the line, wherever it is', () => {
  const places = [0, 10, 50].map((x) => ({ x, y: 0 }));
  expect([-20, 4, 6, 29, 31, 400].map((x) => nearestPlace(places, x))).toEqual([0, 0, 1, 1, 2, 2]);
});
