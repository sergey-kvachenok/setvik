import { COMMAND_KIND } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES, newSet, weightIn } from '@setvik/shared/exercise';
import {
  namedExerciseOf,
  NO_CATALOG_EDITS,
  NO_PROGRAM_DIFFERENCES,
  TABLE_NAME,
  WORKOUT_STATE,
} from '@setvik/shared/model';
import { exerciseInProgram } from '@setvik/shared/program';
import {
  DEADLIFT,
  makeExercise,
  makeExerciseForm,
  SQUAT,
  TEST_ID,
  testUuid,
} from '@setvik/shared/testing';
import { describe, expect, it } from 'vitest';

import { readLastDays, readPastTimes } from '../store/history-reader';
import { selectSettings } from '../store/selectors';
import { expectAsItWas, expectKept, expectUndone } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// A workout of a program after the app was killed and started again between any two gestures, after «Отменить», and
// what is left of it in the history once its program is gone (requirements 4.7, 5.1, 6.1, 6.2).

const OWN = TEST_ID.Exercise;
const [LEGS, UPPER] = [TEST_ID.ProgramWorkout, testUuid(110)];
const [SQUATS, PRESS, PULL] = [testUuid(120), testUuid(121), testUuid(122)];
const ROWS = [SQUATS, PRESS, PULL] as const;
const setAt = (at: number) => testUuid(140 + at);

type Gesture = (app: StartedApp) => ReturnType<StartedApp['run']>;

const add =
  (id: string, key: string): Gesture =>
  ({ run }) =>
    run({
      kind: COMMAND_KIND.AddProgramExercise,
      payload: { id, programWorkoutId: LEGS, ...namedExerciseOf(key, key === OWN) },
    });
const join: Gesture = ({ run }) =>
  run({ kind: COMMAND_KIND.JoinProgramSuperset, payload: { id: PULL, withId: PRESS } });

/** A rest and two sets of its own for one of them. */
const differ =
  (id: string, restSec: number): Gesture =>
  ({ run }) =>
    run({
      kind: COMMAND_KIND.SaveProgramExercise,
      payload: {
        id,
        ...NO_PROGRAM_DIFFERENCES,
        restSec,
        sets: [0, 1].map((at) => ({ ...newSet(testUuid(200 + restSec + at)), reps: 12 - at })),
      },
    });

/** «Мой сплит» with «Ноги А», which has three exercises, and «Верх А»; before it an own exercise and another program. */
const BUILDING: readonly Gesture[] = [
  ({ run }) =>
    run({
      kind: COMMAND_KIND.CreateExercise,
      payload: makeExerciseForm({ id: OWN, sets: [newSet(testUuid(170))] }),
    }),
  ({ run }) =>
    run({
      kind: COMMAND_KIND.CreateProgram,
      payload: {
        id: testUuid(100),
        name: 'Фулбади',
        workout: { id: testUuid(112), name: 'Фулбади А' },
      },
    }),
  ({ run }) =>
    run({
      kind: COMMAND_KIND.CreateProgram,
      payload: { id: TEST_ID.Program, name: 'Мой сплит', workout: { id: LEGS, name: 'Ноги А' } },
    }),
  ({ run }) =>
    run({
      kind: COMMAND_KIND.AddProgramWorkout,
      payload: { id: UPPER, programId: TEST_ID.Program, name: 'Верх А' },
    }),
  add(SQUATS, SQUAT.slug),
  add(PRESS, OWN),
  add(PULL, DEADLIFT.slug),
  join,
  // «Присед» is «Свой вес» in the library, and two of the exercises have something of their own in the program.
  ({ run }) =>
    run({
      kind: COMMAND_KIND.SaveCatalogExercise,
      payload: {
        id: testUuid(180),
        exerciseSlug: SQUAT.slug,
        ...NO_CATALOG_EDITS,
        type: 'bodyweight',
        sets: [],
      },
    }),
  differ(SQUATS, 60),
  differ(PRESS, 45),
];

const start: Gesture = ({ run }) =>
  run({
    kind: COMMAND_KIND.StartProgramWorkout,
    payload: ({ now, today }) => ({
      id: TEST_ID.Workout,
      startedAt: now,
      localDay: today(),
      programWorkoutId: LEGS,
      cards: ROWS.map((programExerciseId, at) => ({
        id: testUuid(130 + at),
        programExerciseId,
        numbersFrom: null,
        warmUp: [],
        sets: [{ id: setAt(at), ...EMPTY_SET_VALUES, ...weightIn(60, 'kg'), reps: 5 }],
      })),
    }),
  });
