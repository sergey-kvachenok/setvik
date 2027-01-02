import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  EXERCISE_SETS_MAX,
  HISTORY_TEST_ID,
  SIDES,
  TABLE_NAME,
  WEIGHT_UNIT,
  WORKOUT_STATE,
  type WorkoutSet,
} from '@setvik/shared/model';
import {
  makeHistory,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type PastCard,
  pastWorkoutId,
  REFERENCE_EXERCISE,
  REFERENCE_HISTORY,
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
import { snapshotLocalDb } from '@/lib/db/testing/snapshot';
import { readWorkoutCount } from '@/lib/store/history-reader';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { layOut } from '@/testing/layout';
import { stopPhoneTime } from '@/testing/phone-time';
import { setReducedMotion } from '@/testing/reduced-motion';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { popToFirst, router } from '@/testing/screen-stack';

import { mountHistory } from '../testing/mount-history';

// A past workout is corrected (requirements 7.1 «Поправить прошлую тренировку») over the real dispatcher and SQLite.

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
const SET = PART_TEST_ID.open(T.Sets);
const WEIGHT = `${SET}-weight`;
const FIELD = `${WEIGHT}-field`;
const DELETE = PART_TEST_ID.delete(SET);
const ADD = PART_TEST_ID.add(T.Sets);
const FOLD = PART_TEST_ID.toggle(T.Sets);
const BACK = PART_TEST_ID.back(T.PastScreen);
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const rowAt = (at: number) => PART_TEST_ID.row(T.Sets, at);

let app: AppHarness;
let m: Mounted;
const { find, byTestId, all, tap, tapTwice, typeIn, enter } = gesturesOn(() => document.body);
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
const openWorkout = (at = 0) => {
  m = mountHistory();
  tapEach(T.All, T.workout(pastWorkoutId(at)));
};
const exercises = () => all(T.exercise(0).slice(0, -1)).map(({ textContent }) => textContent);
/** The name of the open set; null: none is open. */
const openSet = () => find(SET)?.textContent.match(/^(Подход|Разминка) \d+/)?.[0] ?? null;
const rows = () =>
  all(`${T.Sets}-`).flatMap((row) =>
    /-\d+$/.test(row.dataset.testid ?? '') ? [labelOf(row)] : [],
  );
const toast = () => find(TOAST_TEST_ID)?.textContent ?? null;
const sets = (): readonly WorkoutSet[] => app.rows(TABLE_NAME.WorkoutSets);
const setOf = (id: string) => sets().find((set) => set.id === id);
/** The ids makeHistory gives the first workout. */
const setId = (card: number, at: number) => testUuid(8_000_101 + card * 100 + at);

const lifted = (
  key: string,
  numbers: readonly [number, number][],
  more: Partial<PastCard> = {},
): PastCard => ({
  key,
  sets: numbers.map(([weight, reps]) => ({ weight, reps })),
  ...more,
});
const BENCH = lifted(Bench.key, [
  [100, 5],
  [95, 6],
  [90, 8],
]);
const ROW = lifted(Row.key, [[30, 10]]);

beforeEach(() => {
  stopPhoneTime();
  restartIds();
  app = startAppHarness(SHIPPED_CATALOG);
  app.seed({ [TABLE_NAME.UserSettings]: [makeSettings()] });
});
afterEach(() => {
  m.unmount();
  popToFirst();
  app.stop();
  vi.useRealTimers();
});

describe('a tap on an exercise', () => {
  it('shows its done sets in place, the first one open; ▴ closes it, and nothing of it is an action of a workout', () => {
    app.seed(REFERENCE_HISTORY);
    openWorkout(4);
    const closed = exercises();
    tapEach(T.exercise(0));
    expect(openSet()).toBe('Разминка 1');
    expect(rows()).toEqual(['Подход 1: Вес, кг 95; Повторы 3']);
    const shown = exercises();
    expect(shown[0]).toMatch(
      /^Жим штанги лёжа#кгповтРазминка 1УдалитьВес,\sкг110Повторы31953Подход$/,
    );
    // «не сделано: 1» is said only of a closed one.
    expect(shown[0]).not.toContain('не сделано');
    expect(shown[1]).toBe(closed[1]);
    expect(labelOf(byTestId(FOLD))).toBe('Свернуть');
    expect(byTestId(FOLD).getAttribute('aria-expanded')).toBe('true');
    tapEach(FOLD);
    expect(exercises()).toEqual(closed);
  });

  it('closes the one that was open; opened again, it begins at its first set', () => {
    app.seed(makeHistory([{ cards: [BENCH, ROW] }]));
    openWorkout();
    tapEach(T.exercise(0), rowAt(2));
    expect(openSet()).toBe('Подход 3');
    tapEach(T.exercise(1));
    expect(exercises()).toEqual([
      'Жим штанги лёжа100×5 · 95×6 · 90×8',
      expect.stringContaining('Подход 1'),
    ]);
    expect(rows()).toEqual([]);
    tapEach(T.exercise(0));
    expect(openSet()).toBe('Подход 1');
    expect(rows()).toEqual(['Подход 2: Вес, кг 95; Повторы 6', 'Подход 3: Вес, кг 90; Повторы 8']);
  });
});

it('the open set is brought into view whenever another one opens, and not when a number changes', async () => {
  // The frame of the open set is 300 high and lies 900 under the top of the content, and 600 are seen.
  const isFrame = ({ firstElementChild }: Element) =>
    firstElementChild?.getAttribute('data-testid') === SET;
  const before = (['offsetWidth', 'offsetHeight', 'scroll'] as const).map(
    (name) => [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)] as const,
  );
  layOut((element) => ({ width: 300, height: isFrame(element) ? 300 : 600 }));
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return isFrame(this) ? 900 : 0;
  });
  setReducedMotion(true);
  const scrolled = vi.fn();
  Object.assign(HTMLElement.prototype, { scroll: scrolled });
  const scrolls = async (id: string): Promise<number> => {
    scrolled.mockClear();
    tap(id);
    await act(() => vi.advanceTimersByTimeAsync(DOUBLE_TAP_MS));
    return scrolled.mock.calls.length;
  };
  app.seed(makeHistory([{ cards: [BENCH, ROW] }]));
  openWorkout();
  expect(await scrolls(T.exercise(0))).toBe(1);
  expect(scrolled).toHaveBeenCalledWith({ top: 600, left: 0, behavior: 'auto' });
  expect(await scrolls(PART_TEST_ID.more(WEIGHT))).toBe(0);
  for (const id of [rowAt(1), ADD, DELETE, UNDO, T.exercise(1)]) {
    expect([id, await scrolls(id)]).toEqual([id, 1]);
  }
  expect(await scrolls(FOLD)).toBe(0);
  for (const [name, own] of before) {
    if (own === undefined) Reflect.deleteProperty(HTMLElement.prototype, name);
    else Object.defineProperty(HTMLElement.prototype, name, own);
  }
  vi.restoreAllMocks();
});

