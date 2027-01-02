import { describe, expect, it } from 'vitest';

import { mondayOf, monthAfter, monthBefore, weekdayOf, weeksOf } from './calendar';

/** The days of each week by their numbers, «.» for one of another month. */
const drawn = (month: string) =>
  weeksOf(month).map(({ days }) => days.map((day) => day?.slice(-2) ?? '.').join(' '));

describe('the weeks of a month', () => {
  it('begin on Monday, and a day of another month has an empty place', () => {
    // 1 December 2026 is a Tuesday.
    expect(drawn('2026-12')).toEqual([
      '. 01 02 03 04 05 06',
      '07 08 09 10 11 12 13',
      '14 15 16 17 18 19 20',
      '21 22 23 24 25 26 27',
      '28 29 30 31 . . .',
    ]);
  });

  it('are six when it begins on a Sunday, and four in a February that begins on a Monday', () => {
    expect(drawn('2026-11')).toHaveLength(6);
    expect(drawn('2026-11').at(0)).toBe('. . . . . . 01');
    expect(drawn('2026-11').at(-1)).toBe('30 . . . . . .');
    expect(drawn('2027-02')).toHaveLength(4);
  });

  it('have the 29th of a leap year', () => {
    expect(drawn('2028-02').at(-1)).toBe('28 29 . . . . .');
  });

  it('are named by their Monday, of the month before too', () => {
    expect(weeksOf('2027-01').map(({ monday }) => monday)).toEqual([
      '2026-12-28',
      '2027-01-04',
      '2027-01-11',
      '2027-01-18',
      '2027-01-25',
    ]);
  });
});

it('the months go on over a year, from a long one to a short one too', () => {
  expect(monthBefore('2026-01')).toBe('2025-12');
  expect(monthAfter('2026-12')).toBe('2027-01');
  expect(monthAfter('2027-01')).toBe('2027-02');
  expect(monthBefore('2027-03')).toBe('2027-02');
});

it('a day is in the week of its Monday', () => {
  expect(weekdayOf('2026-12-07')).toBe(0);
  expect(weekdayOf('2026-12-13')).toBe(6);
  expect(mondayOf('2026-12-07')).toBe('2026-12-07');
  expect(mondayOf('2026-12-13')).toBe('2026-12-07');
  expect(mondayOf('2027-01-02')).toBe('2026-12-28');
});
