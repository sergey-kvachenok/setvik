import { expect, it } from 'vitest';

import { placesByDay } from './places-by-day';

it('a workout stands at its day, and those of one day one after another before the next', () => {
  expect(
    placesByDay(['2026-02-27', '2026-02-28', '2026-02-28', '2026-03-01', '2026-03-05']),
  ).toEqual([0, 1, 1.5, 2, 6]);
});
