import { expect, it } from 'vitest';

import { dayAndWeekdayMessage, monthMessage } from './day-messages';
import { formatMessage } from './format';
import {
  calendarDayMessage,
  minutesMessage,
  notDoneMessage,
  ofProgramMessage,
  workoutsInMonthMessage,
} from './history-messages';

const TODAY = '2026-12-08';

it('a month by itself is named whole, with its year when it is another one', () => {
  const said = (month: string) => formatMessage('ru', monthMessage(month, TODAY));
  expect(said('2026-12')).toBe('Декабрь');
  expect(said('2026-05')).toBe('Май');
  expect(said('2025-11')).toBe('Ноябрь 2025');
});

it('a day of the calendar says its date, and today that it is today', () => {
  expect(formatMessage('ru', calendarDayMessage('2025-12-07', TODAY))).toBe('7 дек 2025');
  expect(formatMessage('ru', calendarDayMessage(TODAY, TODAY))).toBe('сегодня, 8 дек');
  expect(formatMessage('en', calendarDayMessage(TODAY, TODAY))).toBe('today, Dec 8');
  expect(formatMessage('pl', calendarDayMessage(TODAY, TODAY))).toBe('dzisiaj, 8 gru');
});

it.each([
  ['ru', '2026-12-07', '7 дек, пн'],
  ['ru', '2025-11-05', '5 ноя 2025, ср'],
  ['en', '2026-12-06', 'Dec 6, Sun'],
  ['en', '2025-11-05', 'Nov 5, 2025, Wed'],
  ['pl', '2026-12-05', '5 gru, sb'],
] as const)('%s: a day is said with its day of the week: %s', (locale, day, said) => {
  expect(formatMessage(locale, dayAndWeekdayMessage(day, TODAY))).toBe(said);
});

it.each([
  ['ru', 1, '1 тренировка за месяц'],
  ['ru', 19, '19 тренировок за месяц'],
  ['ru', 0, '0 тренировок за месяц'],
  ['en', 1, '1 workout in the month'],
  ['pl', 3, '3 treningi w miesiącu'],
] as const)('%s: counts the %i workouts of a month', (locale, count, said) => {
  expect(formatMessage(locale, workoutsInMonthMessage(count))).toBe(said);
});

it('says how long a workout took, of which program it was and what was left', () => {
  const ru = (message: Parameters<typeof formatMessage>[1]) => formatMessage('ru', message);
  expect(ru(minutesMessage(51))).toBe('51 мин');
  expect(ru(ofProgramMessage('Мой сплит'))).toBe('программа «Мой сплит»');
  const left = notDoneMessage(3);
  expect(left && ru(left)).toBe('не сделано: 3');
  expect(notDoneMessage(0)).toBeNull();
});
