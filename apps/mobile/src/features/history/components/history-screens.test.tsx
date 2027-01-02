import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  APP_ROUTES,
  type CatalogSeed,
  catalogSeedSchema,
  HISTORY_TEST_ID,
  TABLE_NAME,
} from '@setvik/shared/model';
import {
  makeArchivedExercise,
  makeHistory,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  pastWorkoutId,
  REFERENCE_EXERCISE,
  REFERENCE_HISTORY,
  TEST_DAY,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { SHIPPED_CATALOG } from '@/lib/db/shipped-catalog';
import { createSqliteReadModel } from '@/lib/db/sqlite-read-model';
import { reportError } from '@/lib/errors/error-sink';
import { HISTORY_PAGE } from '@/lib/store/past-workouts';
import { type HistoryReader, registerHistory } from '@/lib/store/history-reader';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import { stopPhoneTime } from '@/testing/phone-time';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf, withPrefix } from '@/testing/screen-gestures';
import { popToFirst, router, ScreenStack } from '@/testing/screen-stack';
import { goToOtherTab } from '@/testing/tabs';

import { HistoryScreen } from './history-screen';
import { PastWorkoutScreen } from './past-workout-screen';

// «История» (requirements 7.1) over the real dispatcher and SQLite. Today is 5 January 2026, a Monday.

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
const { Bench, Row, LegPress } = REFERENCE_EXERCISE;
const BACK = PART_TEST_ID.back(T.PastScreen);
const OUTSIDE = PART_TEST_ID.outside(T.DaySheet);
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);

/** Two workouts of 3 January, after those of the reference history: one of a program, and before it one of none. */
const [EVENING, MORNING] = [pastWorkoutId(20), pastWorkoutId(21)];
const SAME_DAY = '2026-01-03';
const TWO_ON_A_DAY = makeHistory(
  [
    {
      workout: {
        localDay: SAME_DAY,
        startedAt: `${SAME_DAY}T18:20:00.000Z`,
        finishedAt: `${SAME_DAY}T19:11:10.000Z`,
        programWorkoutId: testUuid(900),
        programWorkoutName: 'Верх Б',
        programName: 'Мой сплит',
      },
      cards: [
        {
          key: Bench.key,
          sets: [
            { weight: 80, reps: 5 },
            { weight: 80, reps: 5 },
          ],
        },
      ],
    },
    {
      workout: { localDay: SAME_DAY, startedAt: `${SAME_DAY}T07:30:00.000Z`, finishedAt: null },
      cards: [{ key: Row.key, sets: [{ weight: 30, reps: 10 }] }],
    },
  ],
  20,
);

let app: AppHarness;
let m: Mounted;
// A sheet is a window of its own, outside the screen.
const { find, byTestId, all, tap } = gesturesOn(() => document.body);
const textOf = (id: string) => byTestId(id).textContent;
const isDisabled = (id: string) => byTestId(id).getAttribute('aria-disabled') === 'true';
const pass = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapEach = (...ids: readonly string[]) => {
  for (const id of ids) {
    tap(id);
    pass();
  }
};
const idIn = (path: string): string => {
  const id = path.split('/').at(-1) ?? '';
  expect(path).toBe(APP_ROUTES.pastWorkout(id));
  return id;
};
const open = () => {
  m = mountWithToasts(
    <ScreenStack
      first={<HistoryScreen />}
      second={(path) => <PastWorkoutScreen key={path} id={idIn(path)} />}
    />,
  );
};
/** The list of all workouts as it stands: the months and the workouts. */
const listed = () =>
  [
    ...document.body.querySelectorAll(
      `${withPrefix(T.monthOfList(''))}, ${withPrefix(T.workout(''))}`,
    ),
  ].map(({ textContent }) => textContent);
const sheetRows = () => all(T.ofDay('')).map(labelOf);
/** Each exercise of the workout in front, its name and its line. */
const exercises = () => all(T.exercise(0).slice(0, -1)).map(({ textContent }) => textContent);

beforeEach(() => {
  stopPhoneTime();
  restartIds();
  vi.mocked(reportError).mockReset();
  app = startAppHarness(SHIPPED_CATALOG);
  app.seed({ [TABLE_NAME.UserSettings]: [makeSettings()] });
});
afterEach(() => {
  m.unmount();
  popToFirst();
  app.stop();
  vi.useRealTimers();
});

