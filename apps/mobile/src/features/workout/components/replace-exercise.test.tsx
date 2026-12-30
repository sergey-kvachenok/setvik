import {
  EXERCISE_TEST_ID,
  EXERCISE_TYPE,
  LIBRARY_TEST_ID,
  TABLE_NAME,
  WEIGHT_UNIT,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  besideLastAction,
  DEADLIFT,
  makeCatalog,
  makeHistory,
  makeRestTimer,
  makeSetTimer,
  makeSettings,
  makeWorkout,
  PLANK,
  SQUAT,
  TEST_ID,
  testIsoAt,
} from '@setvik/shared/testing';
import { router } from 'expo-router';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { failingDb } from '@/lib/db/testing/failing-db';
import { snapshotLocalDb } from '@/lib/db/testing/snapshot';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { seedCard, seedTimedCard, setId } from '@/testing/workout-cards';
import { stopPhoneTime } from '@/testing/phone-time';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { insteadOf } from '@/features/exercise-list';
import { NewWorkoutExercise } from './new-workout-exercise';
import { WorkoutScreen } from './workout-screen';

// «Заменить упражнение» (requirements 5.5), over the real dispatcher and SQLite.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Menu, MenuSheet, Replace, AddSheet, AddSearch, Create, offered, card } =
  EXERCISE_LIST_TEST_ID;
const { Complete, Line } = WORKOUT_TEST_ID;
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const FIVE = Array.from({ length: 5 }, () => [100, 5] as const);
const FRONT = {
  ...SQUAT,
  slug: 'front-squat',
  names: { ...SQUAT.names, ru: 'Фронтальный присед' },
};

let disk: ReturnType<typeof failingDb>;
let app: AppHarness;
let m: Mounted;
let squat: string;
const { find, byTestId, tap, tapTwice, typeIn } = gesturesOn(() => document.body);
const later = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapSlowly = (id: string) => {
  tap(id);
  later();
};
const said = () => find(TOAST_TEST_ID)?.textContent ?? '';
const stored = () => besideLastAction(snapshotLocalDb(disk));
const cards = () =>
  app
    .rows(TABLE_NAME.WorkoutExercises)
    .filter(({ workoutId }) => workoutId === TEST_ID.Workout)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
const setsOf = (cardId: string | undefined) =>
  app
    .rows(TABLE_NAME.WorkoutSets)
    .filter(({ workoutExerciseId }) => workoutExerciseId === cardId)
    .sort((a, b) => a.position - b.position)
    .map(({ weight, reps }) => [weight, reps]);
/** The workout with the sheet of the squat's «Заменить упражнение» over it. */
const openReplace = () => {
  openCard(squat);
  m = mountWithToasts(<WorkoutScreen />);
  tapSlowly(Menu);
  tapSlowly(Replace);
};
const replaceBy = (slug: string) => {
  openReplace();
  tapSlowly(EXERCISE_LIST_TEST_ID.FoldAll);
  tapTwice(offered(slug));
  later();
};

beforeEach(() => {
  stopPhoneTime();
  restartIds();
  forgetWorkoutUi();
  disk = failingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK, FRONT), disk);
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.mocked(router.push).mockReset();
  vi.mocked(router.dismissTo).mockReset();
});

