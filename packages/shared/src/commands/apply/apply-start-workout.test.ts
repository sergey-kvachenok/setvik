import { describe, expect, it } from 'vitest';

import { EMPTY_SET_VALUES, weightIn } from '../../exercise/set-editor';
import { namedExerciseOf } from '../../model/named-exercise';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  inverseOf,
  makeArchivedExercise,
  makeCatalog,
  makeCommand,
  makeExercise,
  makeExerciseEdits,
  makeProgram,
  makeProgramExercise,
  makeProgramWorkout,
  makeSettings,
  makeWorkout,
  type MemoryModel,
  type MemorySeed,
  PLANK,
  SQUAT,
  TEST_DAY,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '../../testing';
import type { Command } from '../command';
import { COMMAND_KIND } from '../vocabulary';

// A workout of a program is begun, done and undone (requirements 3.2, 5.1, 6.1, 6.2, 4.9).

const [LEGS, UPPER, LEGS_B] = [TEST_ID.ProgramWorkout, testUuid(110), testUuid(111)];
const [FULL, FULL_A, FULL_B] = [testUuid(100), testUuid(112), testUuid(113)];
const NONE = testUuid(999);
const refusal = (reason: string) => ({ ok: false, refusal: reason });
/** The exercises of «Верх А»: the squat of the catalog, then an own one and the plank, which are a superset. */
const PLACES = [SQUAT.slug, TEST_ID.Exercise, PLANK.slug].map((key, position) =>
  makeProgramExercise({
    id: testUuid(200 + position),
    programWorkoutId: UPPER,
    position,
    isWithPrevious: position === 2,
    ...namedExerciseOf(key, key === TEST_ID.Exercise),
  }),
);
const SEED: MemorySeed = {
  [TABLE_NAME.UserSettings]: [makeSettings()],
  [TABLE_NAME.Exercises]: [makeExercise({ restSec: 45 })],
  [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ restSec: 150 })],
  [TABLE_NAME.Programs]: [
    makeProgram(),
    makeProgram({ id: FULL, name: 'Фулбади', position: 1, isActive: false }),
  ],
  [TABLE_NAME.ProgramWorkouts]: [
    makeProgramWorkout(),
    makeProgramWorkout({ id: UPPER, name: 'Верх А', position: 1, isNext: false }),
    makeProgramWorkout({ id: LEGS_B, name: 'Ноги Б', position: 2, isNext: false }),
    makeProgramWorkout({ id: FULL_A, programId: FULL, name: 'Фулбади А' }),
    makeProgramWorkout({
      id: FULL_B,
      programId: FULL,
      name: 'Фулбади Б',
      position: 1,
      isNext: false,
    }),
  ],
  [TABLE_NAME.ProgramExercises]: PLACES,
};
const seeded = (more: MemorySeed = {}) =>
  createMemoryModel({ ...SEED, ...more }, makeCatalog(1, SQUAT, PLANK));

const cardId = (at: number) => testUuid(300 + at);
const setId = (at: number) => testUuid(400 + at);
const startOf = (programWorkoutId: string, places = PLACES) =>
  makeCommand(COMMAND_KIND.StartProgramWorkout, {
    id: TEST_ID.Workout,
    startedAt: testIsoAt(0),
    localDay: TEST_DAY,
    programWorkoutId,
    cards: places.map(({ id, exerciseSlug }, at) => ({
      id: cardId(at),
      programExerciseId: id,
      sets: [
        {
          id: setId(at),
          ...EMPTY_SET_VALUES,
          ...(exerciseSlug === PLANK.slug ? { timeSec: 20 } : { ...weightIn(60, 'kg'), reps: 5 }),
        },
      ],
    })),
  });

const run = (model: MemoryModel, command: Command): Command | null => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return inverseOf(result);
};
const nextOf = (model: MemoryModel) =>
  model
    .rows(TABLE_NAME.ProgramWorkouts)
    .filter(({ isNext }) => isNext)
    .map(({ name }) => name);

const complete = makeCommand(COMMAND_KIND.CompleteWorkoutSet, {
  id: setId(0),
  doneAt: testIsoAt(30),
});
const finish = makeCommand(COMMAND_KIND.FinishWorkout, {
  id: TEST_ID.Workout,
  finishedAt: testIsoAt(60),
  isLeft: false,
});
/** Begun from a workout of a program, with one set done. */
const doneFrom = (programWorkoutId: string, model = seeded()) => {
  const place = makeProgramExercise({
    id: testUuid(250),
    programWorkoutId,
    ...namedExerciseOf(SQUAT.slug, false),
  });
  if (programWorkoutId === UPPER) run(model, startOf(UPPER));
  else {
    run(
      model,
      makeCommand(COMMAND_KIND.AddProgramExercise, {
        id: place.id,
        programWorkoutId,
        exerciseSlug: SQUAT.slug,
        exerciseId: null,
      }),
    );
    run(model, startOf(programWorkoutId, [place]));
  }
  run(model, complete);
  return model;
};