const complete =
  (at: number): Gesture =>
  ({ run }) =>
    run({
      kind: COMMAND_KIND.CompleteWorkoutSet,
      payload: ({ now }) => ({ id: setAt(at), doneAt: now }),
    });
/** «Начать подход», which ends the rest after the first set. */
const endRest: Gesture = ({ run }) =>
  run({
    kind: COMMAND_KIND.EndRest,
    payload: ({ now }) => ({ setId: setAt(0), endedAt: now, goesOn: true }),
  });
const finish: Gesture = ({ run }) =>
  run({
    kind: COMMAND_KIND.FinishWorkout,
    payload: ({ now }) => ({ id: TEST_ID.Workout, finishedAt: now, isLeft: false, lineup: null }),
  });
/** A deadlift comes in place of the own exercise, which had no done set, with one set of 80 × 6; that one is done. */
const [NEW_CARD, NEW_SET, NEW_ROW] = [testUuid(135), testUuid(145), testUuid(127)];
const replacePress: Gesture = ({ run }) =>
  run({
    kind: COMMAND_KIND.ReplaceWorkoutExercise,
    payload: {
      id: NEW_CARD,
      replacedId: testUuid(131),
      workoutId: TEST_ID.Workout,
      exerciseSlug: DEADLIFT.slug,
      exerciseId: null,
      numbersFrom: null,
      warmUp: [],
      sets: [{ id: NEW_SET, ...EMPTY_SET_VALUES, ...weightIn(80, 'kg'), reps: 6 }],
    },
  });
const completeNew: Gesture = ({ run }) =>
  run({
    kind: COMMAND_KIND.CompleteWorkoutSet,
    payload: ({ now }) => ({ id: NEW_SET, doneAt: now }),
  });
const hideHint: Gesture = ({ run }) =>
  run({ kind: COMMAND_KIND.HideWeightHint, payload: { id: testUuid(132) } });
/** «Завершить» with «Записать эти изменения в программу». */
const finishInProgram: Gesture = ({ run }) =>
  run({
    kind: COMMAND_KIND.FinishWorkout,
    payload: ({ now }) => ({
      id: TEST_ID.Workout,
      finishedAt: now,
      isLeft: false,
      lineup: [
        {
          cardId: NEW_CARD,
          id: NEW_ROW,
          sets: [{ ...newSet(testUuid(128)), ...weightIn(80, 'kg'), reps: 6 }],
        },
      ],
    }),
  });
/** The own exercise gets another type, name and sets in the library. */
const saveOtherType: Gesture = ({ run }) =>
  run({
    kind: COMMAND_KIND.SaveExercise,
    payload: makeExerciseForm({
      id: OWN,
      name: 'Планка',
      type: 'time',
      restSec: 200,
      sets: [newSet(testUuid(171))],
    }),
  });
const removeProgram: Gesture = ({ run }) =>
  run({ kind: COMMAND_KIND.DeleteProgram, payload: { id: TEST_ID.Program } });
const removeWorkout: Gesture = ({ run }) =>
  run({ kind: COMMAND_KIND.DeleteProgramWorkout, payload: { id: LEGS } });

const after = (...gestures: readonly Gesture[]): StartedApp => {
  const app = startApp();
  for (const gesture of [...BUILDING, ...gestures]) gesture(app);
  return app;
};
const past = (app: StartedApp) => {
  const rows = app.rows();
  return [TABLE_NAME.Workouts, TABLE_NAME.WorkoutExercises, TABLE_NAME.WorkoutSets].map(
    (table) => rows[table],
  );
};
const NAMES = { programWorkoutId: LEGS, programWorkoutName: 'Ноги А', programName: 'Мой сплит' };

