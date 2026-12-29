import { COMMAND_KIND } from '@tally/shared/commands';
import { EMPTY_SET_VALUES, weightIn } from '@tally/shared/exercise';
import { TABLE_NAME, WORKOUT_STATE } from '@tally/shared/model';
import {
  draggedBefore,
  makeProgram,
  makeProgramWorkout,
  TEST_DAY,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '@tally/shared/testing';
import { describe, expect, it } from 'vitest';

import { expectKept, expectUndone } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// The programs after the app was killed and started again, and after «Отменить» (requirements 6.1).

const SPLIT = TEST_ID.Program;
const [LEGS, UPPER, LEGS_B] = [TEST_ID.ProgramWorkout, testUuid(110), testUuid(111)];
const [FULL, FULL_A] = [testUuid(100), testUuid(112)];
const LATER = testUuid(101);

const create = ({ run }: StartedApp, id: string, name: string, workoutId: string) =>
  run({
    kind: COMMAND_KIND.CreateProgram,
    payload: { id, name, workout: { id: workoutId, name: 'Тренировка 1' } },
  });
const activate = ({ run }: StartedApp, id: string) =>
  run({ kind: COMMAND_KIND.ActivateProgram, payload: { id } });
const remove = ({ run }: StartedApp, id: string) =>
  run({ kind: COMMAND_KIND.DeleteProgram, payload: { id } });
const add = ({ run }: StartedApp, id: string, name: string) =>
  run({ kind: COMMAND_KIND.AddProgramWorkout, payload: { id, programId: SPLIT, name } });

/** «Мой сплит» with its second workout put first, and «Фулбади», which was active for a while. */
const arranged = (): StartedApp => {
  const app = startApp();
  create(app, SPLIT, 'Программа 1', LEGS);
  app.run({ kind: COMMAND_KIND.RenameProgram, payload: { id: SPLIT, name: 'Мой сплит' } });
  add(app, UPPER, 'Тренировка 2');
  add(app, LEGS_B, 'Тренировка 3');
  const order = [...draggedBefore([LEGS, UPPER, LEGS_B], UPPER, LEGS)];
  app.run({ kind: COMMAND_KIND.OrderProgramWorkouts, payload: { programId: SPLIT, order } });
  create(app, FULL, 'Фулбади', FULL_A);
  activate(app, SPLIT);
  return app;
};

describe('the programs', () => {
  it('have their names, places, order, active one and next ones after a restart', () => {
    const workout = (id: string, name: string, position: number, isNext: boolean) =>
      makeProgramWorkout({ id, name, position, isNext });
    expectKept(arranged(), {
      programs: {
        [SPLIT]: makeProgram(),
        [FULL]: makeProgram({ id: FULL, name: 'Фулбади', position: 1, isActive: false }),
      },
      programWorkouts: {
        [UPPER]: workout(UPPER, 'Тренировка 2', 0, false),
        [LEGS]: workout(LEGS, 'Тренировка 1', 1, true),
        [LEGS_B]: workout(LEGS_B, 'Тренировка 3', 2, false),
        [FULL_A]: { ...workout(FULL_A, 'Тренировка 1', 0, true), programId: FULL },
      },
      programWorkoutIds: { [SPLIT]: [UPPER, LEGS, LEGS_B], [FULL]: [FULL_A] },
    });
  });

  it.each<[string, (app: StartedApp) => ReturnType<StartedApp['run']>]>([
    ['another one made active', (app) => activate(app, FULL)],
    ['a delete of the active one', (app) => remove(app, SPLIT)],
    ['a delete of the other one', (app) => remove(app, FULL)],
  ])('are as they were after «Отменить» of %s', (_name, act) => {
    const app = arranged();
    expectUndone(app, () => act(app));
  });

  it.each([
    ['is active at once', () => undefined],
    [
      'was made active by the user again',
      (app: StartedApp) => {
        activate(app, FULL);
        activate(app, LATER);
      },
    ],
  ])('come back by a late «Отменить» when a program made since %s', (_name, act) => {
    const app = arranged();
    const { inverse } = remove(app, SPLIT);
    create(app, LATER, 'Программа 2', testUuid(113));
    act(app);
    if (inverse === null) throw new Error('no «Отменить»');
    app.run(inverse);
    const programs = (from: StartedApp) => from.rows()[TABLE_NAME.Programs];
    const expected = [
      makeProgram(),
      makeProgram({ id: FULL, name: 'Фулбади', position: 1, isActive: false }),
      makeProgram({ id: LATER, name: 'Программа 2', position: 2, isActive: false }),
    ];
    expect(programs(app)).toHaveLength(expected.length);
    expect(programs(app)).toEqual(expect.arrayContaining(expected));
    expect(programs(app.restart())).toEqual(programs(app));
    expect(app.state().programWorkoutIds[SPLIT]).toEqual([UPPER, LEGS, LEGS_B]);
  });

  it('leave a workout that was done as it is when one is deleted, after a restart too', () => {
    const app = arranged();
    const [squat] = app.catalog();
    if (squat === undefined) throw new Error('no exercise');
    app.run({
      kind: COMMAND_KIND.StartWorkout,
      payload: { id: TEST_ID.Workout, startedAt: testIsoAt(0), localDay: TEST_DAY },
    });
    app.run({
      kind: COMMAND_KIND.AddWorkoutExercise,
      payload: {
        id: TEST_ID.WorkoutExercise,
        workoutId: TEST_ID.Workout,
        exerciseSlug: squat.slug,
        exerciseId: null,
        numbersFrom: null,
        sets: [{ id: TEST_ID.WorkoutSet, ...EMPTY_SET_VALUES, ...weightIn(60, 'kg'), reps: 5 }],
      },
    });
    app.run({
      kind: COMMAND_KIND.CompleteWorkoutSet,
      payload: { id: TEST_ID.WorkoutSet, doneAt: testIsoAt(60) },
    });
    app.run({
      kind: COMMAND_KIND.FinishWorkout,
      payload: { id: TEST_ID.Workout, finishedAt: testIsoAt(120), isLeft: false },
    });
    const past = (from: StartedApp) => {
      const { workouts, workout_exercises: cards, workout_sets: sets } = from.rows();
      return { workouts, cards, sets };
    };
    const before = past(app);
    expect(before.workouts).toMatchObject([{ state: WORKOUT_STATE.Finished }]);
    remove(app, SPLIT);
    expect(app.rows()[TABLE_NAME.Programs]).toHaveLength(1);
    expect(past(app)).toEqual(before);
    expect(past(app.restart())).toEqual(before);
  });
});