describe('StartProgramWorkout', () => {
  it('begins with the exercises, their order, supersets and the settings of the library', () => {
    const model = seeded();
    const result = model.execute(startOf(UPPER));
    expect(result.ok).toBe(true);
    expect(result).not.toHaveProperty('inverse');
    expect(model.getRunningWorkout()).toEqual(
      makeWorkout({
        startedAt: testIsoAt(0),
        lastActionAt: testIsoAt(0),
        programWorkoutId: UPPER,
        programWorkoutName: 'Верх А',
        programName: 'Мой сплит',
      }),
    );
    const cards = model.getWorkoutExercises(TEST_ID.Workout);
    expect(
      cards.map((card) => [
        card.id,
        card.exerciseSlug ?? card.exerciseId,
        card.position,
        card.isWithPrevious,
        card.type,
        card.restSec,
        card.numbersFrom,
      ]),
    ).toEqual([
      [cardId(0), SQUAT.slug, 0, false, 'weight_reps', 150, null],
      [cardId(1), TEST_ID.Exercise, 1, false, 'weight_reps', 45, null],
      [cardId(2), PLANK.slug, 2, true, 'time', 90, null],
    ]);
    const sets = model.getWorkoutSets(cards.map(({ id }) => id));
    expect(sets.map(({ id, reps, timeSec, doneAt }) => [id, reps, timeSec, doneAt])).toEqual([
      [setId(0), 5, null, null],
      [setId(1), 5, null, null],
      [setId(2), null, 20, null],
    ]);
  });

  it('begins with what differs in the program over the library, and with the rest of it', () => {
    const [squat, own, plank] = PLACES;
    const model = seeded({
      [TABLE_NAME.ProgramExercises]: [
        { ...squat!, restSec: 60, weightUnit: 'lb' },
        own!,
        { ...plank!, timerMode: 'until_stopped' },
      ],
    });
    run(model, startOf(UPPER));
    expect(
      model
        .getWorkoutExercises(TEST_ID.Workout)
        .map(({ restSec, weightUnit, weightStep, timerMode }) => [
          restSec,
          weightUnit,
          weightStep,
          timerMode,
        ]),
    ).toEqual([
      [60, 'lb', 5, 'planned'],
      [45, 'kg', 2.5, 'planned'],
      [90, 'kg', 2.5, 'until_stopped'],
    ]);
    // Of 60 kg, in the unit it has in the program.
    expect(model.getWorkoutSets([cardId(0)])).toMatchObject([{ weight: 130, reps: 5 }]);
  });

  it('writes nothing of the program, and does not make its workout the next one', () => {
    const model = seeded();
    run(model, startOf(UPPER));
    expect(model.rows(TABLE_NAME.ProgramWorkouts)).toEqual(SEED[TABLE_NAME.ProgramWorkouts]);
    expect(model.rows(TABLE_NAME.ProgramExercises)).toEqual(PLACES);
  });

  it('begins with an exercise of the archive too', () => {
    const model = seeded({ [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise()] });
    expect(model.execute(startOf(UPPER)).ok).toBe(true);
  });

  it.each<[string, MemorySeed, Command, string]>([
    ['a workout there is not', {}, startOf(NONE), 'program_workout_not_found'],
    ['one without an exercise', {}, startOf(LEGS), 'program_workout_empty'],
    [
      'while another workout runs',
      { [TABLE_NAME.Workouts]: [makeWorkout({ id: NONE })] },
      startOf(UPPER),
      'active_workout_exists',
    ],
    ['a card left out', {}, startOf(UPPER, PLACES.slice(1)), 'order_leaves_out'],
    [
      'a card of an exercise it does not have',
      {},
      startOf(UPPER, [...PLACES.slice(1), makeProgramExercise({ id: NONE })]),
      'program_exercise_not_found',
    ],
    [
      'an exercise of the catalog there is not',
      {
        [TABLE_NAME.ProgramExercises]: PLACES.map((row) => ({
          ...row,
          exerciseSlug: 'flying',
          exerciseId: null,
        })),
      },
      startOf(UPPER),
      'catalog_exercise_not_found',
    ],
  ])('refuses %s', (_name, seed, command, reason) => {
    const model = seeded(seed);
    const before = model.domainState();
    expect(model.execute(command)).toEqual(refusal(reason));
    expect(model.domainState()).toEqual(before);
  });
});