describe('a number', () => {
  it('is saved at once, in its own set only, and when the set was done stays; the closed line follows', () => {
    app.seed(makeHistory([{ cards: [BENCH] }]));
    openWorkout();
    tapEach(T.exercise(0));
    const before = sets();
    tap(PART_TEST_ID.more(WEIGHT));
    expect(setOf(setId(0, 0))).toEqual({ ...before[0], weight: 102.5, doneAt: TEST_NOW });
    enter(FIELD, '110');
    expect(sets()).toEqual(before.map((set, at) => (at === 0 ? { ...set, weight: 110 } : set)));
    expect(toast()).toBeNull();
    tapEach(FOLD);
    expect(exercises()).toEqual(['Жим штанги лёжа110×5 · 95×6 · 90×8']);
  });

  it.each([
    ['another set', rowAt(1)],
    ['another exercise', T.exercise(1)],
    ['▴', FOLD],
    ['‹', BACK],
  ])('that is being typed is taken before %s', (_what, id) => {
    app.seed(makeHistory([{ cards: [BENCH, ROW] }]));
    openWorkout();
    tapEach(T.exercise(0));
    typeIn(FIELD, '107,5');
    expect(setOf(setId(0, 0))?.weight).toBe(100);
    tapEach(id);
    expect(setOf(setId(0, 0))?.weight).toBe(107.5);
  });

  it('that is being typed comes back with the set that is deleted then, and with the workout', () => {
    app.seed(makeHistory([{ cards: [BENCH, ROW] }]));
    openWorkout();
    tapEach(T.exercise(0));
    typeIn(FIELD, '107,5');
    tapEach(DELETE);
    expect(setOf(setId(0, 0))).toBeUndefined();
    tapEach(UNDO);
    expect(setOf(setId(0, 0))?.weight).toBe(107.5);
    typeIn(FIELD, '108');
    tapEach(T.Delete);
    expect(toast()).toBe('Тренировка удаленаОтменить');
    tapEach(UNDO);
    expect(setOf(setId(0, 0))?.weight).toBe(108);
  });

  it('that is refused, an emptied one too, stays as it was, and its set stays open', () => {
    app.seed(makeHistory([{ cards: [BENCH] }]));
    openWorkout();
    tapEach(T.exercise(0));
    typeIn(FIELD, '');
    tapEach(rowAt(1));
    expect(openSet()).toBe('Подход 1');
    expect(toast()).not.toBeNull();
    expect(setOf(setId(0, 0))?.weight).toBe(100);
  });

  it('is in the units of the card, whatever the exercise has now', () => {
    app.seed(
      makeHistory([
        { cards: [lifted(Bench.key, [[225, 5]], { settings: { weightUnit: WEIGHT_UNIT.Lb } })] },
      ]),
    );
    openWorkout();
    expect(exercises()).toEqual(['Жим штанги лёжа225×5 · lb']);
    tapEach(T.exercise(0));
    expect(byTestId(SET).textContent).toMatch(/Вес,\slb/);
    expect(exercises()[0]).toContain('#lbповт');
    enter(FIELD, '230');
    expect(setOf(setId(0, 0))?.weight).toBe(230);
  });

  it('of a set with the sides apart is one of its two, and a set of the other kind keeps its one', () => {
    app.seed(
      makeHistory([
        {
          cards: [
            {
              key: Row.key,
              settings: { sides: SIDES.Apart },
              sets: [
                { weight: 20, repsLeft: 10, repsRight: 8 },
                { weight: 20, reps: 9 },
              ],
            },
          ],
        },
      ]),
    );
    openWorkout();
    tapEach(T.exercise(0));
    expect(byTestId(SET).textContent).toMatch(/Левая.*Правая/);
    enter(`${SET}-repsRight-field`, '10');
    expect(setOf(setId(0, 0))).toMatchObject({ reps: null, repsLeft: 10, repsRight: 10 });
    tapEach(rowAt(1));
    expect(byTestId(SET).textContent).toContain('Повторы');
    enter(`${SET}-reps-field`, '7');
    expect(setOf(setId(0, 1))).toMatchObject({ reps: 7, repsLeft: null, repsRight: null });
    tapEach(FOLD);
    expect(exercises()).toEqual(['Тяга гантели в наклоне20×10 · 20×7']);
  });
});

