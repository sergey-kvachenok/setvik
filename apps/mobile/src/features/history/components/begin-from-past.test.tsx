import {
  APP_ROUTES,
  EXERCISE_LIST_TEST_ID,
  HISTORY_TEST_ID,
  NUMBERS_FROM,
  SIDES,
  TAB,
  TABLE_NAME,
  WORKOUT_STATE,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  makeExercise,
  makeHistory,
  makeSettings,
  makeWorkout,
  type PastCard,
  type PastWorkout,
  pastWorkoutId,
  REFERENCE_EXERCISE,
  TEST_ID,
  testUuid,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { SHIPPED_CATALOG } from '@/lib/db/shipped-catalog';
import { failingDb } from '@/lib/db/testing/failing-db';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { stopPhoneTime } from '@/testing/phone-time';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { popToFirst, router, screensOver } from '@/testing/screen-stack';

import { mountHistory } from '../testing/mount-history';

// «Продолжить тренировку» and «Повторить тренировку» (requirements 3.2, 7.1) over the real dispatcher and SQLite, from
// «История» to the running workout. It is 10:00 of 5 January 2026.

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
const { Bench, Row, LegPress, Dips } = REFERENCE_EXERCISE;
const FIELD = `${PART_TEST_ID.open(T.Sets)}-weight-field`;
const WORKOUT = APP_ROUTES.workout();
const TODAY = '2026-01-05';

let disk: ReturnType<typeof failingDb>;
let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap, tapTwice, typeIn } = gesturesOn(() => document.body);
const waitForTap = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapEach = (...ids: readonly string[]) => {
  for (const id of ids) {
    tap(id);
    waitForTap();
  }
};
const offered = () => [T.GoOn, T.Repeat].map((id) => find(id) !== null);
const openWorkout = (at: number) => {
  m = mountHistory();
  tapEach(T.All, T.workout(pastWorkoutId(at)));
};
const toast = () => find(TOAST_TEST_ID)?.textContent ?? null;
const running = () =>
  app.rows(TABLE_NAME.Workouts).find(({ state }) => state === WORKOUT_STATE.Running);

const workoutOf = (
  localDay: string,
  cards: readonly PastCard[],
  workout: PastWorkout['workout'] = {},
): PastWorkout => ({
  workout: {
    localDay,
    startedAt: `${localDay}T09:00:00.000Z`,
    finishedAt: `${localDay}T09:42:00.000Z`,
    ...workout,
  },
  cards,
});
const lifted = (
  { key }: { readonly key: string },
  sets: PastCard['sets'],
  settings: PastCard['settings'] = {},
): PastCard => ({ key, sets, settings });
const BENCH = lifted(Bench, [
  { weight: 100, reps: 5 },
  { weight: 100, reps: 5, doneAt: null },
]);
const ROW = lifted(Row, [
  { weight: 30, reps: 10, doneAt: null },
  { weight: 30, reps: 9 },
]);

beforeEach(() => {
  stopPhoneTime();
  restartIds();
  disk = failingDb(openSettingsDb());
  app = startAppHarness(SHIPPED_CATALOG, disk);
  app.seed({ [TABLE_NAME.UserSettings]: [makeSettings()] });
});
afterEach(() => {
  m.unmount();
  popToFirst();
  app.stop();
  vi.useRealTimers();
});

describe('what is offered', () => {
  const EVENING = { localDay: '2026-01-04', startedAt: '2026-01-04T23:00:00.000Z' };
  it.each([
    ['both at the last one, which ended today', {}, 1, [true, true]],
    ['only the repeat at one before it', {}, 0, [false, true]],
    ['only the repeat when its end is not known', { finishedAt: null }, 1, [false, true]],
    [
      'only the repeat when it ended the day before',
      { ...EVENING, finishedAt: '2026-01-04T23:59:00.000Z' },
      1,
      [false, true],
    ],
    [
      'both when it ended after midnight',
      { ...EVENING, finishedAt: '2026-01-05T00:20:00.000Z' },
      1,
      [true, true],
    ],
  ])('%s', (_name, workout, at, expected) => {
    app.seed(makeHistory([workoutOf('2026-01-03', [BENCH]), workoutOf(TODAY, [BENCH], workout)]));
    openWorkout(at);
    expect(offered()).toEqual(expected);
  });

  it('neither while a workout runs', () => {
    app.seed(makeHistory([workoutOf(TODAY, [BENCH])]));
    app.seed({ [TABLE_NAME.Workouts]: [makeWorkout()] });
    openWorkout(0);
    expect(offered()).toEqual([false, false]);
    expect(find(T.Delete)).not.toBeNull();
  });
});

