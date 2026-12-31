import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  EXERCISE_LIST_TEST_ID,
  SIDES,
  TABLE_NAME,
  WEIGHT_UNIT,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeHistory,
  makeSettings,
  makeWorkout,
  type PastCard,
  REFERENCE_EXERCISE,
  REFERENCE_HISTORY,
  SQUAT,
  TEST_NOW,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import type { ShippedCatalog } from '@/lib/db/catalog-store';
import { SHIPPED_CATALOG } from '@/lib/db/shipped-catalog';
import { createSqliteReadModel } from '@/lib/db/sqlite-read-model';
import { failingDb } from '@/lib/db/testing/failing-db';
import { registerHistory } from '@/lib/store/history-reader';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import { stopPhoneTime } from '@/testing/phone-time';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedSuperset, setId, type SetRow } from '@/testing/workout-cards';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// «Расч. максимум 118 кг ⓘ» and «Как считается» (requirements 5.2, 7.3), over the real dispatcher and SQLite. Today is 5 January.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
const reportError = vi.hoisted(() => vi.fn());
vi.mock('@/lib/errors/error-sink', async (original) => ({
  ...(await original<object>()),
  reportError,
}));

const { Set: SET, Complete, Foot, Rows, Maximum, MaximumSheet, Dots } = WORKOUT_TEST_ID;
const { card, within } = EXERCISE_LIST_TEST_ID;
const HOW = PART_TEST_ID.action(Maximum);
const SPREAD = PART_TEST_ID.toggle(Foot);
const WEIGHT = `${SET}-weight-field`;
const FIVES: readonly SetRow[] = [
  [100, 5],
  [100, 5],
  [100, 5],
];

let app: AppHarness;
let disk: ReturnType<typeof failingDb>;
/** Every query of the sets of the history. */
let asked: string[];
let m: Mounted | null;
const { find, byTestId, tap, enter } = gesturesOn(() => document.body);
const line = (id: string = Maximum) => find(id)?.textContent ?? null;

const later = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapSlowly = (id: string) => {
  tap(id);
  later();
};
const open = () => {
  m?.unmount();
  m = mountWithToasts(<WorkoutScreen />);
};
const undo = () => {
  tapSlowly(PART_TEST_ID.action(TOAST_TEST_ID));
};
const start = (catalog: ShippedCatalog = makeCatalog(1, SQUAT, DEADLIFT)) => {
  app = startAppHarness(catalog, disk);
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings({ restTimerEnabled: false })],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
};
/** A workout of the history with the squat. */
const past = (localDay: string, sets: PastCard['sets'], settings: PastCard['settings'] = {}) => ({
  workout: { localDay },
  cards: [{ key: SQUAT.slug, sets, settings }],
});
/** What the card at a place has besides what seedCard gives it. */
const setUp = (place: number, settings: Partial<WorkoutExercise>) => {
  app.seed({
    [TABLE_NAME.WorkoutExercises]: app
      .rows(TABLE_NAME.WorkoutExercises)
      .filter(({ position, workoutId }) => position === place && workoutId === makeWorkout().id)
      .map((row) => ({ ...row, ...settings })),
  });
};