describe('«+ Подход»', () => {
  const withUndone = (done: number, undone: number): PastCard => ({
    key: Bench.key,
    sets: Array.from({ length: done + undone }, (_, at) => ({
      weight: 100,
      reps: 5,
      ...(at >= done && { doneAt: null }),
    })),
  });

  it('takes the place of one not done, is done at no known time, and is open', () => {
    app.seed(makeHistory([{ cards: [withUndone(2, 3)] }]));
    openWorkout();
    expect(exercises()).toEqual(['Жим штанги лёжа100×5 · 100×5 · не сделано: 3']);
    tapEach(T.exercise(0), ADD);
    expect(openSet()).toBe('Подход 3');
    expect(toast()).toBeNull();
    expect(sets().filter(({ isDone, doneAt }) => isDone && doneAt === null)).toEqual([
      expect.objectContaining({ weight: 100, reps: 5, position: 2, restBeforeSec: null }),
    ]);
    tapEach(FOLD);
    expect(exercises()).toEqual(['Жим штанги лёжа100×5 · 100×5 · 100×5 · не сделано: 2']);
  });

  it('takes the number that is being typed first, and repeats it', () => {
    app.seed(makeHistory([{ cards: [ROW] }]));
    openWorkout();
    tapEach(T.exercise(0));
    typeIn(FIELD, '35');
    tapEach(ADD);
    expect(sets().map(({ weight }) => weight)).toEqual([35, 35]);
  });

  it('is inactive only once as many are done as there may be', () => {
    app.seed(makeHistory([{ cards: [withUndone(EXERCISE_SETS_MAX - 1, 1)] }]));
    openWorkout();
    tapEach(T.exercise(0));
    const isInactive = () => byTestId(ADD).getAttribute('aria-disabled') === 'true';
    expect(isInactive()).toBe(false);
    tapEach(ADD);
    expect(isInactive()).toBe(true);
    expect(labelOf(byTestId(ADD))).toContain(`Не больше ${String(EXERCISE_SETS_MAX)} подходов`);
  });

  it('tapped twice fast adds one', () => {
    app.seed(makeHistory([{ cards: [ROW] }]));
    openWorkout();
    tapEach(T.exercise(0));
    tapTwice(ADD);
    expect(sets()).toHaveLength(2);
  });
});