describe('the calendar', () => {
  beforeEach(() => {
    app.seed(REFERENCE_HISTORY);
  });

  it('shows the month it is now, and goes back to the first one with a workout and no further', () => {
    open();
    expect([textOf(T.Month), textOf(T.Count)]).toEqual(['Январь', '2 тренировки за месяц']);
    expect(labelOf(byTestId(T.day('2026-01-01')))).toBe('1 янв: Тренировка');
    expect(labelOf(byTestId(T.day('2026-01-04')))).toBe('4 янв: Низ');
    expect([isDisabled(T.MonthBefore), isDisabled(T.MonthAfter)]).toEqual([false, true]);
    expect(find(T.ThisWeek)).not.toBeNull();
    tap(T.MonthBefore);
    expect([textOf(T.Month), textOf(T.Count)]).toEqual(['Декабрь 2025', '6 тренировок за месяц']);
    expect(labelOf(byTestId(T.day('2025-12-22')))).toBe('22 дек 2025: Верх');
    expect([isDisabled(T.MonthBefore), isDisabled(T.MonthAfter)]).toEqual([true, false]);
    tap(T.MonthAfter);
    expect(textOf(T.Month)).toBe('Январь');
  });

  it('a day without a workout only says its date, and one that has not come says nothing', () => {
    open();
    const days = ['2026-01-02', TEST_DAY, '2026-01-06'].map((day) => T.day(day));
    for (const day of days) {
      tap(day);
      expect(byTestId(day).getAttribute('role')).toBeNull();
    }
    expect(days.map((day) => labelOf(byTestId(day)))).toEqual(['2 янв', 'сегодня, 5 янв', null]);
    const isHidden = (day: string) => byTestId(day).getAttribute('aria-hidden') === 'true';
    expect(days.map(isHidden)).toEqual([false, false, true]);
    expect(find(T.PastScreen)).toBeNull();
    expect(find(T.DaySheet)).toBeNull();
  });
});

describe('the list', () => {
  it('is folded at first, and has the months as headings, the later workouts first', () => {
    app.seed(REFERENCE_HISTORY);
    open();
    expect(labelOf(byTestId(T.All))).toBe('Все тренировки, 8');
    expect(listed()).toEqual([]);
    tapEach(T.All);
    expect(listed()).toEqual([
      'Январь',
      '4всНизВерх / Низ · 60 мин · 5 подходовПодтягивания · Брусья · Жим штанги лёжа · Бег',
      '1чтТренировка60 мин · 4 подходаЖим штанги лёжа · Бег · Брусья в гравитроне',
      'Декабрь 2025',
      expect.stringMatching(/^27сбТренировка60 мин · 4 подхода/),
      // Neither its warm-up nor the set that was not done counts.
      expect.stringMatching(/^22пнВерхВерх \/ Низ · 60 мин · 3 подхода/),
      expect.stringMatching(/^17срНиз/),
      expect.stringMatching(/^15пнТренировка/),
      expect.stringMatching(/^10срНиз/),
      expect.stringMatching(/^8пнВерх/),
    ]);
    tapEach(T.All);
    expect(listed()).toEqual([]);
  });

  it('mounts no more than the first page of a long history', () => {
    app.seed(
      makeHistory(
        Array.from({ length: 200 }, (_, at) => ({
          workout: { startedAt: testIsoAt(-at), finishedAt: TEST_NOW },
          cards: [],
        })),
      ),
    );
    open();
    expect(labelOf(byTestId(T.All))).toBe('Все тренировки, 200');
    tapEach(T.All);
    expect(all(T.workout('')).length).toBeGreaterThan(0);
    expect(all(T.workout('')).length).toBeLessThanOrEqual(HISTORY_PAGE);
  });

  it('draws no row again when only the month over it changes', () => {
    app.seed(REFERENCE_HISTORY);
    open();
    tapEach(T.All);
    expect(m.renders.get('HistoryRow')).toBeGreaterThan(0);
    m.reset();
    tapEach(T.MonthBefore);
    expect(textOf(T.Month)).toBe('Декабрь 2025');
    expect(m.renders.get('HistoryRow')).toBeUndefined();
  });

  it('a workout opens from it, and «Назад» leads back to it as it was', () => {
    app.seed(REFERENCE_HISTORY);
    open();
    tapEach(T.All, T.workout(pastWorkoutId(4)));
    expect(find(T.PastScreen)).not.toBeNull();
    tapEach(BACK);
    expect(find(T.PastScreen)).toBeNull();
    expect(listed()).toHaveLength(10);
  });
});

