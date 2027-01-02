import { describe, expect, it } from 'vitest';

import { PERIOD } from '../model/constants';
import {
  calendarYearOf,
  daysBeforePeriod,
  daysOfPeriod,
  DEFAULT_PERIOD,
  type Period,
} from './period';

const TODAY = '2026-12-08';
const inYear = (year: number | null): Period => ({ kind: PERIOD.CalendarYear, year });

describe('the days of a period, and of the same one just before it', () => {
  it.each<[string, Period, string, readonly string[], readonly string[]]>([
    // 22 days of November and 8 of December; before them 22 of October and 8 of November.
    [
      'the last 30',
      { kind: PERIOD.Month },
      TODAY,
      ['2026-11-09', TODAY],
      ['2026-10-10', '2026-11-08'],
    ],
    // From 8 December to 8 December it is 365 days, and both would be 366.
    [
      'the last 365',
      { kind: PERIOD.Year },
      TODAY,
      ['2025-12-09', TODAY],
      ['2024-12-09', '2025-12-08'],
    ],
    // With a 29 February among them they begin a day later.
    [
      'the last 365 of a leap year',
      { kind: PERIOD.Year },
      '2028-12-08',
      ['2027-12-10', '2028-12-08'],
      ['2026-12-10', '2027-12-09'],
    ],
    [
      'the calendar year it is now',
      inYear(null),
      TODAY,
      ['2026-01-01', '2026-12-31'],
      ['2025-01-01', '2025-12-31'],
    ],
    [
      'a year that was chosen',
      inYear(2025),
      TODAY,
      ['2025-01-01', '2025-12-31'],
      ['2024-01-01', '2024-12-31'],
    ],
  ])('%s', (_name, period, today, [first, last], [firstBefore, lastBefore]) => {
    expect(daysOfPeriod(period, today)).toEqual({ first, last });
    expect(daysBeforePeriod(period, today)).toEqual({ first: firstBefore, last: lastBefore });
  });

  it('all time has every day, and nothing before it', () => {
    expect(daysOfPeriod({ kind: PERIOD.AllTime }, TODAY)).toBeNull();
    expect(daysBeforePeriod({ kind: PERIOD.AllTime }, TODAY)).toBeNull();
  });
});

it('a year that was not chosen is the one it is now, in the next year too', () => {
  expect(calendarYearOf(inYear(null), '2026-12-31')).toBe(2026);
  expect(calendarYearOf(inYear(null), '2027-01-01')).toBe(2027);
  expect(calendarYearOf(inYear(2025), '2027-01-01')).toBe(2025);
  expect(calendarYearOf(DEFAULT_PERIOD, TODAY)).toBe(2026);
});