describe('«Продолжить тренировку»', () => {
  beforeEach(() => {
    app.seed(makeHistory([workoutOf(TODAY, [BENCH, ROW])]));
  });

  it('opens the same workout over «Сегодня», at the exercise whose turn it is, and ‹ leads to «Сегодня»', () => {
    openWorkout(0);
    tapEach(T.GoOn);
    expect(running()).toMatchObject({ id: pastWorkoutId(0), finishedAt: null });
    expect(running()?.pausedSec).toBeGreaterThan(0);
    // The past workout is under it no more, and nothing covers the running one.
    expect(screensOver()).toEqual([WORKOUT]);
    expect(find(T.PastScreen)).toBeNull();
    expect(find(WORKOUT_TEST_ID.Screen)).not.toBeNull();
    expect(byTestId(EXERCISE_LIST_TEST_ID.card(1)).textContent).toContain('Подход 1');
    expect(toast()).toBeNull();
    const back = vi.spyOn(router, 'dismissTo');
    tapEach(PART_TEST_ID.back(WORKOUT_TEST_ID.Screen));
    expect(back).toHaveBeenCalledExactlyOnceWith(APP_ROUTES.tab(TAB.Today));
    back.mockRestore();
  });

  it('takes the number that is being typed first; a refused one keeps the workout in the history', () => {
    openWorkout(0);
    tapEach(T.exercise(0));
    typeIn(FIELD, '');
    tapEach(T.GoOn);
    expect([running(), screensOver().length]).toEqual([undefined, 1]);
    expect(toast()).not.toBeNull();
    typeIn(FIELD, '105');
    tapEach(T.GoOn);
    expect(running()?.id).toBe(pastWorkoutId(0));
    expect(app.rows(TABLE_NAME.WorkoutSets).map(({ weight }) => weight)).toContain(105);
  });

  it('tapped twice fast it goes on once', () => {
    openWorkout(0);
    const before = app.applied();
    tapTwice(T.GoOn);
    expect(app.applied()).toBe(before + 1);
    expect(screensOver()).toEqual([WORKOUT]);
  });

  it('leaves the screen once the day is over, and then its tap does nothing', () => {
    openWorkout(0);
    act(() => {
      vi.setSystemTime(Date.parse('2026-01-06T00:00:01.000Z'));
    });
    tapEach(T.GoOn);
    expect(running()).toBeUndefined();
    expect(offered()).toEqual([false, true]);
  });
});

describe('«Отменить» of a finish', () => {
  beforeEach(() => {
    const EARLIER = { startedAt: `${TODAY}T07:00:00.000Z`, finishedAt: `${TODAY}T07:30:00.000Z` };
    app.seed(makeHistory([workoutOf(TODAY, [BENCH], EARLIER), workoutOf(TODAY, [BENCH])]));
    openWorkout(1);
    tapEach(T.GoOn, WORKOUT_TEST_ID.Finish, PART_TEST_ID.action(WORKOUT_TEST_ID.FinishSheet));
    popToFirst();
    waitForTap();
    expect(running()).toBeUndefined();
  });
  const undo = () => {
    tapEach(PART_TEST_ID.action(TOAST_TEST_ID));
    expect(running()?.id).toBe(pastWorkoutId(1));
    expect(screensOver()).toEqual([WORKOUT]);
  };

  it('tapped in that workout of the history opens the running one and leaves no past one', () => {
    tapEach(T.workout(pastWorkoutId(1)));
    expect(find(T.PastScreen)).not.toBeNull();
    undo();
    expect(find(T.PastScreen)).toBeNull();
  });

  it('tapped over the sheet of the day leaves no sheet over the running workout', () => {
    tapEach(T.day(TODAY));
    expect(find(T.DaySheet)).not.toBeNull();
    undo();
    expect(find(T.DaySheet)).toBeNull();
  });
});

