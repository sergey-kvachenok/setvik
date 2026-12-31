import { COMMAND_KIND } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES, weightIn } from '@setvik/shared/exercise';
import { namedExerciseOf, SIDES, type Sides } from '@setvik/shared/model';
import { SQUAT, TEST_ID, testUuid } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { expectAsItWas, expectKept, expectUndone } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// The sides of an exercise after the app was killed and started again (requirements «5.2б»).

const CARD = testUuid(210);
const [SET_1, SET_2] = [testUuid(222), testUuid(223)];

const switchTo = (app: StartedApp, sides: Sides) =>
  app.run({
    kind: COMMAND_KIND.ChangeWorkoutSides,
    payload: ({ newId }) => ({ id: CARD, sides, editsId: newId() }),
  });

/** A squat of 2 × 20×10 with the sides apart: 10 and 8 are done of the first set, the second has the left alone. */
const apart = (): StartedApp => {
  const app = startApp();
  const twenty = { ...EMPTY_SET_VALUES, ...weightIn(20, 'kg'), reps: 10 };
  app.run({
    kind: COMMAND_KIND.StartWorkout,
    payload: ({ now, today }) => ({ id: TEST_ID.Workout, startedAt: now, localDay: today() }),
  });
  app.run({
    kind: COMMAND_KIND.AddWorkoutExercise,
    payload: {
      id: CARD,
      workoutId: TEST_ID.Workout,
      ...namedExerciseOf(SQUAT.slug, false),
      numbersFrom: null,
      warmUp: [],
      sets: [
        { id: SET_1, ...twenty },
        { id: SET_2, ...twenty },
      ],
    },
  });
  switchTo(app, SIDES.Apart);
  app.run({ kind: COMMAND_KIND.EditWorkoutSet, payload: { id: SET_1, repsRight: 8 } });
  app.run({ kind: COMMAND_KIND.EditWorkoutSet, payload: { id: SET_2, repsRight: null } });
  app.run({
    kind: COMMAND_KIND.CompleteWorkoutSet,
    payload: ({ now }) => ({ id: SET_1, doneAt: now }),
  });
  app.run({ kind: COMMAND_KIND.EditWorkoutSet, payload: { id: SET_2, repsRight: null } });
  return app;
};

it('the two numbers of each set, the card and the library are kept', () => {
  const again = expectKept(apart(), {
    workoutExercises: { [CARD]: { sides: 'apart' } },
    workoutSets: {
      [SET_1]: { reps: null, repsLeft: 10, repsRight: 8 },
      [SET_2]: { reps: null, repsLeft: 10, repsRight: null },
    },
  });
  expect(again.rows().exercise_edits).toMatchObject([{ exerciseSlug: SQUAT.slug, sides: 'apart' }]);
});

it('«Вместе» is kept with one number of the set not done and both of the done one, and leaves no edit', () => {
  const app = apart();
  switchTo(app, SIDES.Together);
  const again = expectKept(app, {
    workoutExercises: { [CARD]: { sides: 'together' } },
    workoutSets: {
      [SET_1]: { reps: null, repsLeft: 10, repsRight: 8 },
      [SET_2]: { reps: 10, repsLeft: null, repsRight: null },
    },
  });
  expect(again.rows().exercise_edits).toEqual([]);
});

it('a card with sets of both kinds is finished, and its «Отменить» gives every row as it was', () => {
  const app = apart();
  switchTo(app, SIDES.Together);
  expectAsItWas(app, () =>
    app.run({
      kind: COMMAND_KIND.FinishWorkout,
      payload: ({ now }) => ({ id: TEST_ID.Workout, finishedAt: now, isLeft: false, lineup: null }),
    }),
  );
});

it('a done set of the other kind is corrected, deleted and brought back past a restart', () => {
  const app = apart();
  switchTo(app, SIDES.Together);
  app.run({ kind: COMMAND_KIND.EditWorkoutSet, payload: { id: SET_1, repsRight: 9 } });
  expectUndone(app, () => app.run({ kind: COMMAND_KIND.DeleteWorkoutSet, payload: { id: SET_1 } }));
  expectKept(app, { workoutSets: { [SET_1]: { reps: null, repsLeft: 10, repsRight: 9 } } });
});

it('its «Отменить» gives every row as it was', () => {
  const app = apart();
  expectUndone(app, () => switchTo(app, SIDES.Together));
});
