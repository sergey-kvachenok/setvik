import { HISTORY_TEST_ID, PERIOD, type PeriodKind, TABLE_NAME } from '@setvik/shared/model';
import { makeHistory, makeSettings, pastWorkoutId } from '@setvik/shared/testing';
import { DEFAULT_PERIOD, MS_PER_MINUTE } from '@setvik/shared/workout';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { SHIPPED_CATALOG } from '@/lib/db/shipped-catalog';
import { createSqliteReadModel } from '@/lib/db/sqlite-read-model';
import { registerHistory } from '@/lib/store/history-reader';
import { LAYOUT } from '@/lib/theme/tokens';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { layOut } from '@/testing/layout';
import { stopPhoneTime } from '@/testing/phone-time';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { popToFirst } from '@/testing/screen-stack';
import { goToOtherTab } from '@/testing/tabs';

import { choosePeriod } from '../hooks/progress-ui-store';
import { mountHistory } from '../testing/mount-history';

// The period of «Прогресс» and «Длительность» (requirements 7.1) over the real dispatcher and SQLite. Today is 5 January 2026: the last
// 30 days begin on 7 December 2025, and the last 365 on 6 January 2025.

vi.mock('@/lib/errors/error-sink', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('@/lib/runtime/system-clock', async (original) => ({
  ...(await original<typeof import('@/lib/runtime/system-clock')>()),
  systemZone: () => 0,
}));
vi.mock('expo-router', async () => {
  const { useFocusEffect, router } = await import('@/testing/screen-stack');
  const { useNavigation } = await import('@/testing/tabs');
  return { useFocusEffect, useNavigation, router };
});

const T = HISTORY_TEST_ID;
const BACK = PART_TEST_ID.back(T.PastScreen);
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const LINE = PART_TEST_ID.line(T.DurationGraph);
const BUBBLE = PART_TEST_ID.bubble(T.DurationGraph);
const choice = (kind: PeriodKind) => `${T.Period}-${kind}`;
const [MONTH, YEAR, THIS_YEAR, ALL] = [
  choice(PERIOD.Month),
  choice(PERIOD.Year),
  choice(PERIOD.CalendarYear),
  choice(PERIOD.AllTime),
];
const NOTHING = 'За этот период записей нет.';
const ONE = 'Пока одна тренировка — график появится после второй.';

/** A workout of so many minutes from a time of a day; null: nobody knows how many. */
const lasted = (localDay: string, minutes: number | null, at = '10:00') => {
  const start = Date.parse(`${localDay}T${at}:00.000Z`);
  return {
    workout: {
      localDay,
      startedAt: new Date(start).toISOString(),
      finishedAt: minutes === null ? null : new Date(start + minutes * MS_PER_MINUTE).toISOString(),
    },
    cards: [],
  };
};
const PAST = [
  lasted('2026-01-04', 60),
  lasted('2026-01-02', null),
  // Two of one day.
  lasted('2025-12-28', 30, '08:00'),
  lasted('2025-12-28', 42, '18:00'),
  lasted('2025-10-01', 48),
  lasted('2024-12-01', 40),
];
const LAST = pastWorkoutId(0);

let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap, drag } = gesturesOn(() => document.body);
const textOf = (id: string) => byTestId(id).textContent;
const maybe = (id: string) => find(id)?.textContent ?? null;
const isDisabled = (id: string) => byTestId(id).getAttribute('aria-disabled') === 'true';
const chosen = () =>
  Object.values(PERIOD).filter(
    (kind) => byTestId(choice(kind)).getAttribute('aria-selected') === 'true',
  );
const tapEach = (...ids: readonly string[]) => {
  for (const id of ids) {
    tap(id);
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
  }
};
/** How many workouts, their average with what it is over, and the period before. */
const shown = () => [
  textOf(T.DurationCount),
  textOf(T.DurationAverage),
  byTestId(T.DurationAverage).nextElementSibling?.textContent,
  maybe(T.DurationBefore),
];