describe('«Отменить» of the finish, tapped while a number of that workout is being typed', () => {
  const typedThenUndone = (text: string) => {
    app.seed({
      [TABLE_NAME.Workouts]: [makeWorkout()],
      [TABLE_NAME.WorkoutExercises]: [
        makeWorkoutExercise({ exerciseId: null, exerciseSlug: Bench.key }),
      ],
      [TABLE_NAME.WorkoutSets]: [makeWorkoutSet({ weight: 80, reps: 5, doneAt: TEST_NOW })],
    });
    m = mountHistory();
    act(() => {
      app.dispatch({
        kind: COMMAND_KIND.FinishWorkout,
        payload: { id: TEST_ID.Workout, finishedAt: testIsoAt(9), isLeft: false, lineup: null },
      });
    });
    tapEach(T.All, T.workout(TEST_ID.Workout), T.exercise(0));
    typeIn(FIELD, text);
    expect(toast()).toBe('Тренировка сохраненаОтменить');
    tapEach(UNDO);
    return [app.rows(TABLE_NAME.Workouts)[0]?.state, sets()[0]?.weight];
  };

  it('saves the number, and the workout stays finished with it', () => {
    expect(typedThenUndone('85')).toEqual([WORKOUT_STATE.Finished, 85]);
    expect(toast()).toBeNull();
  });

  it('goes on when the number is refused, and the reason stays', () => {
    expect(typedThenUndone('')).toEqual([WORKOUT_STATE.Running, 80]);
    expect(toast()).not.toBeNull();
  });
});

