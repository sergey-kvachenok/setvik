import { APP_ROUTES, EXERCISE_TEST_ID, LIBRARY_TEST_ID, TABLE_NAME } from '@setvik/shared/model';
import { makeCatalog, makeProgramExercise, PLANK, SQUAT, testUuid } from '@setvik/shared/testing';
import { router } from 'expo-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { TOAST_TEST_ID } from '@/components/ui';
import { AT_THE_END, inSupersetWith, insteadOf } from '@/features/exercise-list';
import { failingDb } from '@/lib/db/testing/failing-db';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { seedPrograms, SPLIT_WORKOUTS } from '@/testing/seed-programs';

import { NewProgramExercise } from './new-program-exercise';

// The form of a new exercise opened from a workout of a program (requirements 6.2), over the real dispatcher and SQLite.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Save } = EXERCISE_TEST_ID;
const { Lookalike } = LIBRARY_TEST_ID;
const NAME = 'Жим в Смите';
const LEGS = SPLIT_WORKOUTS[0]?.id ?? '';
const [SQUAT_ROW, PLANK_ROW] = [testUuid(500), testUuid(501)];

let app: AppHarness;
let disk: ReturnType<typeof failingDb>;
let m: Mounted;
const { find, tap, tapTwice } = gesturesOn(() => document.body);
const open = (entry = AT_THE_END, name = NAME) => {
  m = mountWithToasts(<NewProgramExercise programWorkoutId={LEGS} name={name} entry={entry} />);
};
const said = () => find(TOAST_TEST_ID)?.textContent;
/** The exercises of the workout in their order, those of a superset with a plus before them. */
const stored = () =>
  app
    .rows(TABLE_NAME.ProgramExercises)
    .toSorted((a, b) => a.position - b.position)
    .map(
      ({ exerciseSlug, isWithPrevious }) => `${isWithPrevious ? '+' : ''}${exerciseSlug ?? 'own'}`,
    )
    .join(' ');

beforeEach(() => {
  vi.useFakeTimers();
  restartIds();
  disk = failingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, PLANK), disk);
  seedPrograms(app);
  app.seed({
    [TABLE_NAME.ProgramExercises]: [
      makeProgramExercise({
        id: SQUAT_ROW,
        programWorkoutId: LEGS,
        exerciseSlug: SQUAT.slug,
        exerciseId: null,
      }),
      makeProgramExercise({
        id: PLANK_ROW,
        programWorkoutId: LEGS,
        position: 1,
        exerciseSlug: PLANK.slug,
        exerciseId: null,
      }),
    ],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.mocked(router.dismissTo).mockReset();
});

it('«Создать» puts it into the library and at the end of the workout, once for two fast taps', () => {
  open();
  tapTwice(Save);
  expect(app.rows(TABLE_NAME.Exercises).map(({ name }) => name)).toEqual([NAME]);
  expect(stored()).toBe('squat plank own');
  expect(said()).toContain(NAME);
  expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(APP_ROUTES.programWorkout(LEGS));
});

it('for «Заменить упражнение» it takes the place of the other one', () => {
  open(insteadOf(SQUAT_ROW));
  tap(Save);
  expect(stored()).toBe('own plank');
});

it('for «Суперсет с…» it is in a superset with the other one', () => {
  open(inSupersetWith(SQUAT_ROW));
  tap(Save);
  expect(stored()).toBe('squat +own plank');
});

it('«Возможно, это» puts the exercise found there, and creates none', () => {
  open(AT_THE_END, 'Планка');
  tap(Lookalike);
  expect(app.rows(TABLE_NAME.Exercises)).toEqual([]);
  expect(stored()).toBe('squat plank plank');
});

it('refused by the database, it is in neither, and the form stays', () => {
  open();
  disk.failOnce(TABLE_NAME.ProgramExercises);
  tap(Save);
  expect(app.rows(TABLE_NAME.Exercises)).toEqual([]);
  expect(stored()).toBe('squat plank');
  expect(router.dismissTo).not.toHaveBeenCalled();
});
