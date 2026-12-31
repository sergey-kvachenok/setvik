import { COMMAND_KIND } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES, weightIn } from '@setvik/shared/exercise';
import { namedExerciseOf, NUMBERS_FROM } from '@setvik/shared/model';
import { DEADLIFT, SQUAT, TEST_ID, testUuid } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { expectKept, expectUndone } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// An exercise taken out of the running workout, replaced, or given the numbers of a time (requirements 5.5),
// after the app was killed and started again right after each gesture.

const [SQUATS, PULLS, NEW] = [testUuid(310), testUuid(311), testUuid(312)];
const [DONE, LEFT, PULL, NEW_SET] = [testUuid(320), testUuid(321), testUuid(322), testUuid(323)];

const numbersOf = (weight: number) => ({
  ...EMPTY_SET_VALUES,
  ...weightIn(weight, 'kg'),
  reps: 5,
});
const cardOf = (id: string, slug: string, setIds: readonly string[]) => ({
  id,
  workoutId: TEST_ID.Workout,
  ...namedExerciseOf(slug, false),
  numbersFrom: null,
  warmUp: [],
  sets: setIds.map((setId) => ({ id: setId, ...numbersOf(80) })),
});

/** The squat with one set of its two done, and the deadlift with one. */
const begin = (): StartedApp => {
  const app = startApp();
  app.run({
    kind: COMMAND_KIND.StartWorkout,
    payload: ({ now, today }) => ({ id: TEST_ID.Workout, startedAt: now, localDay: today() }),
  });
  for (const payload of [
    cardOf(SQUATS, SQUAT.slug, [DONE, LEFT]),
    cardOf(PULLS, DEADLIFT.slug, [PULL]),
  ])
    app.run({ kind: COMMAND_KIND.AddWorkoutExercise, payload });
  app.run({
    kind: COMMAND_KIND.CompleteWorkoutSet,
    payload: ({ now }) => ({ id: DONE, doneAt: now }),
  });
  return app;
};
const remove = (app: StartedApp) =>
  app.run({ kind: COMMAND_KIND.RemoveWorkoutExercise, payload: { id: SQUATS } });

it('one taken out keeps its done set and no place until the finish gives it the last one', () => {
  const app = begin();
  expectUndone(app, () => remove(app));
  remove(app);
  const again = expectKept(app, {
    workoutExercises: { [SQUATS]: { position: null }, [PULLS]: { position: 0 } },
  });
  expect(again.rows().workout_sets).toHaveLength(2);
  again.run({
    kind: COMMAND_KIND.CompleteWorkoutSet,
    payload: ({ now }) => ({ id: PULL, doneAt: now }),
  });
  again.run({
    kind: COMMAND_KIND.FinishWorkout,
    payload: ({ now }) => ({ id: TEST_ID.Workout, finishedAt: now, isLeft: false, lineup: null }),
  });
  expect(again.restart().rows()).toMatchObject({
    workout_exercises: [
      { id: SQUATS, position: 1 },
      { id: PULLS, position: 0 },
    ],
    workout_sets: [{ id: DONE }, { id: PULL }],
  });
});

it('one replaced keeps its done set, with the new one right after it', () => {
  const app = begin();
  const replace = () =>
    app.run({
      kind: COMMAND_KIND.ReplaceWorkoutExercise,
      payload: { ...cardOf(NEW, DEADLIFT.slug, [NEW_SET]), replacedId: SQUATS },
    });
  expectUndone(app, replace);
  replace();
  const again = expectKept(app, {
    workoutExercises: {
      [SQUATS]: { position: 0 },
      [NEW]: { position: 1 },
      [PULLS]: { position: 2 },
    },
  });
  expect(again.rows()).toMatchObject({
    workout_sets: [{ id: DONE }, { id: PULL }, { id: NEW_SET }],
  });
});

it('the numbers taken from a time stay, and that they are from it', () => {
  const app = begin();
  app.run({
    kind: COMMAND_KIND.TakeWorkoutNumbers,
    payload: {
      id: SQUATS,
      numbersFrom: NUMBERS_FROM.Best,
      sets: [100, 110, 120].map((weight, at) => ({
        id: testUuid(330 + at),
        ...numbersOf(weight),
      })),
    },
  });
  expectKept(app, {
    workoutExercises: { [SQUATS]: { numbersFrom: NUMBERS_FROM.Best } },
    workoutSets: {
      [DONE]: { weight: 80 },
      [LEFT]: { weight: 110 },
      [testUuid(332)]: { weight: 120 },
    },
  });
});

it('a superset stays one, with its rest after the round, and so does one that was taken apart', () => {
  const app = begin();
  const join = () =>
    app.run({ kind: COMMAND_KIND.JoinSuperset, payload: { id: SQUATS, withId: PULLS } });
  expectUndone(app, join);
  join();
  app.run({
    kind: COMMAND_KIND.CompleteWorkoutSet,
    payload: ({ now }) => ({ id: PULL, doneAt: now }),
  });
  const again = expectKept(app, {
    workoutExercises: {
      [SQUATS]: { position: 0, isWithPrevious: false },
      [PULLS]: { position: 1, isWithPrevious: true },
    },
    currentTimer: { setId: PULL },
  });
  again.run({ kind: COMMAND_KIND.LeaveSuperset, payload: { id: SQUATS } });
  expectKept(again, {
    workoutExercises: {
      [PULLS]: { position: 0, isWithPrevious: false },
      [SQUATS]: { position: 1, isWithPrevious: false },
    },
    currentTimer: { setId: PULL },
  });
});
