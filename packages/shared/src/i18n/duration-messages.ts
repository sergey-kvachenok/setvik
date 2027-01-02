import { PERIOD, type PeriodKind } from '../model/constants';
import { calendarYearOf, type Period } from '../workout/period';
import { wholeMinutes } from '../workout/running-time';
import type { MessageRef } from './format';
import { minutesMessage } from './history-messages';
import { MESSAGE_KEY, type MessageKey } from './keys';

// What «Прогресс» says of its period, and of how long the workouts of it took (requirements 7.1).

/** The name of a period among the others; a calendar year is its number. */
export const periodName = (
  kind: PeriodKind,
  { period, today }: { readonly period: Period; readonly today: string },
): MessageRef => {
  if (kind !== PERIOD.CalendarYear) return { key: PERIOD_NAME[kind] };
  return { key: MESSAGE_KEY.PeriodCalendarYear, params: { year: calendarYearOf(period, today) } };
};

const PERIOD_NAME: Readonly<Record<Exclude<PeriodKind, typeof PERIOD.CalendarYear>, MessageKey>> = {
  [PERIOD.Month]: MESSAGE_KEY.PeriodMonth,
  [PERIOD.Year]: MESSAGE_KEY.PeriodYear,
  [PERIOD.AllTime]: MESSAGE_KEY.PeriodAllTime,
};

const AVERAGE_OVER: Readonly<Record<PeriodKind, MessageKey>> = {
  [PERIOD.Month]: MESSAGE_KEY.DurationOverMonth,
  [PERIOD.Year]: MESSAGE_KEY.DurationOverYear,
  [PERIOD.CalendarYear]: MESSAGE_KEY.DurationOverCalendarYear,
  [PERIOD.AllTime]: MESSAGE_KEY.DurationOverAllTime,
};

/** Under the average: «в среднем за год», «в среднем за 2026 год». */
export const averageOverMessage = (period: Period, today: string): MessageRef => ({
  key: AVERAGE_OVER[period.kind],
  params: { year: calendarYearOf(period, today) },
});

const BEFORE: Readonly<Record<Exclude<PeriodKind, typeof PERIOD.AllTime>, MessageKey>> = {
  [PERIOD.Month]: MESSAGE_KEY.DurationMonthBefore,
  [PERIOD.Year]: MESSAGE_KEY.DurationYearBefore,
  [PERIOD.CalendarYear]: MESSAGE_KEY.DurationInYearBefore,
};

/**
 * What the average was in the same period just before: «год до этого было 40 мин», «в 2025 году было 40 мин», and when both are
 * shown alike, «… было столько же». `now` and `before` are exact minutes; null, and no message: there is none to compare.
 */
export const averageBeforeMessage = (
  period: Period,
  today: string,
  { now, before }: { readonly now: number | null; readonly before: number | null },
): MessageRef | null => {
  if (period.kind === PERIOD.AllTime || now === null || before === null) return null;
  const was = wholeMinutes(before);
  return {
    key: BEFORE[period.kind],
    params: {
      year: calendarYearOf(period, today) - 1,
      was: was === wholeMinutes(now) ? { key: MESSAGE_KEY.DurationSame } : minutesMessage(was),
    },
  };
};

/** What stands in the place of a graph of so many workouts; null: there are enough for a line. */
export const noGraphMessage = (workouts: number): MessageRef | null => {
  if (workouts > 1) return null;
  return { key: workouts === 0 ? MESSAGE_KEY.GraphNothing : MESSAGE_KEY.GraphOneWorkout };
};