beforeEach(() => {
  stopPhoneTime();
  reportError.mockReset();
  restartIds();
  forgetWorkoutUi();
  const db = openSettingsDb();
  asked = [];
  disk = failingDb({
    ...db,
    all: (sql, values) => {
      if (sql.includes('JOIN')) asked.push(sql);
      return db.all(sql, values);
    },
  });
  m = null;
});
afterEach(() => {
  m?.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('the number', () => {
  // The answers of reference-answers.ts, to 0.5: 114.8155… and 253.125; 39; 67.5×12 counts as 67.5×10, 90.
  it.each([
    ['Bench', WEIGHT_UNIT.Kg, '115 кг', '1 янв: 102,1×5', '102,1 × 36 / (37 − 5) ≈ 115 кг'],
    ['Bench', WEIGHT_UNIT.Lb, '253 lb', '1 янв: 225×5', '225 × 36 / (37 − 5) ≈ 253 lb'],
    ['Row', WEIGHT_UNIT.Kg, '39 кг', '22 дек 2025: 32,5×7', '32,5 × 36 / (37 − 7) = 39 кг'],
    [
      'LegPress',
      WEIGHT_UNIT.Kg,
      '90 кг',
      '10 дек 2025: 67,5×12, считается как 67,5×10',
      '67,5 × 36 / (37 − 10) = 90 кг',
    ],
  ] as const)(
    'of %s in %s is that of the reference history: %s',
    (name, weightUnit, number, best, calculation) => {
      start(SHIPPED_CATALOG);
      app.seed(REFERENCE_HISTORY);
      seedCard(app, 0, REFERENCE_EXERCISE[name].key, [[10, 5]]);
      setUp(0, { weightUnit });
      open();
      expect(line()).toBe(`Расч. максимум ${number}`);
      tapSlowly(HOW);
      const said = byTestId(MaximumSheet).textContent.replaceAll('\u00A0', ' ');
      expect(said).toContain(`Лучший подход ${best}`);
      expect(said).toContain(calculation);
    },
  );

  it('changes with a stronger set at once, with its edit and its deletion, and «Отменить» brings it back', () => {
    start();
    app.seed(makeHistory([past('2026-01-01', [{ weight: 100, reps: 5 }])]));
    seedCard(app, 0, SQUAT.slug, FIVES);
    open();
    expect(line()).toBe('Расч. максимум 112,5 кг');
    const before = asked.length;
    enter(WEIGHT, '110');
    // Not done yet.
    expect(line()).toBe('Расч. максимум 112,5 кг');
    tapSlowly(Complete);
    // 123.75.
    expect(line()).toBe('Расч. максимум 124 кг');
    tapSlowly(PART_TEST_ID.row(Dots, 0));
    enter(WEIGHT, '120');
    expect(line()).toBe('Расч. максимум 135 кг');
    tapSlowly(PART_TEST_ID.delete(SET));
    expect(line()).toBe('Расч. максимум 112,5 кг');
    undo();
    expect(line()).toBe('Расч. максимум 135 кг');
    expect(asked).toHaveLength(before);
  });

  it('is the same after a start of the app', () => {
    start();
    app.seed(makeHistory([past('2026-01-01', [{ weight: 100, reps: 5 }])]));
    seedCard(app, 0, SQUAT.slug, [[110, 5], ...FIVES], [0]);
    open();
    expect(line()).toBe('Расч. максимум 124 кг');
    m?.unmount();
    m = null;
    app.stop();
    forgetWorkoutUi();
    app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT), disk);
    app.seed({});
    open();
    expect(line()).toBe('Расч. максимум 124 кг');
  });

  it('counts the sets of both cards of the exercise, and of none under another type', () => {
    start();
    app.seed(makeHistory([past('2026-01-01', [{ weight: 300, reps: 5 }], { type: 'bodyweight' })]));
    seedCard(app, 0, SQUAT.slug, [[120, 5]], [0]);
    seedCard(app, 1, SQUAT.slug, FIVES);
    seedCard(app, 2, DEADLIFT.slug, [[200, 5]], [0]);
    open();
    expect(byTestId(card(1)).contains(find(Maximum))).toBe(true);
    expect(line()).toBe('Расч. максимум 135 кг');
  });
});