describe('a workout of a program', () => {
  it('is the same after a kill between any two gestures, from its first exercise to the history', () => {
    let app = startApp();
    for (const gesture of [
      ...BUILDING,
      start,
      complete(0),
      endRest,
      complete(1),
      removeWorkout,
      finish,
      removeProgram,
    ]) {
      gesture(app);
      app = expectKept(app, {});
    }
    expect(past(app)[0]).toMatchObject([{ state: WORKOUT_STATE.Finished, ...NAMES }]);
  });

  it('is begun, and runs after a restart with its names, its exercises and its superset', () => {
    expectKept(after(start), {
      runningWorkout: { id: TEST_ID.Workout, ...NAMES },
      workoutExerciseIds: { [TEST_ID.Workout]: ROWS.map((_, at) => testUuid(130 + at)) },
      workoutExercises: {
        [testUuid(131)]: { exerciseId: OWN, isWithPrevious: false, programExerciseId: PRESS },
        [testUuid(132)]: {
          exerciseSlug: DEADLIFT.slug,
          isWithPrevious: true,
          programExerciseId: PULL,
        },
      },
      programWorkouts: { [LEGS]: { isNext: true }, [UPPER]: { isNext: false } },
    });
  });

  it.each<[string, readonly Gesture[], Gesture]>([
    [
      'an exercise taken out of a superset by its delete',
      [],
      ({ run }) => run({ kind: COMMAND_KIND.RemoveProgramExercise, payload: { id: PRESS } }),
    ],
    [
      'an exercise replaced',
      [],
      ({ run }) =>
        run({
          kind: COMMAND_KIND.ReplaceProgramExercise,
          payload: {
            id: testUuid(125),
            replacedId: PRESS,
            exerciseSlug: SQUAT.slug,
            exerciseId: null,
            sets: [{ ...newSet(testUuid(126)), reps: 5 }],
          },
        }),
    ],
    [
      'a superset made',
      [],
      ({ run }) =>
        run({ kind: COMMAND_KIND.JoinProgramSuperset, payload: { id: SQUATS, withId: PULL } }),
    ],
    [
      'another workout made next',
      [],
      ({ run }) => run({ kind: COMMAND_KIND.MakeProgramWorkoutNext, payload: { id: UPPER } }),
    ],
    [
      'a reset of a catalog exercise that gives its type back',
      [],
      ({ run }) =>
        run({
          kind: COMMAND_KIND.ResetCatalogExercise,
          payload: { exerciseSlug: SQUAT.slug },
        }),
    ],
    ['a save of the library that takes the sets of an own exercise', [], saveOtherType],
    ['the same while the workout runs', [start, complete(0)], saveOtherType],
    [
      'a save of the library that takes the sets of a catalog exercise edited before',
      [],
      ({ run }) =>
        run({
          kind: COMMAND_KIND.SaveCatalogExercise,
          payload: {
            id: testUuid(180),
            exerciseSlug: SQUAT.slug,
            ...NO_CATALOG_EDITS,
            type: 'time',
            sets: [{ ...newSet(testUuid(181)), timeSec: 40 }],
          },
        }),
    ],
    ['a delete of the workout that is next', [], removeWorkout],
    ['a delete of the program', [], removeProgram],
    [
      'a delete of an own exercise',
      [],
      ({ run }) => run({ kind: COMMAND_KIND.DeleteExercise, payload: { id: OWN } }),
    ],
    [
      'a delete of an own exercise while the workout runs',
      [start],
      ({ run }) => run({ kind: COMMAND_KIND.DeleteExercise, payload: { id: OWN } }),
    ],
  ])('is as it was after «Отменить» of %s', (_name, before, act) => {
    const app = after(...before);
    expectUndone(app, () => act(app));
  });

  it('has the weight step of the library after its change there, and still its own sets and rest', () => {
    const app = after(({ run }) =>
      run({
        kind: COMMAND_KIND.SaveExercise,
        payload: makeExerciseForm({
          id: OWN,
          weightStep: 5,
          weightStepUnit: 'kg',
          restSec: 200,
          sets: [newSet(testUuid(170))],
        }),
      }),
    ).restart();
    const state = app.state();
    const [row, library, settings] = [
      state.programExercises[PRESS],
      state.exercises[OWN],
      selectSettings(state),
    ];
    if (!row || !library || !settings) throw new Error('not there');
    expect(exerciseInProgram(library, row, settings)).toMatchObject({ weightStep: 5, restSec: 45 });
    const own = (state.programExerciseSetIds[PRESS] ?? []).map(
      (id) => state.programExerciseSets[id],
    );
    expect(own).toMatchObject([{ reps: 12 }, { reps: 11 }]);
  });

  it('that runs changes by no save in its program or in the library', () => {
    const app = after(start, complete(0));
    const before = past(app);
    differ(PRESS, 99)(app);
    saveOtherType(app);
    expect(app.state().programExercises[PRESS]).toMatchObject({ restSec: 99 });
    expect(app.state().programExerciseSetIds[PRESS]).toBeUndefined();
    expect(past(app)).toEqual(before);
    expect(past(app.restart())).toEqual(before);
  });

  it('is done in the round after its finish and a restart, and its numbers are there for the next time', () => {
    const app = after(start, complete(0), endRest, complete(1), finish);
    const again = expectKept(app, {
      programWorkouts: {
        [LEGS]: { isNext: false, isDoneInRound: true },
        [UPPER]: { isNext: true, isDoneInRound: false },
      },
    });
    const last = (rowId: string, programWorkoutId = LEGS) =>
      readPastTimes(OWN, makeExercise(), { programWorkoutId, rowId, rowIds: ROWS }).last?.sets.map(
        ({ position, weight, reps }) => [position, weight, reps],
      );
    expect(last(PRESS)).toEqual([[0, 60, 5]]);
    // Of another workout of the program, and of another exercise of this one, there is no time.
    expect([last(PRESS, UPPER), last(PULL)]).toEqual([undefined, undefined]);
    expect([...(readLastDays([LEGS, UPPER]) ?? [])]).toEqual([[LEGS, expect.any(String)]]);
    // Deleted and brought back, it is still the one that was done.
    expectAsItWas(again, () => removeWorkout(again));
    expect(last(PRESS)).toEqual([[0, 60, 5]]);
  });

  it('that was finished runs again after «Отменить», and its program goes back too', () => {
    const app = after(start, complete(0));
    expectAsItWas(app, () => {
      const result = finish(app);
      expect(app.state().programWorkouts).toMatchObject({
        [LEGS]: { isNext: false, isDoneInRound: true },
        [UPPER]: { isNext: true, isDoneInRound: false },
      });
      return result;
    });
  });

  it('that writes its exercises to the program is the same after a kill between any two gestures', () => {
    let app = startApp();
    for (const gesture of [...BUILDING, start, replacePress, hideHint, complete(0), endRest]) {
      gesture(app);
      app = expectKept(app, {});
    }
    app = expectKept(app, {
      workoutExercises: {
        [NEW_CARD]: { programExerciseId: null, replacedProgramExerciseId: PRESS },
        [testUuid(132)]: { programExerciseId: PULL, isWeightHintAnswered: true },
      },
    });
    completeNew(app);
    expectAsItWas(app, () => finishInProgram(app));
    finishInProgram(app);
    app = expectKept(app, {
      programExerciseIds: { [LEGS]: [SQUATS, NEW_ROW, PULL] },
      programExercises: {
        [SQUATS]: { restSec: 60 },
        [NEW_ROW]: { exerciseSlug: DEADLIFT.slug, restSec: null, isWithPrevious: false },
      },
      programWorkouts: { [UPPER]: { isNext: true } },
    });
    // The card of the new exercise names no row of the program, and the next time there begins with its numbers.
    const rowIds = [SQUATS, NEW_ROW, PULL];
    const last = (rowId: string) =>
      readPastTimes(DEADLIFT.slug, makeExercise(), {
        programWorkoutId: LEGS,
        rowId,
        rowIds,
      }).last?.sets.map(({ weight, reps }) => [weight, reps]);
    expect(last(NEW_ROW)).toEqual([[80, 6]]);
  });

  it('is left in the history as it was, with its sets and both names, when its program is deleted', () => {
    const app = after(start, complete(0), endRest, complete(1), finish);
    const before = past(app);
    expect(before.map((rows) => rows.length)).toEqual([1, 2, 2]);
    expect(before[0]).toMatchObject([{ state: WORKOUT_STATE.Finished, ...NAMES }]);
    removeProgram(app);
    const rows = app.rows();
    expect(rows[TABLE_NAME.Programs]).toMatchObject([{ name: 'Фулбади' }]);
    expect(rows[TABLE_NAME.ProgramWorkouts]).toMatchObject([{ name: 'Фулбади А' }]);
    expect(rows[TABLE_NAME.ProgramExercises]).toEqual([]);
    expect(past(app)).toEqual(before);
    expect(past(app.restart())).toEqual(before);
  });
});
