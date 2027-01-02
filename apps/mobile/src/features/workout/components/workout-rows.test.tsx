import {
  TABLE_NAME,
  TABLE_NAMES,
  WEIGHT_UNIT,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeExercise,
  makeExerciseSet,
  makeSettings,
  projectDomainState,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { TodayScreen } from '@/features/today';
import { startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { stopPhoneTime } from '@/testing/phone-time';

import { WorkoutScreen } from './workout-screen';

// What a workout done on the screens leaves in the database (requirements 5.1, 5.2, 5.5): every field of
// every row.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { tap, typeIn } = gesturesOn(() => document.body);
let m: Mounted | null = null;
const show = (screen: ReactNode) => {
  m?.unmount();
  m = mountWithToasts(screen);
};
beforeEach(() => {
  stopPhoneTime();
});
afterEach(() => {
  m?.unmount();
  m = null;
  vi.useRealTimers();
});

/** A tap, and longer than two taps that are one. */
const tapSlowly = (id: string) => {
  tap(id);
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const add = (id: string) => {
  tap(EXERCISE_LIST_TEST_ID.Add);
  tap(EXERCISE_LIST_TEST_ID.FoldAll);
  tapSlowly(EXERCISE_LIST_TEST_ID.offered(id));
};

it('started, two exercises added, a number changed, a set done: exactly these rows', () => {
  restartIds();
  const app = startAppHarness(makeCatalog(1, DEADLIFT));
  const own = makeExercise({ id: testUuid(301), weightUnit: WEIGHT_UNIT.Kg });
  const { Kg } = WEIGHT_UNIT;
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Exercises]: [own],
    [TABLE_NAME.ExerciseSets]: [
      makeExerciseSet({ exerciseId: own.id, weight: 60, weightUnit: Kg, reps: 8 }),
    ],
  });
  show(<TodayScreen />);
  tap(WORKOUT_TEST_ID.Start);
  show(<WorkoutScreen />);
  add(own.id);
  typeIn(`${WORKOUT_TEST_ID.Set}-weight-field`, '62,5');
  tapSlowly(WORKOUT_TEST_ID.Complete);
  add(DEADLIFT.slug);

  // The clock says a second more at each reading, and each command reads it once.
  const [WORKOUT, OWN_CARD, OWN_SET, CARD, SET] = [1001, 1002, 1003, 1004, 1005].map(testUuid);
  const card = {
    workoutId: WORKOUT,
    type: 'weight_reps',
    recordsDistance: false,
    recordsTime: false,
    recordsReps: false,
    weightUnit: 'kg',
    distanceUnit: 'km',
    weightStep: 2.5,
    ownWeightStep: null,
    usesOwnWeightStep: false,
    restSec: 90,
    timerMode: 'planned',
    sides: 'together',
    numbersFrom: null,
    programExerciseId: null,
    replacedProgramExerciseId: null,
    isWeightHintAnswered: false,
  };
  const set = {
    isWarmUp: false,
    position: 0,
    timeSec: null,
    distance: null,
    repsLeft: null,
    repsRight: null,
    restBeforeSec: null,
    isRestApproximate: false,
  };
  const rows = projectDomainState(
    Object.fromEntries(TABLE_NAMES.map((table) => [table, app.rows(table)])),
  );
  expect(rows.workouts).toEqual([
    {
      id: WORKOUT,
      state: 'running',
      startedAt: testIsoAt(1),
      finishedAt: null,
      localDay: '2026-01-05',
      pausedSec: 0,
      lastActionAt: testIsoAt(5),
      programWorkoutId: null,
      programWorkoutName: null,
      programName: null,
    },
  ]);
  expect(rows.workout_exercises).toEqual([
    {
      ...card,
      id: OWN_CARD,
      position: 0,
      isWithPrevious: false,
      exerciseSlug: null,
      exerciseId: own.id,
    },
    {
      ...card,
      id: CARD,
      position: 1,
      isWithPrevious: false,
      exerciseSlug: 'deadlift',
      exerciseId: null,
    },
  ]);
  expect(rows.workout_sets).toEqual([
    {
      ...set,
      id: OWN_SET,
      workoutExerciseId: OWN_CARD,
      weight: 62.5,
      reps: 8,
      isDone: true,
      doneAt: testIsoAt(4),
    },
    {
      ...set,
      id: SET,
      workoutExerciseId: CARD,
      weight: null,
      reps: null,
      isDone: false,
      doneAt: null,
    },
  ]);
  app.stop();
});
