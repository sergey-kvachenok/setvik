import {
  EXERCISE_TEST_ID,
  TABLE_NAME,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeRestTimer,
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
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedSuperset, seedTimedCard, setId } from '@/testing/workout-cards';
import { stopPhoneTime } from '@/testing/phone-time';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { inSupersetWith } from '@/features/exercise-list';
import { NewWorkoutExercise } from './new-workout-exercise';
import { WorkoutScreen } from './workout-screen';

// «Суперсет с…» and «Убрать из суперсета» (requirements 5.6), over the real dispatcher and SQLite. Where each
// exercise comes to: apply-supersets.test.ts of the shared package.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const {
  Menu,
  SupersetWith,
  SupersetLeave,
  SupersetSheet,
  SupersetFromLibrary,
  AddSheet,
  AddSearch,
  Create,
  FoldAll,
  offered,
  partner,
  card,
} = EXERCISE_LIST_TEST_ID;
const { Set: SET } = WORKOUT_TEST_ID;
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const SETS = [
  [80, 8],
  [80, 8],
] as const;
const LUNGE = {
  ...SQUAT,
  slug: 'lunge',
  names: { ...SQUAT.names, ru: 'Выпады' },
};

let disk: ReturnType<typeof failingDb>;
let app: AppHarness;
let m: Mounted;
let squat: string;
const { find, byTestId, all, tap, typeIn } = gesturesOn(() => document.body);
const tapSlowly = (id: string) => {
  tap(id);
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const said = () => find(TOAST_TEST_ID)?.textContent ?? '';
/** The exercises in their order, those of a superset with a plus before them. */
const stored = () =>
  app
    .rows(TABLE_NAME.WorkoutExercises)
    .filter(({ workoutId, position }) => workoutId === TEST_ID.Workout && position !== null)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map(
      ({ exerciseSlug, isWithPrevious }) => `${isWithPrevious ? '+' : ''}${exerciseSlug ?? 'own'}`,
    )
    .join(' ');
const open = (cardId: string) => {
  openCard(cardId);
  m = mountWithToasts(<WorkoutScreen />);
};
const openMenu = (cardId: string, item: string) => {
  open(cardId);
  tapSlowly(Menu);
  tapSlowly(item);
};
const isOpenIn = (place: number) => byTestId(card(place)).contains(byTestId(SET));

beforeEach(() => {
  stopPhoneTime();
  restartIds();
  forgetWorkoutUi();
  disk = failingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK, LUNGE), disk);
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
  squat = seedCard(app, 0, SQUAT.slug, SETS);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.mocked(router.push).mockReset();
  vi.mocked(router.dismissTo).mockReset();
});