const WIDTH = 200;
beforeEach(() => {
  stopPhoneTime();
  restartIds();
  layOut(() => ({ width: WIDTH + LAYOUT.graph.right, height: 100 }));
  app = startAppHarness(SHIPPED_CATALOG);
  app.seed({ [TABLE_NAME.UserSettings]: [makeSettings()] });
});
afterEach(() => {
  m.unmount();
  popToFirst();
  act(() => {
    choosePeriod(DEFAULT_PERIOD);
  });
  app.stop();
  vi.useRealTimers();
});
const mount = () => {
  m = mountHistory();
  // The phone tells how wide the graph is in a later task.
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const open = (past = PAST) => {
  app.seed(makeHistory(past));
  mount();
};

describe('the period', () => {
  it('is a year at first, and each choice changes what is counted', () => {
    open();
    expect(chosen()).toEqual([PERIOD.Year]);
    // (60 + 30 + 42 + 48) / 4 = 180 / 4; the year before has 40 alone.
    expect(shown()).toEqual([
      '4 тренировки',
      '45 мин',
      'в среднем за год',
      'год до этого было 40 мин',
    ]);
    expect(find(T.Year)).toBeNull();
    tapEach(MONTH);
    // (60 + 30 + 42) / 3 = 132 / 3; the 30 days before have none.
    expect(shown()).toEqual(['3 тренировки', '44 мин', 'в среднем за месяц', null]);
    tapEach(ALL);
    // (180 + 40) / 5.
    expect(shown()).toEqual(['5 тренировок', '44 мин', 'в среднем за всё время', null]);
  });

  it('of a calendar year has ‹ › from the year of the first workout to this one', () => {
    open();
    tapEach(THIS_YEAR);
    expect([textOf(THIS_YEAR), textOf(T.Year)]).toEqual(['2026', '2026']);
    expect([isDisabled(T.YearBefore), isDisabled(T.YearAfter)]).toEqual([false, true]);
    // (30 + 42 + 48) / 3 = 40 in 2025.
    expect(shown()).toEqual([
      '1 тренировка',
      '60 мин',
      'в среднем за 2026 год',
      'в 2025 году было 40 мин',
    ]);
    expect(textOf(T.DurationNoGraph)).toBe(ONE);
    tapEach(T.YearBefore);
    expect([textOf(THIS_YEAR), textOf(T.Year)]).toEqual(['2025', '2025']);
    expect(shown()).toEqual([
      '3 тренировки',
      '40 мин',
      'в среднем за 2025 год',
      'в 2024 году было столько же',
    ]);
    tapEach(T.YearBefore);
    expect(textOf(T.Year)).toBe('2024');
    expect([isDisabled(T.YearBefore), isDisabled(T.YearAfter)]).toEqual([true, false]);
    // The same choice again, or another one, leads back to the year it is now.
    tapEach(THIS_YEAR);
    expect(textOf(T.Year)).toBe('2026');
    tapEach(T.YearBefore, MONTH);
    expect(textOf(THIS_YEAR)).toBe('2026');
    tapEach(THIS_YEAR);
    expect(textOf(T.Year)).toBe('2026');
  });

  it('stays after another tab and after a past workout', () => {
    open();
    tapEach(THIS_YEAR, T.YearBefore);
    goToOtherTab();
    popToFirst();
    expect([chosen(), textOf(T.Year)]).toEqual([[PERIOD.CalendarYear], '2025']);
    tapEach(T.All, T.workout(LAST), BACK);
    expect([chosen(), textOf(T.Year)]).toEqual([[PERIOD.CalendarYear], '2025']);
    // The screen itself is another one.
    m.unmount();
    mount();
    expect([chosen(), textOf(T.Year)]).toEqual([[PERIOD.CalendarYear], '2025']);
  });
});

describe('«Длительность»', () => {
  it('follows a delete and its «Отменить»', () => {
    open();
    tapEach(T.All, T.workout(LAST), T.Delete);
    // (30 + 42 + 48) / 3.
    expect(shown()).toEqual([
      '3 тренировки',
      '40 мин',
      'в среднем за год',
      'год до этого было столько же',
    ]);
    tapEach(UNDO);
    expect(shown().slice(0, 2)).toEqual(['4 тренировки', '45 мин']);
  });

  it('without a workout of the period, or without one it is known of, has no number', () => {
    open([lasted('2026-01-02', null), lasted('2025-10-01', 48)]);
    tapEach(MONTH);
    expect(shown()).toEqual(['0 тренировок', '—', 'в среднем за месяц', null]);
    expect(textOf(T.DurationNoGraph)).toBe(NOTHING);
    expect(find(T.DurationGraph)).toBeNull();
  });

  it('is not there before the first workout, nor is the period', () => {
    open([]);
    expect(find(T.None)).not.toBeNull();
    expect([find(T.Period), find(T.Duration)]).toEqual([null, null]);
  });

  it('that cannot be read says so in its card, and the rest of the screen is there', () => {
    app.seed(makeHistory(PAST));
    registerHistory({
      ...createSqliteReadModel(app.db),
      getTimedWorkouts: () => {
        throw new Error('disk I/O error');
      },
    });
    mount();
    expect(byTestId(T.Duration).contains(byTestId(T.NotRead))).toBe(true);
    expect([find(T.DurationCount), find(T.DurationAverage), find(T.DurationGraph)]).toEqual([
      null,
      null,
      null,
    ]);
    expect(find(T.Month)).not.toBeNull();
  });
});

describe('the graph', () => {
  // From 1 October to 4 January it is 95 days on a width of 200; 28 December is the 88th, at 185.3, and the second workout of it at 186.3.
  const tapAt = (x: number) => {
    drag(LINE, { x, y: 50 }).up();
  };
  const said = () => maybe(BUBBLE);

  it('has the longest workout by its value, three values at the side and the first and the last day', () => {
    open();
    expect(textOf(PART_TEST_ID.greatest(T.DurationGraph))).toBe('60');
    // From 30 to 60, in the middle 45, and 0.35 × 39 = 13.65 from it to each of the others.
    expect(
      [...byTestId(PART_TEST_ID.values(T.DurationGraph)).children].map(
        (value) => value.textContent,
      ),
    ).toEqual(['59', '45', '31']);
    expect(
      [...byTestId(PART_TEST_ID.ends(T.DurationGraph)).children].map((end) => end.textContent),
    ).toEqual(['1 окт 2025', '4 янв']);
    expect(labelOf(byTestId(LINE))).toBe('Длительность по тренировкам');
  });

  it('a tap says what the nearest workout was, and it stays when the finger goes', () => {
    open();
    expect(said()).toBeNull();
    tapAt(60);
    expect(said()).toBe('48 мин1 окт 2025');
    tapAt(195);
    expect(said()).toBe('60 мин4 янв');
  });

  it('a finger that goes along it leads the bubble from one workout to the next, two of a day too', () => {
    open();
    const finger = drag(LINE, { x: 10, y: 50 });
    // To 184, 185, 186.5 and 199.5.
    const seen = [174, 1, 1.5, 13].map((by) => {
      finger.by(by, 0);
      return said();
    });
    finger.up();
    expect(seen).toEqual([
      '30 мин28 дек 2025',
      '30 мин28 дек 2025',
      '42 мин28 дек 2025',
      '60 мин4 янв',
    ]);
    expect(said()).toBe('60 мин4 янв');
  });

  it('another period and a delete of the chosen workout take the bubble away', () => {
    open();
    tapAt(195);
    tapEach(MONTH);
    expect(said()).toBeNull();
    tapEach(YEAR);
    expect(said()).toBeNull();
    tapAt(195);
    expect(said()).toBe('60 мин4 янв');
    tapEach(T.All, T.workout(LAST), T.Delete);
    expect(said()).toBeNull();
  });
});