describe('a past workout', () => {
  const openFromList = (at: number) => {
    open();
    tapEach(T.All, T.workout(pastWorkoutId(at)));
  };

  it('has its sets as they were recorded: the warm-ups first, the two sides, what was not done', () => {
    app.seed(REFERENCE_HISTORY);
    openFromList(4);
    expect(textOf(T.PastScreen)).toMatch(/^Верх22 дек 2025, пн · 60 мин · программа «Верх \/ Низ»/);
    expect(exercises()).toEqual([
      'Жим штанги лёжаР 110×3 · 95×3 · не сделано: 1',
      'Тяга гантели в наклоне32,5×7 · 25×14/11',
    ]);
    expect(labelOf(byTestId(T.exercise(0)))).toBe(
      'Жим штанги лёжа. Все подходы: Разминка 1, сделана: 110×3; Подход 1, сделан: 95×3. не сделано: 1',
    );
    expect(labelOf(byTestId(T.exercise(1)))).toContain('25×левая 14, правая 11');
  });

  it('keeps the units it was recorded in, and names one the exercise has no more', () => {
    app.seed(REFERENCE_HISTORY);
    openFromList(6);
    expect(textOf(T.When)).toBe('1 янв, чт · 60 мин');
    expect(exercises()).toEqual([
      'Жим штанги лёжа225×5 · 245×1 · lb',
      'Бег3,5×31:40 · ми',
      'Брусья в гравитроне0×6',
    ]);
  });

  it('before a change of the type says so, and its numbers stay', () => {
    app.seed(REFERENCE_HISTORY);
    openFromList(1);
    expect(exercises().at(-1)).toBe('Брусья60×20 · до смены типа');
    tapEach(BACK, T.workout(pastWorkoutId(3)));
    expect(exercises().at(-1)).toBe('Брусья0×12');
  });

  it('names an exercise of the archive, and one the catalog has no more for a choice', () => {
    app.stop();
    const shipped = catalogSeedSchema.parse(SHIPPED_CATALOG);
    const catalog: CatalogSeed = {
      ...shipped,
      exercises: shipped.exercises.map((exercise) =>
        exercise.slug === Row.key ? { ...exercise, isRetired: true } : exercise,
      ),
    };
    app = startAppHarness(catalog);
    app.seed({
      [TABLE_NAME.UserSettings]: [makeSettings()],
      ...REFERENCE_HISTORY,
      [TABLE_NAME.ArchivedExercises]: [
        makeArchivedExercise({ id: testUuid(700), exerciseSlug: LegPress.key }),
      ],
    });
    openFromList(4);
    expect(exercises().at(1)).toMatch(/^Тяга гантели в наклоне/);
    tapEach(BACK, T.workout(pastWorkoutId(3)));
    expect(exercises().at(0)).toMatch(/^Жим ногами/);
  });

  it('that is not there leads back at once', () => {
    m = mountWithToasts(
      <ScreenStack first={null} second={() => <PastWorkoutScreen id={testUuid(299)} />} />,
    );
    expect(find(T.PastScreen)).toBeNull();
  });
});