describe('«Удалить» of a set', () => {
  it('opens the one in its place, or the last; «Отменить» brings it back open', () => {
    app.seed(makeHistory([{ cards: [BENCH, ROW] }]));
    openWorkout();
    tapEach(T.exercise(0), rowAt(1));
    const before = snapshotLocalDb(app.db);
    tapEach(DELETE);
    expect([openSet(), toast()]).toEqual(['Подход 2', 'Подход удалёнОтменить']);
    expect(byTestId(FIELD)).toHaveProperty('value', '90');
    tapEach(UNDO);
    expect(snapshotLocalDb(app.db)).toEqual(before);
    expect(openSet()).toBe('Подход 2');
    expect(byTestId(FIELD)).toHaveProperty('value', '95');
    tapEach(rowAt(2), DELETE);
    expect(openSet()).toBe('Подход 2');
    expect(byTestId(FIELD)).toHaveProperty('value', '95');
  });

  it('«Отменить» leaves another exercise open that was opened since, and a closed one closed', () => {
    app.seed(makeHistory([{ cards: [BENCH, ROW] }]));
    openWorkout();
    tapEach(T.exercise(0), DELETE, T.exercise(1), UNDO);
    expect(exercises()).toEqual([
      'Жим штанги лёжа100×5 · 95×6 · 90×8',
      expect.stringContaining('Подход 1'),
    ]);
    tapEach(T.exercise(0), DELETE, FOLD, UNDO);
    expect(openSet()).toBeNull();
  });

  it('of the last done one, a warm-up too, takes the exercise along; nothing opens, and «Отменить» brings it back closed', () => {
    app.seed(
      makeHistory([
        {
          cards: [
            {
              key: LegPress.key,
              sets: [
                { weight: 40, reps: 10, isWarmUp: true },
                { weight: 80, reps: 5, position: 0, doneAt: null },
              ],
            },
            ROW,
          ],
        },
      ]),
    );
    openWorkout();
    expect(readWorkoutCount(LegPress.key)).toBe(1);
    const closed = exercises();
    tapEach(T.exercise(0));
    const before = snapshotLocalDb(app.db);
    tapEach(DELETE);
    expect(exercises()).toEqual(['Тяга гантели в наклоне30×10']);
    expect([openSet(), toast(), readWorkoutCount(LegPress.key)]).toEqual([
      null,
      'Подход удалёнОтменить',
      0,
    ]);
    tapEach(UNDO);
    expect(snapshotLocalDb(app.db)).toEqual(before);
    expect(exercises()).toEqual(closed);
    expect(readWorkoutCount(LegPress.key)).toBe(1);
  });

  it('of the last one of the last exercise closes the screen, and «Отменить» brings the workout back', () => {
    app.seed(makeHistory([{ cards: [ROW] }]));
    openWorkout();
    tapEach(T.exercise(0));
    const before = snapshotLocalDb(app.db);
    tapEach(DELETE);
    expect(find(T.PastScreen)).toBeNull();
    expect(toast()).toBe('Тренировка удаленаОтменить');
    expect(find(T.None)).not.toBeNull();
    tapEach(UNDO);
    expect(snapshotLocalDb(app.db)).toEqual(before);
    tapEach(T.All, T.workout(pastWorkoutId(0)));
    expect(exercises()).toEqual(['Тяга гантели в наклоне30×10']);
  });

  it('of the last one leaves the screen as it was until «История» is there, and no tap on it does anything', () => {
    app.seed(makeHistory([{ cards: [ROW] }]));
    openWorkout();
    tapEach(T.exercise(0));
    const asItWas = byTestId(T.PastScreen).textContent;
    // The phone takes a moment to go back.
    const back = vi.spyOn(router, 'dismissTo').mockImplementation(() => undefined);
    const applied = app.applied();
    tapEach(DELETE);
    expect(back).toHaveBeenCalledOnce();
    expect(byTestId(T.PastScreen).textContent).toBe(asItWas);
    tapEach(DELETE, ADD, PART_TEST_ID.more(WEIGHT), T.Delete, FOLD);
    enter(FIELD, '35');
    expect(byTestId(T.PastScreen).textContent).toBe(asItWas);
    expect(app.applied()).toBe(applied + 1);
    expect(toast()).toBe('Тренировка удаленаОтменить');
    back.mockRestore();
  });
});
