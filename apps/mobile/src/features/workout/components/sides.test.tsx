import {
  EXERCISE_LIST_TEST_ID,
  LOCALE,
  SIDES,
  TABLE_NAME,
  WEIGHT_UNIT,
  WORKOUT_TEST_ID,
  type WorkoutSet,
} from '@setvik/shared/model';
import {
  makeCatalog,
  makeHistory,
  makeSettings,
  makeWorkout,
  type PastCard,
  PLANK,
  SQUAT,
  TEST_ID,
  TEST_NOW,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedTimedCard } from '@/testing/workout-cards';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// The sides apart on the screen of the workout (requirements 5.5, «5.2б»), over the real dispatcher and SQLite. What the
// commands do with them: apply-workout-sides.test.ts.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Set: SET, Complete, Line, Rows, LastTime, Sides, Dots, numbers } = WORKOUT_TEST_ID;
const { Menu, MenuSheet } = EXERCISE_LIST_TEST_ID;
const { WorkoutExercises, WorkoutSets, ExerciseEdits } = TABLE_NAME;
const LINE = PART_TEST_ID.toggle(Line);
const [APART, TOGETHER] = [`${Sides}-${SIDES.Apart}`, `${Sides}-${SIDES.Together}`];
const [WEIGHT, REPS, LEFT, RIGHT] = ['weight', 'reps', 'repsLeft', 'repsRight'].map(
  (field) => `${SET}-${field}-field`,
) as [string, string, string, string];

let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap, typeIn, enter } = gesturesOn(() => document.body);
const tapSlowly = (id: string) => {
  tap(id);
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const open = () => {
  m = mountWithToasts(<WorkoutScreen />);
};
const line = () => byTestId(Line).textContent;
const message = () => find(TOAST_TEST_ID)?.textContent;
const shown = (id: string) => (byTestId(id) as HTMLInputElement).value;
const isInactive = (id: string) => byTestId(id).getAttribute('aria-disabled') === 'true';
const isChosen = (id: string) => byTestId(id).getAttribute('aria-selected') === 'true';
const inLibrary = () => app.rows(ExerciseEdits).map(({ sides }) => sides);
/** The repetitions of each set of today as they are stored: the one number, the left, the right. */
const reps = () =>
  app
    .rows(WorkoutSets)
    .filter(({ workoutExerciseId }) =>
      app
        .rows(WorkoutExercises)
        .some(({ id, workoutId }) => id === workoutExerciseId && workoutId === TEST_ID.Workout),
    )
    .toSorted((a, b) => a.position - b.position)
    .map((set) => [set.reps, set.repsLeft, set.repsRight]);
/** «Стороны» in «⋯» of the exercise that is open. */
const choose = (id: string) => {
  tapSlowly(Menu);
  tapSlowly(id);
};

type SidesOfSet = readonly [left: number | null, right: number | null];
/** A card of 20 kg with the sides apart; the sets at the places `done` are done. */
const seedApart = (sets: readonly SidesOfSet[], done: readonly number[] = []) => {
  const id = seedCard(
    app,
    0,
    SQUAT.slug,
    sets.map(() => [20, null] as const),
  );
  const card = app.rows(WorkoutExercises).find((row) => row.id === id);
  if (card === undefined) throw new Error(`no card ${id}`);
  const rows = app.rows(WorkoutSets).filter((set) => set.workoutExerciseId === id);
  app.seed({
    [WorkoutExercises]: [{ ...card, sides: SIDES.Apart }],
    [WorkoutSets]: rows.map((set): WorkoutSet => {
      const [repsLeft, repsRight] = sets[set.position] ?? [null, null];
      const doneAt = done.includes(set.position) ? TEST_NOW : null;
      return { ...set, repsLeft, repsRight, doneAt };
    }),
  });
};
const seedPast = (sets: PastCard['sets'], settings: PastCard['settings'] = {}) => {
  app.seed(
    makeHistory([
      {
        workout: { localDay: '2026-01-05' },
        cards: [{ key: SQUAT.slug, sets, settings: { weightUnit: WEIGHT_UNIT.Kg, ...settings } }],
      },
    ]),
  );
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  restartIds();
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, PLANK), openSettingsDb());
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('«Стороны» in «⋯»', () => {
  it('«Отдельно» gives every set not done both numbers at once, and the library remembers it', () => {
    seedCard(
      app,
      0,
      SQUAT.slug,
      [
        [20, 10],
        [20, 10],
      ],
      [0],
    );
    open();
    tapSlowly(Menu);
    expect([isChosen(TOGETHER), isChosen(APART)]).toEqual([true, false]);
    expect(labelOf(byTestId(APART))).toBe('Стороны: Отдельно');
    expect(byTestId(MenuSheet).textContent).toContain(
      'Отдельно — у подхода свои повторы для левой и правой стороны. Запомнится и в библиотеке.',
    );
    tapSlowly(APART);
    expect(find(MenuSheet)).toBeNull();
    // Nothing is lost, so there is no «Отменить».
    expect(message()).toBe('Стороны отдельно');
    expect(reps()).toEqual([
      [10, null, null],
      [null, 10, 10],
    ]);
    expect(inLibrary()).toEqual(['apart']);
    expect([find(REPS), shown(LEFT), shown(RIGHT)]).toEqual([null, '10', '10']);
    // Equal sides look as one number.
    expect(line()).toBe('20×10 · 20×10');
    tapSlowly(Menu);
    expect(isChosen(APART)).toBe(true);
  });

  it('«Вместе» leaves the weaker side of a set not done, and «Отменить» brings back both numbers and the library', () => {
    seedCard(app, 0, SQUAT.slug, [
      [20, 10],
      [20, 10],
    ]);
    open();
    choose(APART);
    tapSlowly(Complete);
    enter(RIGHT, '8');
    choose(TOGETHER);
    expect(message()).toBe('Стороны вместеОтменить');
    const doneSet = [null, 10, 10];
    expect([reps(), inLibrary()]).toEqual([[doneSet, [8, null, null]], []]);
    tapSlowly(PART_TEST_ID.action(TOAST_TEST_ID));
    expect([reps(), inLibrary()]).toEqual([[doneSet, [null, 10, 8]], ['apart']]);
  });

  it('the choice that is there already closes the sheet and changes nothing', () => {
    seedApart([[10, 8]]);
    open();
    choose(APART);
    expect([find(MenuSheet), message(), inLibrary()]).toEqual([null, undefined, []]);
    expect(reps()).toEqual([[null, 10, 8]]);
  });

  it('is not offered for an exercise with a time', () => {
    seedTimedCard(app, 0, [{ timeSec: 60 }]);
    open();
    tapSlowly(Menu);
    expect([find(MenuSheet) === null, find(Sides)]).toEqual([false, null]);
  });
});