describe('a day with two workouts', () => {
  beforeEach(() => {
    app.seed(TWO_ON_A_DAY);
  });

  it('has their number, and a tap shows them by the start; «Назад» from one leads to them again', () => {
    open();
    expect(labelOf(byTestId(T.day(SAME_DAY)))).toBe('3 янв: Тренировка, Верх Б');
    expect(textOf(T.day(SAME_DAY))).toBe('32');
    tapEach(T.day(SAME_DAY));
    const both = ['7:30 · Тренировка. 1 подход', '18:20 · Верх Б. Мой сплит · 51 мин · 2 подхода'];
    expect(sheetRows()).toEqual(both);
    tapEach(T.ofDay(MORNING));
    expect(find(T.DaySheet)).toBeNull();
    // How long it took is not known, so nothing is said of it.
    expect(textOf(T.When)).toBe('3 янв, сб');
    tapEach(BACK);
    expect(sheetRows()).toEqual(both);
  });

  it('lists what is left when one was deleted, and nothing when both were', () => {
    open();
    tapEach(T.day(SAME_DAY), T.ofDay(MORNING), T.Delete);
    expect(find(T.PastScreen)).toBeNull();
    expect(sheetRows()).toEqual(['18:20 · Верх Б. Мой сплит · 51 мин · 2 подхода']);
    expect(textOf(TOAST_TEST_ID)).toBe('Тренировка удаленаОтменить');
    // The sheet is low: the message, in its window, reaches over its edge, which would cut it.
    const message = byTestId(TOAST_TEST_ID);
    expect(byTestId(T.DaySheet).closest('[aria-modal="true"]')?.contains(message)).toBe(true);
    expect(byTestId(T.DaySheet).contains(message)).toBe(false);
    tapEach(UNDO);
    expect(sheetRows()).toHaveLength(2);
    tapEach(T.ofDay(EVENING), T.Delete, T.ofDay(MORNING), T.Delete);
    expect(find(T.DaySheet)).toBeNull();
    expect(find(T.None)).not.toBeNull();
    // The sheet was left: the workout is back on its day, and nothing opens by itself.
    tapEach(UNDO);
    expect(labelOf(byTestId(T.day(SAME_DAY)))).toBe('3 янв: Тренировка');
    expect(find(T.DaySheet)).toBeNull();
  });

  it('a tap just after a delete opens nothing, and the sheet stays; so it does at any double tap', () => {
    open();
    tap(T.day(SAME_DAY));
    tap(OUTSIDE);
    expect(sheetRows()).toHaveLength(2);
    pass();
    tapEach(T.ofDay(MORNING));
    tap(T.Delete);
    tap(T.ofDay(EVENING));
    expect(find(T.PastScreen)).toBeNull();
    expect(sheetRows()).toHaveLength(1);
    // Where the second tap of «Удалить» falls.
    tap(OUTSIDE);
    expect(sheetRows()).toHaveLength(1);
    pass();
    tapEach(T.ofDay(EVENING));
    expect(textOf(T.PastScreen)).toMatch(/^Верх Б/);
    tapEach(BACK);
    tap(OUTSIDE);
    expect(find(T.DaySheet)).toBeNull();
    // Closed, it does not come back from under another workout.
    pass();
    tapEach(T.All, T.workout(EVENING), BACK);
    expect(find(T.DaySheet)).toBeNull();
  });

  it('is forgotten with another tab', () => {
    open();
    tapEach(T.day(SAME_DAY), T.ofDay(MORNING));
    goToOtherTab();
    popToFirst();
    expect(find(T.DaySheet)).toBeNull();
  });
});

describe('«Удалить тренировку»', () => {
  it('goes back to the list, which follows it and its «Отменить»', () => {
    app.seed(REFERENCE_HISTORY);
    open();
    tapEach(T.All, T.workout(pastWorkoutId(7)), T.Delete);
    expect(find(T.PastScreen)).toBeNull();
    expect(labelOf(byTestId(T.All))).toBe('Все тренировки, 7');
    expect(listed().slice(0, 2)).toEqual(['Январь', expect.stringMatching(/^1чт/)]);
    expect(textOf(T.Count)).toBe('1 тренировка за месяц');
    tapEach(UNDO);
    expect(labelOf(byTestId(T.All))).toBe('Все тренировки, 8');
    expect(listed().at(1)).toMatch(/^4всНиз/);
    expect(textOf(T.Count)).toBe('2 тренировки за месяц');
  });

  it('leaves the workout as it was until «История» is there, and deletes nothing more meanwhile', () => {
    app.seed(REFERENCE_HISTORY);
    open();
    tapEach(T.All, T.workout(pastWorkoutId(7)));
    const asItWas = textOf(T.PastScreen);
    const button = byTestId(T.Delete);
    // The phone takes a moment to go back.
    const back = vi.spyOn(router, 'dismissTo').mockImplementation(() => undefined);
    const applied = app.applied();
    tapEach(T.Delete, T.Delete);
    expect(back).toHaveBeenCalledOnce();
    expect(textOf(T.PastScreen)).toBe(asItWas);
    // Not drawn anew, which would lose how far it was scrolled.
    expect(byTestId(T.Delete)).toBe(button);
    expect(app.applied()).toBe(applied + 1);
    expect(textOf(TOAST_TEST_ID)).toBe('Тренировка удаленаОтменить');
    back.mockRestore();
    popToFirst();
    expect(find(T.PastScreen)).toBeNull();
    expect(labelOf(byTestId(T.All))).toBe('Все тренировки, 7');
    tapEach(UNDO);
    expect(labelOf(byTestId(T.All))).toBe('Все тренировки, 8');
  });

  it('of the only one leaves «Пока нет тренировок», and «Отменить» brings the calendar back', () => {
    app.seed(makeHistory([{ workout: { localDay: TEST_DAY }, cards: [] }]));
    open();
    tapEach(T.day(TEST_DAY), T.Delete);
    expect(textOf(T.None)).toMatch(/^Пока нет тренировок/);
    expect(find(T.All)).toBeNull();
    tapEach(UNDO);
    expect(find(T.None)).toBeNull();
    expect(textOf(T.Count)).toBe('1 тренировка за месяц');
  });
});