describe('the circle of a program', () => {
  it.each([
    ['the next one', LEGS, ['Верх А', 'Фулбади А']],
    ['another one, and the one that was next is passed over', UPPER, ['Ноги Б', 'Фулбади А']],
    [
      'one of a program that is not active, and only that one goes on',
      FULL_A,
      ['Ноги А', 'Фулбади Б'],
    ],
  ])('goes on after %s is finished; «Отменить» brings it back', (_name, id, after) => {
    const model = doneFrom(id);
    expect(nextOf(model)).toEqual(['Ноги А', 'Фулбади А']);
    const before = model.domainState();
    const undo = run(model, finish);
    expect(nextOf(model)).toEqual(after);
    if (undo === null) throw new Error('no «Отменить»');
    run(model, undo);
    expect(model.domainState()).toEqual(before);
  });

  it('after the last one goes on with the first', () => {
    const model = doneFrom(LEGS_B);
    run(model, makeCommand(COMMAND_KIND.MakeProgramWorkoutNext, { id: LEGS_B }));
    run(model, finish);
    expect(nextOf(model)).toEqual(['Ноги А', 'Фулбади А']);
  });

  it('does not go on after a cancelled one', () => {
    const model = seeded();
    run(model, startOf(UPPER));
    run(model, makeCommand(COMMAND_KIND.CancelWorkout, { id: TEST_ID.Workout }));
    expect(nextOf(model)).toEqual(['Ноги А', 'Фулбади А']);
  });

  it.each<[string, string]>([
    ['its workout', COMMAND_KIND.DeleteProgramWorkout],
    ['its program', COMMAND_KIND.DeleteProgram],
  ])(
    'stays where it is once %s was deleted, and the workout is finished with its names',
    (_name, kind) => {
      const model = doneFrom(UPPER);
      run(
        model,
        kind === COMMAND_KIND.DeleteProgram
          ? makeCommand(COMMAND_KIND.DeleteProgram, { id: TEST_ID.Program })
          : makeCommand(COMMAND_KIND.DeleteProgramWorkout, { id: UPPER }),
      );
      const before = nextOf(model);
      run(model, finish);
      expect(nextOf(model)).toEqual(before);
      expect(model.getWorkout(TEST_ID.Workout)).toMatchObject({
        state: 'finished',
        programWorkoutId: UPPER,
        programWorkoutName: 'Верх А',
        programName: 'Мой сплит',
      });
    },
  );

  it('is left by «Отменить» as the user made it since the finish', () => {
    const moved = doneFrom(LEGS);
    const undo = run(moved, finish);
    run(moved, makeCommand(COMMAND_KIND.MakeProgramWorkoutNext, { id: LEGS_B }));
    if (undo === null) throw new Error('no «Отменить»');
    run(moved, undo);
    expect(nextOf(moved)).toEqual(['Ноги Б', 'Фулбади А']);
    expect(moved.getRunningWorkout()?.id).toBe(TEST_ID.Workout);
    const gone = doneFrom(LEGS);
    const back = run(gone, finish);
    run(gone, makeCommand(COMMAND_KIND.DeleteProgramWorkout, { id: LEGS }));
    if (back === null) throw new Error('no «Отменить»');
    run(gone, back);
    expect(nextOf(gone)).toEqual(['Верх А', 'Фулбади А']);
  });
});

describe('a finished workout of a program', () => {
  it('is as it was, with its sets and both names, once the program is renamed and deleted', () => {
    const model = doneFrom(UPPER);
    run(model, finish);
    const past = () => [
      model.rows(TABLE_NAME.Workouts),
      model.rows(TABLE_NAME.WorkoutExercises),
      model.rows(TABLE_NAME.WorkoutSets),
    ];
    const before = past();
    expect(before.map((rows) => rows.length)).toEqual([1, 1, 1]);
    run(model, makeCommand(COMMAND_KIND.RenameProgram, { id: TEST_ID.Program, name: 'Другой' }));
    run(model, makeCommand(COMMAND_KIND.RenameProgramWorkout, { id: UPPER, name: 'Другая' }));
    run(model, makeCommand(COMMAND_KIND.DeleteProgramWorkout, { id: UPPER }));
    run(model, makeCommand(COMMAND_KIND.DeleteProgram, { id: TEST_ID.Program }));
    expect(past()).toEqual(before);
    expect(before[0]).toMatchObject([
      { programWorkoutId: UPPER, programWorkoutName: 'Верх А', programName: 'Мой сплит' },
    ]);
  });
});
