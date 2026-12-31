import { COMMAND_KIND } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES, weightIn } from '@setvik/shared/exercise';
import { namedExerciseOf } from '@setvik/shared/model';
import { makeExercise, SQUAT, TEST_ID, testUuid } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { readPastTimes } from '../store/history-reader';
import { expectAsItWas, expectKept } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// The warm-up of an exercise after the app was killed and started again (requirements «5.2а»).

const CARD = testUuid(210);
const [WARM_1, WARM_2] = [testUuid(220), testUuid(221)];
const [SET_1, SET_2] = [testUuid(222), testUuid(223)];

const warmed = (): StartedApp => {
  const app = startApp();
  app.run({
    kind: COMMAND_KIND.StartWorkout,
    payload: ({ now, today }) => ({ id: TEST_ID.Workout, startedAt: now, localDay: today() }),
  });
  const hundred = { ...EMPTY_SET_VALUES, ...weightIn(100, 'kg'), reps: 5 };
  app.run({
    kind: COMMAND_KIND.AddWorkoutExercise,
    payload: {
      id: CARD,
      workoutId: TEST_ID.Workout,
      ...namedExerciseOf(SQUAT.slug, false),
      numbersFrom: null,
      warmUp: [],
      sets: [
        { id: SET_1, ...hundred },
        { id: SET_2, ...hundred },
      ],
    },
  });
  app.run({ kind: COMMAND_KIND.AddWarmUp, payload: { id: CARD, setIds: [WARM_1, WARM_2] } });
  return app;
};
const complete = (app: StartedApp, id: string) =>
  app.run({ kind: COMMAND_KIND.CompleteWorkoutSet, payload: ({ now }) => ({ id, doneAt: now }) });
const finish = (app: StartedApp) =>
  app.run({
    kind: COMMAND_KIND.FinishWorkout,
    payload: ({ now }) => ({ id: TEST_ID.Workout, finishedAt: now, isLeft: false, lineup: null }),
  });

it('stands before the working sets, each kind at places of its own', () => {
  const app = expectKept(warmed(), {
    workoutSetIds: { [CARD]: [WARM_1, WARM_2, SET_1, SET_2] },
  });
  expect(app.state().workoutSets).toMatchObject({
    [WARM_1]: { isWarmUp: true, position: 0, weight: 50, reps: 10 },
    [WARM_2]: { isWarmUp: true, position: 1, weight: 75, reps: 5 },
    [SET_1]: { isWarmUp: false, position: 0 },
  });
});

it('what was skipped is not there after «Готово», and its late «Отменить» says and changes nothing', () => {
  const app = warmed();
  complete(app, WARM_1);
  const { inverse } = app.run({
    kind: COMMAND_KIND.DeleteWorkoutSet,
    payload: { id: WARM_2 },
  });
  complete(app, SET_1);
  const again = expectKept(app, { workoutSetIds: { [CARD]: [WARM_1, SET_1, SET_2] } });
  if (inverse === null) throw new Error('no «Отменить»');
  again.run(inverse);
  expectKept(again, { workoutSetIds: { [CARD]: [WARM_1, SET_1, SET_2] } });
});

it('a working set that is done deletes the whole warm-up that was not', () => {
  const app = warmed();
  complete(app, SET_1);
  const again = expectKept(app, { workoutSetIds: { [CARD]: [SET_1, SET_2] } });
  expect(again.rows().workout_sets).toHaveLength(2);
});

it('done alone it is finished, is the warm-up of the next time and no last time; «Отменить» brings all back', () => {
  const app = warmed();
  complete(app, WARM_1);
  expectAsItWas(app, () => finish(app));
  finish(app);
  const again = app.restart();
  expect(again.rows()).toMatchObject({
    workout_sets: [{ id: WARM_1 }, { id: SET_1, doneAt: null }, { id: SET_2, doneAt: null }],
  });
  const { best, last, warmUp } = readPastTimes(SQUAT.slug, makeExercise());
  expect([best, last]).toEqual([null, null]);
  expect(warmUp).toMatchObject([{ weight: 50, weightUnit: 'kg', reps: 10 }]);
});