it('a workout that ends while the screen is open comes into the calendar', () => {
  app.seed({
    [TABLE_NAME.Workouts]: [makeWorkout()],
    [TABLE_NAME.WorkoutExercises]: [
      makeWorkoutExercise({ exerciseId: null, exerciseSlug: Bench.key }),
    ],
    [TABLE_NAME.WorkoutSets]: [makeWorkoutSet({ weight: 80, reps: 5, doneAt: TEST_NOW })],
  });
  open();
  expect(find(T.None)).not.toBeNull();
  act(() => {
    app.dispatch({
      kind: COMMAND_KIND.FinishWorkout,
      payload: { id: TEST_ID.Workout, finishedAt: testIsoAt(3_000), isLeft: false, lineup: null },
    });
  });
  expect(labelOf(byTestId(T.day(TEST_DAY)))).toBe('сегодня, 5 янв: Тренировка');
});

describe('a history that cannot be read', () => {
  /** The reader of the phone, and what of it fails. */
  const readingWithout = (...broken: readonly (keyof HistoryReader)[]) => {
    const fails = () => {
      throw new Error('disk I/O error');
    };
    const model = createSqliteReadModel(app.db);
    act(() => {
      registerHistory({ ...model, ...Object.fromEntries(broken.map((name) => [name, fails])) });
    });
  };
  beforeEach(() => {
    app.seed(REFERENCE_HISTORY);
  });

  it('is not said to be empty', () => {
    readingWithout('getHistorySpan');
    open();
    expect(textOf(T.NotRead)).toMatch(/^Не удалось прочитать историю тренировок/);
    expect(find(T.None)).toBeNull();
    expect(reportError).toHaveBeenCalled();
  });

  it('a month that is not read says so under its name, and ‹ › lead on', () => {
    const model = createSqliteReadModel(app.db);
    registerHistory({
      ...model,
      getWorkoutsOfDays: (first, last) => {
        if (first === '2025-12-01') throw new Error('disk I/O error');
        return model.getWorkoutsOfDays(first, last);
      },
    });
    open();
    tapEach(T.MonthBefore);
    expect([textOf(T.Month), find(T.Count)]).toEqual(['Декабрь 2025', null]);
    expect(find(T.NotRead)).not.toBeNull();
    tapEach(T.MonthAfter);
    expect([textOf(T.Month), textOf(T.Count)]).toEqual(['Январь', '2 тренировки за месяц']);
    expect(find(T.NotRead)).toBeNull();
  });

  it('says so in the place of the days, and of the list, when only that is not read', () => {
    readingWithout('getWorkoutsOfDays');
    open();
    expect([textOf(T.Month), find(T.Count), find(T.day(TEST_DAY))]).toEqual(['Январь', null, null]);
    expect(all(T.NotRead)).toHaveLength(1);
    readingWithout('getWorkoutsAfter');
    expect(textOf(T.Count)).toBe('2 тренировки за месяц');
    expect(find(T.NotRead)).toBeNull();
    tapEach(T.All);
    expect(all(T.NotRead)).toHaveLength(1);
  });

  it('a workout that cannot be read says so and is not left by itself', () => {
    readingWithout('getWorkout');
    open();
    tapEach(T.day('2026-01-04'));
    expect(find(T.NotRead)).not.toBeNull();
    expect(find(T.Delete)).toBeNull();
    tapEach(BACK);
    expect(find(T.PastScreen)).toBeNull();
  });
});
