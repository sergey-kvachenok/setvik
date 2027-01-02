import { describe, expect, it } from 'vitest';

import { type Locale, PERIOD } from '../model/constants';
import type { Period } from '../workout/period';
import {
  averageBeforeMessage,
  averageOverMessage,
  noGraphMessage,
  periodName,
} from './duration-messages';
import { formatMessage } from './format';

const TODAY = '2026-12-08';
const MONTH: Period = { kind: PERIOD.Month };
const YEAR: Period = { kind: PERIOD.Year };
const THIS_YEAR: Period = { kind: PERIOD.CalendarYear, year: null };
const IN_2025: Period = { kind: PERIOD.CalendarYear, year: 2025 };
const ALL: Period = { kind: PERIOD.AllTime };

it('the periods have their names, and a calendar year the number of the chosen one', () => {
  const names = (period: Period) =>
    Object.values(PERIOD).map((kind) =>
      formatMessage('ru', periodName(kind, { period, today: TODAY })),
    );
  expect(names(YEAR)).toEqual(['Месяц', 'Год', '2026', 'Всё время']);
  expect(names(IN_2025)).toEqual(['Месяц', 'Год', '2025', 'Всё время']);
});

describe('what stands under the average', () => {
  const said = (locale: Locale, period: Period, now: number | null, before: number | null) => {
    const was = averageBeforeMessage(period, TODAY, { now, before });
    return [
      formatMessage(locale, averageOverMessage(period, TODAY)),
      was && formatMessage(locale, was),
    ];
  };

  it.each<[Locale, Period, string, string]>([
    ['ru', MONTH, 'в среднем за месяц', 'месяц до этого было 40 мин'],
    ['ru', YEAR, 'в среднем за год', 'год до этого было 40 мин'],
    ['ru', THIS_YEAR, 'в среднем за 2026 год', 'в 2025 году было 40 мин'],
    ['ru', IN_2025, 'в среднем за 2025 год', 'в 2024 году было 40 мин'],
    ['en', YEAR, 'on average over the year', 'the year before, it was 40 min'],
    ['en', THIS_YEAR, 'on average in 2026', 'in 2025 it was 40 min'],
    ['pl', MONTH, 'średnia za miesiąc', 'miesiąc wcześniej było 40 min'],
    ['pl', THIS_YEAR, 'średnia za 2026 rok', 'w 2025 roku było 40 min'],
  ])('%s: %j', (locale, period, over, before) => {
    expect(said(locale, period, 48, 40)).toEqual([over, before]);
  });

  it('two averages that are shown alike are the same, and two that are not are not', () => {
    expect(said('ru', YEAR, 47.5, 48.4).at(1)).toBe('год до этого было столько же');
    expect(said('ru', THIS_YEAR, 47.5, 48.4).at(1)).toBe('в 2025 году было столько же');
    expect(said('en', YEAR, 47.5, 48.4).at(1)).toBe('the year before, it was the same');
    expect(said('ru', YEAR, 47.5, 47.4).at(1)).toBe('год до этого было 47 мин');
  });

  it('nothing is compared over all time, nor with nothing', () => {
    expect(said('ru', ALL, 48, 40)).toEqual(['в среднем за всё время', null]);
    expect(said('ru', YEAR, null, 40).at(1)).toBeNull();
    expect(said('ru', YEAR, 48, null).at(1)).toBeNull();
  });
});

it('a graph of fewer than two workouts says why there is none', () => {
  const said = (workouts: number) => {
    const why = noGraphMessage(workouts);
    return why && formatMessage('ru', why);
  };
  expect(said(0)).toBe('За этот период записей нет.');
  expect(said(1)).toBe('Пока одна тренировка — график появится после второй.');
  expect(said(2)).toBeNull();
});