describe('one of the library', () => {
  it('is chosen in the sheet of «+ Упражнение» under another title, in the place of «⋯»', () => {
    squat = seedCard(app, 0, SQUAT.slug, FIVE);
    openReplace();
    expect(find(MenuSheet)).toBeNull();
    expect(byTestId(AddSheet).textContent).toContain('Заменить «Присед» на…');
    tapSlowly(PART_TEST_ID.outside(AddSheet));
    expect([find(AddSheet), find(MenuSheet)]).toEqual([null, null]);
    expect(cards()).toMatchObject([{ exerciseSlug: SQUAT.slug }]);
  });

  it('stands in the place of the old one, open, with its best time, and «Отменить» brings all back', () => {
    app.seed(
      makeHistory([
        {
          cards: [
            {
              key: FRONT.slug,
              settings: { weightUnit: WEIGHT_UNIT.Kg },
              sets: Array.from({ length: 4 }, () => ({ weight: 70, reps: 6 })),
            },
          ],
        },
      ]),
    );
    squat = seedCard(app, 0, SQUAT.slug, FIVE);
    seedCard(app, 1, DEADLIFT.slug, [[100, 5]]);
    const before = stored();
    replaceBy(FRONT.slug);
    expect(find(AddSheet)).toBeNull();
    expect(said()).toContain('Заменено: Присед → Фронтальный присед');
    expect(cards().map(({ exerciseSlug }) => exerciseSlug)).toEqual([FRONT.slug, DEADLIFT.slug]);
    expect(setsOf(cards()[0]?.id)).toEqual([
      [70, 6],
      [70, 6],
      [70, 6],
      [70, 6],
    ]);
    expect(byTestId(card(0)).contains(byTestId(WORKOUT_TEST_ID.Set))).toBe(true);
    tapSlowly(UNDO);
    expect(stored()).toEqual(before);
    expect(byTestId(card(0)).textContent).toContain('Присед');
    expect(byTestId(card(0)).contains(byTestId(WORKOUT_TEST_ID.Set))).toBe(true);
  });

  it('that nobody set and did takes the repetitions left, and stands after an old one with done sets', () => {
    squat = seedCard(app, 0, SQUAT.slug, FIVE, [0, 1]);
    seedCard(app, 1, DEADLIFT.slug, [[100, 5]]);
    const rest = makeRestTimer({ setId: setId(0, 1) });
    app.seed({ [TABLE_NAME.CurrentTimer]: [rest] });
    const before = stored();
    replaceBy(FRONT.slug);
    expect(cards().map(({ exerciseSlug }) => exerciseSlug)).toEqual([
      SQUAT.slug,
      FRONT.slug,
      DEADLIFT.slug,
    ]);
    expect(setsOf(squat)).toEqual([
      [100, 5],
      [100, 5],
    ]);
    expect(setsOf(cards()[1]?.id)).toEqual([
      [null, 5],
      [null, 5],
      [null, 5],
    ]);
    expect(byTestId(Line).textContent).toBe('—×5 · —×5 · —×5');
    expect(app.rows(TABLE_NAME.CurrentTimer)).toEqual([]);
    tapSlowly(UNDO);
    expect(stored()).toEqual(before);
  });

  it('instead of an exercise whose set runs stops it, and «Отменить» lets it run on', () => {
    squat = seedTimedCard(app, 0, [{ timeSec: 60 }], { type: EXERCISE_TYPE.Time });
    const running = makeSetTimer({ setId: setId(0, 0), setStartsAt: testIsoAt(0) });
    app.seed({ [TABLE_NAME.CurrentTimer]: [running] });
    replaceBy(DEADLIFT.slug);
    expect(app.rows(TABLE_NAME.CurrentTimer)).toEqual([]);
    tapSlowly(UNDO);
    expect(app.rows(TABLE_NAME.CurrentTimer)).toEqual([running]);
  });

  it('that is refused is said over the workout and not under the sheet, and changes nothing', () => {
    squat = seedCard(app, 0, SQUAT.slug, FIVE);
    const before = stored();
    openReplace();
    tapSlowly(EXERCISE_LIST_TEST_ID.FoldAll);
    disk.failOnce(`INTO ${TABLE_NAME.WorkoutSets}`);
    tapSlowly(offered(FRONT.slug));
    expect(find(AddSheet)).toBeNull();
    expect(said()).toBe('Не получилось, ничего не изменено');
    expect(stored()).toEqual(before);
  });

  it('is not undone once a set of it was done, and nothing is lost', () => {
    squat = seedCard(app, 0, SQUAT.slug, [[100, 5]]);
    seedCard(app, 1, DEADLIFT.slug, [[100, 5]]);
    app.seed(makeHistory([{ cards: [{ key: FRONT.slug, sets: [{ weight: 70, reps: 6 }] }] }]));
    replaceBy(FRONT.slug);
    // The set is done while the toast still offers the way back.
    tapSlowly(Complete);
    const before = stored();
    tapSlowly(UNDO);
    expect(said()).toContain('Отменить не получилось');
    expect(stored()).toEqual(before);
  });
});

describe('a new one', () => {
  const openForm = (name: string) => {
    m = mountWithToasts(
      <NewWorkoutExercise workoutId={TEST_ID.Workout} name={name} entry={insteadOf(squat)} />,
    );
  };

  it('«Создать «…»» of the sheet opens the form that knows what it comes instead of', () => {
    squat = seedCard(app, 0, SQUAT.slug, FIVE);
    openReplace();
    typeIn(AddSearch, 'Гакк');
    tapSlowly(Create);
    const [href] = vi.mocked(router.push).mock.lastCall ?? [];
    const { searchParams } = new URL(href as string, 'http://x');
    expect(Object.fromEntries(searchParams)).toEqual({
      workoutId: TEST_ID.Workout,
      name: 'Гакк',
      replacedId: squat,
    });
  });

  it('comes with what is left of the old one, and «Отменить» leaves it in the library only', () => {
    squat = seedCard(app, 0, SQUAT.slug, FIVE);
    const before = cards();
    openForm('Гакк-машина');
    tapTwice(EXERCISE_TEST_ID.Save);
    later();
    const [created] = app.rows(TABLE_NAME.Exercises);
    expect(cards()).toMatchObject([{ exerciseId: created?.id, position: 0 }]);
    expect(setsOf(cards()[0]?.id)).toEqual(FIVE.map(() => [null, 5]));
    expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith('/workout');
    expect(said()).toContain('Заменено: Присед → Гакк-машина');
    tapSlowly(UNDO);
    expect(cards()).toEqual(before);
    expect(app.rows(TABLE_NAME.Exercises)).toMatchObject([{ name: 'Гакк-машина' }]);
  });

  it('that fails at the card is not created either, and the old one stays', () => {
    squat = seedCard(app, 0, SQUAT.slug, FIVE);
    openForm('Гакк-машина');
    const before = stored();
    disk.failOnce(`INTO ${TABLE_NAME.WorkoutSets}`);
    tapSlowly(EXERCISE_TEST_ID.Save);
    expect(stored()).toEqual(before);
    expect(said()).toContain('Не получилось, ничего не изменено');
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it('«Возможно, это» puts the exercise found in the same place', () => {
    squat = seedCard(app, 0, SQUAT.slug, FIVE);
    openForm('Становая тяга');
    tapSlowly(LIBRARY_TEST_ID.Lookalike);
    expect(cards()).toMatchObject([{ exerciseSlug: DEADLIFT.slug, position: 0 }]);
    expect(said()).toContain('Заменено: Присед → Становая тяга');
    expect(app.rows(TABLE_NAME.Exercises)).toEqual([]);
  });
});