describe('a set with the sides apart', () => {
  it('has a row for each side; a number changes only its own, of this set alone', () => {
    seedApart([
      [10, 10],
      [10, 10],
    ]);
    open();
    expect(byTestId(SET).textContent).toMatch(/Левая.*Правая/);
    expect(byTestId(SET).textContent).not.toContain('Повторы');
    enter(RIGHT, '8');
    expect(reps()).toEqual([
      [null, 10, 8],
      [null, 10, 10],
    ]);
    expect(line()).toBe('20×10/8 · 20×10');
  });

  it('«Готово» is inactive while either side is empty, and passes each number on to its own side', () => {
    seedApart([
      [null, null],
      [null, 12],
      [null, null],
    ]);
    open();
    expect(isInactive(Complete)).toBe(true);
    enter(LEFT, '10');
    expect([isInactive(Complete), line()]).toEqual([true, '20×10/— · 20×—/12 · 20×—']);
    // The one that is still being typed counts.
    typeIn(RIGHT, '8');
    expect(isInactive(Complete)).toBe(false);
    tapSlowly(Complete);
    expect(reps()).toEqual([
      [null, 10, 8],
      [null, 10, 12],
      [null, 10, 8],
    ]);
  });

  it('stands in the list under «лев» and «прав», and TalkBack says the sides as words', () => {
    seedApart(
      [
        [10, 8],
        [10, 10],
      ],
      [0],
    );
    open();
    expect(line()).toBe('20×10/8 · 20×10');
    expect(labelOf(byTestId(LINE))).toBe(
      'Все подходы: Подход 1, сделан: 20×левая 10, правая 8; Подход 2: 20×10',
    );
    tapSlowly(LINE);
    expect(byTestId(Rows).textContent).toMatch(/^#кглевправ/);
    const row = byTestId(PART_TEST_ID.row(Rows, 0));
    expect(row.textContent).toBe('120108');
    expect(labelOf(row)).toBe('Подход 1, сделан: Вес, кг 20; Левая 10; Правая 8');
  });

  it.each([
    [LOCALE.En, /Left.*Right/, 'left 10, right 8'],
    [LOCALE.Pl, /Lewa.*Prawa/, 'lewa 10, prawa 8'],
  ])('speaks the language of the app: %s', (locale, names, said) => {
    app.seed({ [TABLE_NAME.UserSettings]: [makeSettings({ locale })] });
    seedApart([
      [10, 8],
      [10, 10],
    ]);
    open();
    expect(byTestId(SET).textContent).toMatch(names);
    expect(labelOf(byTestId(LINE))).toContain(`20×${said}`);
  });
});

describe('a card with sets of both kinds', () => {
  const ROW = (index: number) => PART_TEST_ID.row(Rows, index);
  const DOT = (index: number) => PART_TEST_ID.row(Dots, index);

  it('a done set with the sides apart is opened, corrected and saved by both rows, though the card has one number', () => {
    seedApart(
      [
        [10, 8],
        [10, 10],
      ],
      [0],
    );
    open();
    choose(TOGETHER);
    // The set to do is open, with its one number.
    expect([shown(REPS), find(LEFT)]).toEqual(['10', null]);
    tapSlowly(DOT(0));
    expect([find(REPS), shown(LEFT), shown(RIGHT)]).toEqual([null, '10', '8']);
    expect([byTestId(Complete).textContent, isInactive(Complete)]).toEqual(['Сохранить', false]);
    // Emptied and typed anew it keeps both rows; without a number it is not saved.
    typeIn(RIGHT, '');
    expect([shown(LEFT), shown(RIGHT), isInactive(Complete)]).toEqual(['10', '', true]);
    typeIn(RIGHT, '9');
    expect([shown(LEFT), isInactive(Complete)]).toEqual(['10', false]);
    tapSlowly(Complete);
    expect(message()).toBe('Подход 1 сохранён');
    expect(reps()).toEqual([
      [null, 10, 9],
      [10, null, null],
    ]);
  });

  it('a done set with one number keeps its one row, though the card has the sides apart', () => {
    seedCard(
      app,
      0,
      SQUAT.slug,
      [
        [20, 10],
        [20, 10],
      ],
      [0],
    );
    open();
    choose(APART);
    tapSlowly(DOT(0));
    expect([shown(REPS), find(LEFT), isInactive(Complete)]).toEqual(['10', null, false]);
    typeIn(REPS, '');
    expect([shown(REPS), find(LEFT), isInactive(Complete)]).toEqual(['', null, true]);
    enter(REPS, '9');
    expect(reps()).toEqual([
      [9, null, null],
      [null, 10, 10],
    ]);
  });

  it('is a list with one column «повт», where a set by the sides has both numbers, equal ones too', () => {
    seedApart(
      [
        [5, 5],
        [6, 4],
        [5, 5],
        [5, 5],
      ],
      [0, 1],
    );
    open();
    choose(TOGETHER);
    // A line has one number for equal sides; the list has both.
    expect(line()).toBe('20×5 · 20×6/4 · 20×5 · 20×5');
    tapSlowly(LINE);
    expect(byTestId(Rows).textContent).toMatch(/^#кгповт/);
    expect([0, 1, 3].map((index) => byTestId(ROW(index)).textContent)).toEqual([
      '1205/5',
      '2206/4',
      '4205',
    ]);
    expect([0, 3].map((index) => labelOf(byTestId(ROW(index))))).toEqual([
      'Подход 1, сделан: Вес, кг 20; Левая 5; Правая 5',
      'Подход 4: Вес, кг 20; Повторы 5',
    ]);
  });

  it('a set to do by the sides stands there too, with the number that is there', () => {
    seedCard(
      app,
      0,
      SQUAT.slug,
      [
        [20, 5],
        [20, 5],
        [20, null],
      ],
      [0],
    );
    open();
    choose(APART);
    tapSlowly(LINE);
    expect(byTestId(Rows).textContent).toMatch(/^#кгповт/);
    expect([0, 2].map((index) => byTestId(ROW(index)).textContent)).toEqual(['1205', '320—/—']);
    // Once no set has one number alone, each side has its column.
    tapSlowly(ROW(0));
    tapSlowly(PART_TEST_ID.delete(SET));
    tapSlowly(LINE);
    expect(byTestId(Rows).textContent).toMatch(/^#кглевправ/);
  });
});

describe('a past time', () => {
  const APART_TIME = [
    { weight: 20, reps: null, repsLeft: 10, repsRight: 8 },
    { weight: 20, reps: null, repsLeft: 10, repsRight: 10 },
  ];

  it('is written as it was done, though the exercise has one number now', () => {
    seedPast(APART_TIME, { sides: SIDES.Apart });
    seedCard(app, 0, SQUAT.slug, [
      [20, 8],
      [20, 10],
    ]);
    open();
    tapSlowly(LINE);
    const last = byTestId(LastTime);
    expect(last.textContent).toBe('Прошлый раз, 5 янв: 20×10/8 · 20×10');
    expect(last.querySelector('[aria-label]')?.getAttribute('aria-label')).toBe(
      'Прошлый раз, 5 янв: 20×левая 10, правая 8 · 20×10',
    );
    tapSlowly(Menu);
    const row = byTestId(numbers('last'));
    expect(row.textContent).toContain('20×10/8 · 20×10');
    expect(labelOf(row)).toBe('Как в прошлый раз, 5 янв. 20×левая 10, правая 8 · 20×10');
    // Without the sides the numbers it gives are those of the weaker one.
    tapSlowly(numbers('last'));
    expect(reps()).toEqual([
      [8, null, null],
      [10, null, null],
    ]);
  });

  it('gives each side its own number, and of one number the same to both', () => {
    seedPast([...APART_TIME, { weight: 20, reps: 9 }], { sides: SIDES.Apart });
    seedApart([[null, null]]);
    open();
    choose(numbers('last'));
    expect(reps()).toEqual([
      [null, 10, 8],
      [null, 10, 10],
      [null, 9, 9],
    ]);
    expect([shown(WEIGHT), shown(LEFT), shown(RIGHT)]).toEqual(['20', '10', '8']);
  });
});
