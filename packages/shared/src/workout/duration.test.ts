import { expect, it } from 'vitest';

import { durationsOf, type TimedWorkout } from './duration';
import { wholeMinutes } from './running-time';

/** A workout that began at ten and ended at a time of that day; null: nobody knows when. */
const on = (
  localDay: string,
  end: string | null,
  more: Partial<TimedWorkout> = {},
): TimedWorkout => ({
  id: localDay,
  localDay,
  startedAt: `${localDay}T10:00:00.000Z`,
  finishedAt: end === null ? null : `${localDay}T${end}.000Z`,
  pausedSec: 0,
  ...more,
});

it('is the average of those it is known of, without their pauses, and each of them by its day', () => {
  const { workouts, average } = durationsOf([
    on('2026-12-07', '10:51:00'),
    // 1 h 20 min with a pause of 20 minutes.
    on('2026-12-01', '11:20:00', { pausedSec: 1_200 }),
    on('2026-12-05', null),
    on('2026-11-30', '10:30:00'),
  ]);
  expect(workouts).toEqual([
    { id: '2026-11-30', localDay: '2026-11-30', minutes: 30 },
    { id: '2026-12-01', localDay: '2026-12-01', minutes: 60 },
    { id: '2026-12-07', localDay: '2026-12-07', minutes: 51 },
  ]);
  // (51 + 60 + 30) / 3 = 141 / 3.
  expect(average).toBe(47);
});

it('is rounded once: 40:29, 40:29 and 41:29 are 40, 40 and 41 minutes, and 41 on the average', () => {
  const { workouts, average } = durationsOf([
    on('2026-12-01', '10:40:29'),
    on('2026-12-02', '10:40:29'),
    on('2026-12-03', '10:41:29'),
  ]);
  expect(workouts.map(({ minutes }) => minutes)).toEqual([40, 40, 41]);
  // 2429 + 2429 + 2489 = 7347 s, / 3 = 2449 s = 40.816… min; of the rounded ones it would be 121 / 3 = 40.33….
  expect(average).toBeCloseTo(2449 / 60, 9);
  expect(average && wholeMinutes(average)).toBe(41);
});

it('has the workouts of one day in the order they began', () => {
  const day = '2026-12-07';
  const late = on(day, '19:00:00', { id: 'a', startedAt: `${day}T18:00:00.000Z` });
  const early = on(day, '10:30:00', { id: 'b' });
  expect(durationsOf([late, early]).workouts.map(({ id }) => id)).toEqual(['b', 'a']);
});

it('is none of no workout, and of none it is known of', () => {
  expect(durationsOf([])).toEqual({ workouts: [], average: null });
  expect(durationsOf([on('2026-12-07', null)])).toEqual({ workouts: [], average: null });
});
