import { LOCALE, TABLE_NAME, WEIGHT_UNIT, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeHistory,
  makeProgramExerciseSet,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  SQUAT,
  TEST_NOW,
  testUuid,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import { stopPhoneTime } from '@/testing/phone-time';
import { FROM_LEGS, legsRow, seedLegs } from '@/testing/program-workout';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// «Взять 105 кг» on the open card (requirements 5.2), over the real dispatcher and SQLite. When it is offered is
// program/weight-hint.test.ts of the shared package. The example: squats of 3 × 100×5 with a step of 5 kg.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { WeightHint, TakeWeight, HideWeightHint, Complete, Set } = WORKOUT_TEST_ID;
const { ProgramExerciseSets, WorkoutExercises, WorkoutSets, Workouts, UserSettings } = TABLE_NAME;
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const FIELD = `${Set}-weight-field`;
const CARD = makeWorkoutExercise({
  exerciseSlug: SQUAT.slug,
  exerciseId: null,
  weightUnit: WEIGHT_UNIT.Kg,
  weightStep: 5,
  programExerciseId: legsRow(0),
});
const FIVE = { weight: 100, weightUnit: WEIGHT_UNIT.Kg, reps: 5 };
const PLACES = [0, 1, 2];

let app: AppHarness;
let m: Mounted;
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
const weights = () =>
  app
    .rows(WorkoutSets)
    .filter(({ workoutExerciseId }) => workoutExerciseId === CARD.id)
    .sort((a, b) => a.position - b.position)
    .map(({ weight }) => weight);
/** The last time of «Ноги А»: `reps` of each set that was done. */
const seedPast = (...reps: readonly number[]) => {
  app.seed(
    makeHistory([
      {
        workout: { localDay: '2026-01-03', ...FROM_LEGS },
        cards: [
          {
            key: SQUAT.slug,
            sets: reps.map((count) => ({ ...FIVE, reps: count })),
            settings: { programExerciseId: legsRow(0), weightUnit: WEIGHT_UNIT.Kg },
          },
        ],
      },
    ]),
  );
};
const open = () => {
  m = mountWithToasts(<WorkoutScreen />);
};

beforeEach(() => {
  stopPhoneTime();
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT), openSettingsDb());
  seedLegs(app, [SQUAT.slug]);
  app.seed({
    [ProgramExerciseSets]: PLACES.map((position) =>
      makeProgramExerciseSet({
        id: testUuid(510 + position),
        programExerciseId: legsRow(0),
        position,
        ...FIVE,
      }),
    ),
    [Workouts]: [makeWorkout(FROM_LEGS)],
    [WorkoutExercises]: [CARD],
    [WorkoutSets]: PLACES.map((position) =>
      makeWorkoutSet({ id: testUuid(701 + position), position, weight: 100, reps: 5 }),
    ),
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('the hint of more weight', () => {
  it('says why and by how much; «Взять 105 кг» gives it to every set, and «Отменить» takes it back', () => {
    seedPast(5, 6, 5);
    open();
    expect(byTestId(WeightHint).textContent).toBe('В прошлый раз все повторы сделаныВзять 105 кг');
    expect(labelOf(byTestId(HideWeightHint))).toBe('Скрыть');
    // The second fast tap takes it once.
    tapTwice(TakeWeight);
    expect(weights()).toEqual([105, 105, 105]);
    expect(find(WeightHint)).toBeNull();
    expect(said()).toBe('Присед: +5 кгОтменить');
    later();
    tapSlowly(UNDO);
    expect(weights()).toEqual([100, 100, 100]);
    expect(find(WeightHint)).not.toBeNull();
  });

  it('«✕» leaves the weight, says nothing, and the hint does not come back in this workout', () => {
    seedPast(5, 5, 5);
    open();
    tapSlowly(HideWeightHint);
    expect([find(WeightHint), find(TOAST_TEST_ID)]).toEqual([null, null]);
    expect(weights()).toEqual([100, 100, 100]);
    m.unmount();
    forgetWorkoutUi();
    open();
    expect(find(WeightHint)).toBeNull();
  });

  it('takes the number being typed first, and does nothing over one that is wrong', () => {
    seedPast(5, 5, 5);
    open();
    typeIn(FIELD, 'x');
    tapSlowly(TakeWeight);
    expect(said()).toBe('Введите число, например 102,5');
    expect(weights()).toEqual([100, 100, 100]);
    typeIn(FIELD, '110');
    tapSlowly(TakeWeight);
    expect(weights()).toEqual([115, 105, 105]);
  });

  it('is there until the first set is done, and not after a time with fewer repetitions', () => {
    seedPast(5, 5, 5);
    open();
    tapSlowly(Complete);
    expect(find(WeightHint)).toBeNull();
    m.unmount();
    app.seed({ [WorkoutSets]: [makeWorkoutSet({ id: testUuid(701), weight: 100, reps: 5 })] });
    seedPast(5, 4, 5);
    forgetWorkoutUi();
    open();
    expect(find(WeightHint)).toBeNull();
  });

  it('is not there while the numbers wait for the rest of another exercise', () => {
    seedPast(5, 5, 5);
    open();
    expect(find(WeightHint)).not.toBeNull();
    const [other, done] = [testUuid(720), testUuid(721)];
    act(() => {
      app.seed({
        [WorkoutExercises]: [
          makeWorkoutExercise({
            id: other,
            position: 1,
            exerciseSlug: DEADLIFT.slug,
            exerciseId: null,
          }),
        ],
        [WorkoutSets]: [makeWorkoutSet({ id: done, workoutExerciseId: other, doneAt: TEST_NOW })],
        [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: done })],
      });
    });
    expect(find(WORKOUT_TEST_ID.Locked)).not.toBeNull();
    expect(find(WeightHint)).toBeNull();
  });

  it('is not there once the sets are spread out, and comes back with the stack', () => {
    seedPast(5, 5, 5);
    open();
    tapSlowly(PART_TEST_ID.toggle(WORKOUT_TEST_ID.Foot));
    expect(find(WORKOUT_TEST_ID.Rows)).not.toBeNull();
    expect(find(WeightHint)).toBeNull();
    tapSlowly(PART_TEST_ID.toggle(WORKOUT_TEST_ID.Rows));
    expect(find(WeightHint)).not.toBeNull();
  });

  it.each([
    [LOCALE.En, 'You did all the reps last timeTake 105 kg', 'Hide'],
    [LOCALE.Pl, 'Ostatnio zrobione wszystkie powtórzeniaWeź 105 kg', 'Ukryj'],
  ])('speaks the language of the app: %s', (locale, text, hide) => {
    app.seed({ [UserSettings]: [makeSettings({ locale })] });
    seedPast(5, 5, 5);
    open();
    expect(byTestId(WeightHint).textContent).toBe(text);
    expect(labelOf(byTestId(HideWeightHint))).toBe(hide);
  });
});