describe('«Суперсет с…»', () => {
  it('offers every other exercise, one of a superset by its letter, and joins with a tap', () => {
    const deadlift = seedCard(app, 1, DEADLIFT.slug, SETS);
    const plank = seedTimedCard(app, 2, [{ timeSec: 20 }]);
    seedSuperset(app, [deadlift, plank]);
    openMenu(squat, SupersetWith);
    expect(byTestId(SupersetSheet).textContent).toContain('Суперсет: «Присед» +…');
    expect(byTestId(SupersetSheet).textContent).toContain('по очереди: А1, Б1, А2, Б2…');
    expect(all('exercises-superset-with-').map(labelOf)).toEqual([
      'А. Становая тяга, в суперсете',
      'Б. Планка, в суперсете',
    ]);
    tapSlowly(partner(2));
    expect(find(SupersetSheet)).toBeNull();
    expect(said()).toContain('Суперсет: Становая тяга + Планка + Присед');
    expect(stored()).toBe('deadlift +plank +squat');
    // It was there already, so it goes on where its turn is.
    expect(isOpenIn(0)).toBe(true);
  });

  it('makes a new one open at its first exercise with a set to do, and «Отменить» takes it apart', () => {
    seedCard(app, 1, DEADLIFT.slug, SETS);
    const plank = seedTimedCard(app, 2, [{ timeSec: 20 }]);
    openMenu(plank, SupersetWith);
    tapSlowly(partner(0));
    expect(said()).toContain('Суперсет: Присед + Планка');
    expect(stored()).toBe('squat +plank deadlift');
    expect(isOpenIn(0)).toBe(true);
    tapSlowly(UNDO);
    expect(stored()).toBe('squat deadlift plank');
  });

  it('does not offer the exercises of its own superset', () => {
    const deadlift = seedCard(app, 1, DEADLIFT.slug, SETS);
    seedTimedCard(app, 2, [{ timeSec: 20 }]);
    seedSuperset(app, [squat, deadlift]);
    openMenu(squat, SupersetWith);
    expect(all('exercises-superset-with-').map(labelOf)).toEqual(['Планка']);
  });

  it('with nothing to join is the search of the library at once, and one tap adds and joins', () => {
    openMenu(squat, SupersetWith);
    expect(find(SupersetSheet)).toBeNull();
    expect(byTestId(AddSheet).textContent).toContain('Суперсет: «Присед» +…');
    tapSlowly(FoldAll);
    tapSlowly(offered(LUNGE.slug));
    expect(find(AddSheet)).toBeNull();
    expect(said()).toContain('Суперсет: Присед + Выпады');
    expect(stored()).toBe('squat +lunge');
    expect(isOpenIn(0)).toBe(true);
    tapSlowly(UNDO);
    expect(stored()).toBe('squat');
    expect(isOpenIn(0)).toBe(true);
  });

  it('«+ Из библиотеки» adds to the end of the superset, not of the workout', () => {
    const deadlift = seedCard(app, 1, DEADLIFT.slug, SETS);
    seedTimedCard(app, 2, [{ timeSec: 20 }]);
    seedSuperset(app, [squat, deadlift]);
    openMenu(squat, SupersetWith);
    tapSlowly(SupersetFromLibrary);
    tapSlowly(FoldAll);
    tapSlowly(offered(LUNGE.slug));
    expect(said()).toContain('Суперсет: Присед + Становая тяга + Выпады');
    expect(stored()).toBe('squat +deadlift +lunge plank');
  });

  it('one that is created goes to the library and there, and «Отменить» leaves it in the library only', () => {
    openMenu(squat, SupersetWith);
    typeIn(AddSearch, 'Гакк');
    tapSlowly(Create);
    const [href] = vi.mocked(router.push).mock.lastCall ?? [];
    const { searchParams } = new URL(href as string, 'http://x');
    expect(Object.fromEntries(searchParams)).toEqual({
      workoutId: TEST_ID.Workout,
      name: 'Гакк',
      partnerId: squat,
    });
    m.unmount();
    m = mountWithToasts(
      <NewWorkoutExercise workoutId={TEST_ID.Workout} name="Гакк" entry={inSupersetWith(squat)} />,
    );
    tapSlowly(EXERCISE_TEST_ID.Save);
    expect(said()).toContain('Суперсет: Присед + Гакк');
    expect(stored()).toBe('squat +own');
    tapSlowly(UNDO);
    expect(stored()).toBe('squat');
    expect(app.rows(TABLE_NAME.Exercises)).toMatchObject([{ name: 'Гакк' }]);
  });

  it('that fails at the last step leaves nothing of it', () => {
    openMenu(squat, SupersetWith);
    tapSlowly(FoldAll);
    disk.failOnce(`INTO ${TABLE_NAME.WorkoutSets}`);
    tapSlowly(offered(LUNGE.slug));
    expect(said()).toBe('Не получилось, ничего не изменено');
    expect(stored()).toBe('squat');
  });
});

describe('«Убрать из суперсета»', () => {
  it('is not there for an exercise that stands alone', () => {
    open(squat);
    tapSlowly(Menu);
    expect([find(SupersetWith) === null, find(SupersetLeave)]).toEqual([false, null]);
  });

  it('puts the exercise right after it, open as it was, and touches no rest', () => {
    const deadlift = seedCard(app, 1, DEADLIFT.slug, SETS, [0]);
    const plank = seedTimedCard(app, 2, [{ timeSec: 20 }]);
    seedSuperset(app, [squat, deadlift, plank]);
    const rest = makeRestTimer({ setId: setId(1, 0), restEndsAt: testIsoAt(90) });
    app.seed({ [TABLE_NAME.CurrentTimer]: [rest] });
    openMenu(squat, SupersetLeave);
    expect(said()).toBe('Убрано из суперсета');
    expect(stored()).toBe('deadlift +plank squat');
    expect(isOpenIn(2)).toBe(true);
    expect(app.rows(TABLE_NAME.CurrentTimer)).toMatchObject([rest]);
  });

  it('of two leaves none', () => {
    const deadlift = seedCard(app, 1, DEADLIFT.slug, SETS);
    seedSuperset(app, [squat, deadlift]);
    openMenu(deadlift, SupersetLeave);
    expect(stored()).toBe('squat deadlift');
    expect(find(EXERCISE_LIST_TEST_ID.SupersetHead)).toBeNull();
  });
});