describe('the line', () => {
  it('is not there for an exercise that was never done, until its first «Готово»', () => {
    start();
    seedCard(app, 0, SQUAT.slug, FIVES);
    open();
    expect([find(Maximum), find(HOW)]).toEqual([null, null]);
    // The arrow is there without it.
    expect(find(SPREAD)).not.toBeNull();
    tapSlowly(Complete);
    expect(line()).toBe('Расч. максимум 112,5 кг');
    tapSlowly(HOW);
    expect(byTestId(MaximumSheet).textContent).toContain('Лучший подход сегодня: 100×5');
  });

  it('is of «Вес × повторы» only', () => {
    start();
    seedCard(app, 0, SQUAT.slug, FIVES, [0]);
    setUp(0, { type: 'bodyweight' });
    open();
    expect(find(SPREAD)).not.toBeNull();
    expect(find(Maximum)).toBeNull();
  });

  it('when the history cannot be read is not there, and that is told once', () => {
    start();
    app.seed(makeHistory([past('2026-01-01', [{ weight: 100, reps: 5 }])]));
    seedCard(app, 0, SQUAT.slug, FIVES);
    disk.failOnce('MAX(');
    open();
    expect(line()).toBeNull();
    tapSlowly(SPREAD);
    tapSlowly(PART_TEST_ID.toggle(Rows));
    // The best of today alone is not the best of all time.
    tapSlowly(Complete);
    expect(line()).toBeNull();
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      'history_read',
      expect.any(String),
      expect.any(Error),
    );
  });

  it('stands under «+ Подход» of a set that is alone, and under the spread sets', () => {
    start();
    app.seed(makeHistory([past('2026-01-01', [{ weight: 100, reps: 5 }])]));
    seedCard(app, 0, SQUAT.slug, [[60, 5]]);
    open();
    const isAfter = (id: string) =>
      byTestId(id).compareDocumentPosition(byTestId(Maximum)) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(isAfter(PART_TEST_ID.add(Rows))).toBeTruthy();
    tapSlowly(PART_TEST_ID.add(Rows));
    expect(isAfter(SPREAD)).toBeFalsy();
    tapSlowly(SPREAD);
    expect(isAfter(PART_TEST_ID.add(Rows))).toBeTruthy();
  });

  it('in a superset is at the open exercise and at the one that is spread beside it, and on no closed card', () => {
    start();
    const squat = seedCard(app, 0, SQUAT.slug, FIVES, [0]);
    seedSuperset(app, [squat, seedCard(app, 1, DEADLIFT.slug, [[80, 5], ...FIVES], [0])]);
    seedCard(app, 2, SQUAT.slug, FIVES, [0]);
    openCard(squat);
    open();
    const count = () => document.body.textContent.split('Расч. максимум').length - 1;
    expect(count()).toBe(1);
    tapSlowly(card(1));
    expect(line()).toBe('Расч. максимум 112,5 кг');
    expect(line(within(1, Maximum))).toBe('Расч. максимум 90 кг');
    expect(count()).toBe(2);
  });

  it('is read once for each exercise in a workout, and drawn alone when only it changes', () => {
    start();
    app.seed(makeHistory([past('2026-01-01', [{ weight: 100, reps: 5 }])]));
    seedCard(app, 0, SQUAT.slug, [[120, 5]], [0]);
    seedCard(app, 1, SQUAT.slug, FIVES);
    registerHistory(createSqliteReadModel(disk));
    asked.length = 0;
    open();
    const ofMaximum = () => asked.filter((sql) => sql.includes('MAX('));
    expect(ofMaximum()).toHaveLength(1);
    tapSlowly(card(0));
    tapSlowly(card(1));
    expect(ofMaximum()).toHaveLength(1);
    m?.reset();
    act(() => {
      app.dispatch({
        kind: COMMAND_KIND.EditWorkoutSet,
        payload: { id: setId(0, 0), weight: 130 },
      });
    });
    expect(line()).toBe('Расч. максимум 146,5 кг');
    // The card whose set changed, and the line in the open one: not the open card.
    expect([...(m?.renders ?? [])].sort()).toEqual([
      ['MaximumLine', 1],
      ['WorkoutCard', 1],
    ]);
  });
});

describe('«Как считается»', () => {
  it('has the words of the requirements, the last day of a set that was repeated, and «Понятно»', () => {
    start();
    const set = [{ weight: 105, reps: 5 }];
    app.seed(makeHistory([past('2025-11-01', set), past('2025-11-23', set)]));
    seedCard(app, 0, SQUAT.slug, [[105, 5], ...FIVES]);
    open();
    expect(labelOf(byTestId(Maximum))).toBe('Расчётный максимум 118 кг');
    expect(labelOf(byTestId(HOW))).toBe('Как считается: Расчётный максимум');
    tapSlowly(HOW);
    const texts = [...byTestId(MaximumSheet).querySelectorAll('[dir]')].map(({ textContent }) =>
      textContent.replaceAll('\u00A0', ' '),
    );
    expect(texts).toEqual([
      'Расчётный максимум',
      'Сколько вы, вероятно, поднимете на один раз. Это оценка, а не проверенный вес.',
      'Вес × 36 / (37 − повторы)',
      'Лучший подход 23 ноя 2025: 105×5',
      '105 × 36 / (37 − 5) ≈ 118 кг',
      'Подход длиннее 10 повторов считается как 10: дальше оценка неточная.',
      'Если в подходе оставались силы, настоящий максимум, скорее всего, выше.',
      'Формула Бжицки, 1993',
      'Понятно',
    ]);
    tapSlowly(PART_TEST_ID.action(MaximumSheet));
    expect(find(MaximumSheet)).toBeNull();
    // The same set today is the later one.
    tapSlowly(Complete);
    tapSlowly(HOW);
    expect(byTestId(MaximumSheet).textContent).toContain('Лучший подход сегодня: 105×5');
  });

  it('says which side counts when the two are different', () => {
    start();
    const apart = { sides: SIDES.Apart };
    const set = { weight: 30, reps: null, repsLeft: 12, repsRight: 8, doneAt: TEST_NOW };
    app.seed(makeHistory([past('2025-12-08', [set], apart)]));
    seedCard(app, 0, SQUAT.slug, FIVES);
    open();
    tapSlowly(HOW);
    const said = byTestId(MaximumSheet).textContent.replaceAll('\u00A0', ' ');
    expect(said).toContain('Лучший подход 8 дек 2025: 30×12/8');
    // 37.24…
    expect(said).toContain('30 × 36 / (37 − 8) ≈ 37 кг');
    expect(said).toContain('Стороны отдельно: считается слабая.');
  });
});