describe('«Повторить тренировку»', () => {
  /** Of the running workout: each exercise, where its numbers are from, and its sets, the warm-ups in brackets. */
  const begun = () => {
    const cards = app
      .rows(TABLE_NAME.WorkoutExercises)
      .filter(({ workoutId }) => workoutId === running()?.id)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const sets = [...app.rows(TABLE_NAME.WorkoutSets)].sort((a, b) => a.position - b.position);
    return cards.map((card) => [
      `${card.isWithPrevious ? '+ ' : ''}${card.exerciseSlug ?? 'Брусья'}`,
      card.numbersFrom,
      sets
        .filter(({ workoutExerciseId }) => workoutExerciseId === card.id)
        .map((set) => {
          const text = `${String(set.weight)}${card.weightUnit}×${String(set.reps)}`;
          return set.isWarmUp ? `(${text})` : text;
        })
        .join(' '),
    ]);
  };

  it('begins with its name, exercises, order and supersets, and the numbers of the last time of each', () => {
    app.seed({
      [TABLE_NAME.Exercises]: [makeExercise({ id: Dips.key, name: 'Брусья', type: 'bodyweight' })],
    });
    const own = { type: 'weight_reps' } as const;
    app.seed(
      makeHistory([
        workoutOf(
          '2025-12-01',
          [
            lifted(Bench, [
              { weight: 40, reps: 10, isWarmUp: true },
              { weight: 100, reps: 5 },
              { weight: 100, reps: 5 },
            ]),
            { ...lifted(Dips, [{ weight: 20, reps: 8 }], own), isOwn: true },
            lifted(Row, [{ weight: 30, reps: 10 }], { isWithPrevious: true }),
            lifted(LegPress, [{ weight: 200, reps: 10 }]),
          ],
          { programWorkoutId: testUuid(900), name: 'Верх А', programName: 'Мой сплит' },
        ),
        workoutOf('2025-12-20', [
          lifted(
            Bench,
            [
              { weight: 225, reps: 5 },
              { weight: 225, reps: 4 },
              { weight: 205, reps: 6 },
            ],
            { weightUnit: 'lb' },
          ),
          lifted(
            Row,
            [
              { weight: 15, reps: 12, isWarmUp: true },
              { weight: 32.5, repsLeft: 8, repsRight: 7 },
            ],
            { sides: SIDES.Apart },
          ),
        ]),
      ]),
    );
    openWorkout(0);
    const past = app.rows(TABLE_NAME.WorkoutExercises);
    const asked = vi.spyOn(disk, 'all');
    tapEach(T.Repeat);
    expect(running()).toMatchObject({
      name: 'Верх А',
      programWorkoutId: null,
      programName: null,
    });
    // The library has kilograms: 225 lb are 102.06 kg, to the step of the bench press 102.5; the dips are of another type by now.
    expect(begun()).toEqual([
      [Bench.key, NUMBERS_FROM.Last, '102.5kg×5 102.5kg×4 92.5kg×6'],
      ['Брусья', null, 'nullkg×null'],
      [`+ ${Row.key}`, NUMBERS_FROM.Last, '(15kg×12) 32.5kg×7'],
      [LegPress.key, NUMBERS_FROM.Last, '200kg×10'],
    ]);
    // What was done of all of them is one read.

    const reads = asked.mock.calls.filter(
      // The strongest set is asked of apart, by the screen that opens.
      ([sql]) => sql.includes('JOIN workout_sets') && !sql.includes('GROUP BY'),
    );
    expect(reads).toHaveLength(1);
    asked.mockRestore();
    expect(app.rows(TABLE_NAME.WorkoutExercises)).toEqual(expect.arrayContaining([...past]));
    // The past one stays under it: it is in the history.
    expect(screensOver()).toEqual([APP_ROUTES.pastWorkout(pastWorkoutId(0)), WORKOUT]);
    expect(find(WORKOUT_TEST_ID.Screen)?.textContent).toContain('Верх А');
    expect(toast()).toBeNull();
  });

  it('takes the number that is being typed first, and tapped twice fast it begins one', () => {
    app.seed(makeHistory([workoutOf(TODAY, [BENCH])]));
    openWorkout(0);
    tapEach(T.exercise(0));
    typeIn(FIELD, '107.5');
    const before = app.applied();
    tapTwice(T.Repeat);
    expect(app.applied()).toBe(before + 2);
    expect(begun()).toEqual([[Bench.key, NUMBERS_FROM.Last, '107.5kg×5']]);
    expect(screensOver()).toHaveLength(2);
  });

  it('begins nothing when the history cannot be read, which is said; the next tap reads it again', () => {
    app.seed(makeHistory([workoutOf(TODAY, [BENCH])]));
    openWorkout(0);
    disk.failOnce('JOIN workout_sets');
    tapEach(T.Repeat);
    expect(running()).toBeUndefined();
    expect(screensOver()).toHaveLength(1);
    expect(toast()).toContain('Не получилось, ничего не изменено');
    tapEach(T.Repeat);
    expect(running()?.id).not.toBe(TEST_ID.Workout);
    expect(begun()).toHaveLength(1);
  });
});
