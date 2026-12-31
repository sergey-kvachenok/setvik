import { describe, expect, it } from 'vitest';

import { newSet } from '../../exercise/set-editor';
import { formatMessage } from '../../i18n/format';
import type { PlannedSet } from '../../model/exercise';
import { NO_GROUP } from '../../model/group';
import { NO_PROGRAM_DIFFERENCES, PROGRAM_STATUS } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  inverseOf,
  letterAt,
  makeArchivedExercise,
  makeArchivedGroup,
  makeCatalog,
  makeCommand,
  makeExercise,
  makeOwnGroup,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
  makeSettings,
  type MemoryModel,
  roundTrip,
  rowsOfShape,
  shapeOfRows,
  SQUAT,
  TEST_ID,
  testUuid,
} from '../../testing';
import { type Command, parseCommand } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';

// The exercises of the workouts of programs (requirements 6.2, 5.6, 4.7), written as «[AB]C» (superset-shape.ts).
// The exercise of a letter is the user's own, «Упр A», and may stand in each of the workouts.

const [LEGS, UPPER, OTHER] = [TEST_ID.ProgramWorkout, testUuid(110), testUuid(112)];
const OTHER_PROGRAM = testUuid(100);
const NONE = testUuid(999);
const own = (letter: string) => testUuid(160 + letterAt(letter));
const legs = (letter: string) => testUuid(200 + letterAt(letter));
const upper = (letter: string) => testUuid(300 + letterAt(letter));
const other = (letter: string) => testUuid(400 + letterAt(letter));

type Shapes = { readonly legs?: string; readonly upper?: string; readonly other?: string };
/** Two workouts of the active program, and one of another; each with the exercises of its shape. */
const programsOf = (shapes: Shapes, more: Parameters<typeof createMemoryModel>[0] = {}) => {
  const rowsIn = (programWorkoutId: string, idOf: (letter: string) => string, shape = '') =>
    rowsOfShape(shape).map(({ letter, position, isWithPrevious }) =>
      makeProgramExercise({
        id: idOf(letter),
        programWorkoutId,
        position,
        isWithPrevious,
        exerciseId: own(letter),
        // Each has something of its own there, which goes and comes back with it.
        restSec: 60 + 5 * letterAt(letter),
      }),
    );
  const rows = [
    ...rowsIn(LEGS, legs, shapes.legs),
    ...rowsIn(UPPER, upper, shapes.upper),
    ...rowsIn(OTHER, other, shapes.other),
  ];
  return createMemoryModel(
    {
      [TABLE_NAME.UserSettings]: [makeSettings()],
      [TABLE_NAME.Exercises]: Array.from('ABCDN').map((letter) =>
        makeExercise({ id: own(letter), name: `Упр ${letter}` }),
      ),
      [TABLE_NAME.Programs]: [
        makeProgram(),
        makeProgram({ id: OTHER_PROGRAM, position: 1, status: PROGRAM_STATUS.Idle }),
      ],
      [TABLE_NAME.ProgramWorkouts]: [
        makeProgramWorkout(),
        makeProgramWorkout({ id: UPPER, name: 'Верх А', position: 1, isNext: false }),
        makeProgramWorkout({ id: OTHER, programId: OTHER_PROGRAM }),
      ],
      [TABLE_NAME.ProgramExercises]: rows,
      [TABLE_NAME.ProgramExerciseSets]: rows.flatMap(({ id }, at) =>
        [0, 1].map((position) =>
          makeProgramExerciseSet({
            id: testUuid(600 + 2 * at + position),
            programExerciseId: id,
            position,
            reps: 5,
          }),
        ),
      ),
      ...more,
    },
    makeCatalog(1, SQUAT),
  );
};

const shapeOf = (model: MemoryModel, workoutId: string = LEGS): string => {
  const rows = model.getProgramExercises([workoutId]);
  expect(rows.map(({ position }) => position)).toEqual([...rows.keys()]);
  expect(rows[0]?.isWithPrevious ?? false).toBe(false);
  const idOf = { [LEGS]: legs, [UPPER]: upper, [OTHER]: other }[workoutId] ?? own;
  return shapeOfRows(rows, idOf);
};

const run = (model: MemoryModel, command: Command): Command => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return inverseOf(result) ?? command;
};
const refusal = (reason: string) => ({ ok: false, refusal: reason });
const said = (model: MemoryModel, command: Command) => {
  const description = describeCommand(command, model);
  return description?.ok === true && formatMessage('ru', description.message);
};

const N = { exerciseSlug: null, exerciseId: own('N') };
const add = (
  named: { exerciseSlug: string | null; exerciseId: string | null } = N,
  id = legs('N'),
) => makeCommand(COMMAND_KIND.AddProgramExercise, { id, programWorkoutId: LEGS, ...named });
const remove = (letter: string) =>
  makeCommand(COMMAND_KIND.RemoveProgramExercise, { id: legs(letter) });
const replace = (letter: string, sets: readonly PlannedSet[] = []) =>
  makeCommand(COMMAND_KIND.ReplaceProgramExercise, {
    id: legs('N'),
    ...N,
    replacedId: legs(letter),
    sets: [...sets],
  });
const join = (letter: string, withLetter: string) =>
  makeCommand(COMMAND_KIND.JoinProgramSuperset, { id: legs(letter), withId: legs(withLetter) });
const leave = (letter: string) =>
  makeCommand(COMMAND_KIND.LeaveProgramSuperset, { id: legs(letter) });
const order = (letters: string, programWorkoutId: string = LEGS) =>
  makeCommand(COMMAND_KIND.OrderProgramExercises, {
    programWorkoutId,
    order: Array.from(letters).map(legs),
  });
const forget = (letter: string) => makeCommand(COMMAND_KIND.DeleteExercise, { id: own(letter) });

describe('AddProgramExercise', () => {
  it('stands after the others, alone, and is as in the library', () => {
    const model = programsOf({ legs: '[AB]', upper: 'A' });
    run(model, add());
    expect(shapeOf(model)).toBe('[AB]N');
    expect(shapeOf(model, UPPER)).toBe('A');
    run(model, add({ exerciseSlug: SQUAT.slug, exerciseId: null }, NONE));
    expect(model.rows(TABLE_NAME.ProgramExercises, [NONE])).toEqual([
      {
        id: NONE,
        programWorkoutId: LEGS,
        position: 3,
        isWithPrevious: false,
        exerciseSlug: SQUAT.slug,
        exerciseId: null,
        ...NO_PROGRAM_DIFFERENCES,
      },
    ]);
    expect(model.getProgramExerciseSets([NONE])).toEqual([]);
  });

  it('refuses what is not there, what is there already and what is in the archive', () => {
    const elsewhere = makeCommand(COMMAND_KIND.AddProgramExercise, {
      id: legs('N'),
      programWorkoutId: NONE,
      ...N,
    });
    expect(programsOf({}).execute(elsewhere)).toEqual(refusal('program_workout_not_found'));
    expect(programsOf({ upper: 'A' }).execute(add(N, upper('A')))).toEqual(
      refusal('program_exercise_exists'),
    );
    expect(programsOf({}).execute(add({ ...N, exerciseId: NONE }))).toEqual(
      refusal('exercise_not_found'),
    );
    expect(programsOf({}).execute(add({ exerciseSlug: 'flying', exerciseId: null }))).toEqual(
      refusal('catalog_exercise_not_found'),
    );
    const archived = programsOf(
      {},
      { [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise({ ...N })] },
    );
    expect(archived.execute(add())).toEqual(refusal('exercise_archived'));
    const inArchivedGroup = programsOf(
      {},
      {
        [TABLE_NAME.OwnGroups]: [makeOwnGroup()],
        [TABLE_NAME.ArchivedGroups]: [makeArchivedGroup()],
        [TABLE_NAME.Exercises]: [
          makeExercise({ id: own('N'), ...NO_GROUP, ownGroupId: TEST_ID.OwnGroup }),
        ],
      },
    );
    expect(inArchivedGroup.execute(add())).toEqual(refusal('group_archived'));
    expect(parseCommand(add({ exerciseSlug: SQUAT.slug, exerciseId: own('N') })).ok).toBe(false);
  });
});

describe('RemoveProgramExercise', () => {
  it.each([
    ['ABC', 'A', 'BC'],
    ['A[BC]D', 'B', 'ACD'],
    ['A[BCD]', 'C', 'A[BD]'],
    ['A', 'A', ''],
  ])('of %s takes %s and leaves %s; «Отменить» restores the very rows', (shape, letter, left) => {
    const model = programsOf({ legs: shape, upper: shape });
    expect(said(model, remove(letter))).toBe(`Убрано: Упр ${letter}`);
    const { before, after } = roundTrip(model, remove(letter));
    expect(after).toEqual(before);
    run(model, remove(letter));
    expect(shapeOf(model)).toBe(left);
    expect(shapeOf(model, UPPER)).toBe(shape);
  });

  it('comes back to its superset wherever that stands by now, and alone once there is none', () => {
    const model = programsOf({ legs: 'A[BCD]' });
    const undo = run(model, remove('C'));
    run(model, order('BDA'));
    run(model, undo);
    expect(shapeOf(model)).toBe('[BCD]A');
    const alone = programsOf({ legs: '[AB]' });
    const back = run(alone, remove('A'));
    run(alone, remove('B'));
    run(alone, back);
    expect(shapeOf(alone)).toBe('A');
  });

  it('is not undone once the workout or the own exercise is gone, and an archived one comes back', () => {
    const undo = run(programsOf({ legs: 'AB' }), remove('A'));
    const nowhere = programsOf({}, { [TABLE_NAME.ProgramWorkouts]: [] });
    expect(nowhere.execute(undo)).toEqual(refusal('program_workout_not_found'));
    const nothing = programsOf({ legs: 'B' }, { [TABLE_NAME.Exercises]: [] });
    expect(nothing.execute(undo)).toEqual(refusal('exercise_not_found'));
    expect(programsOf({ legs: 'AB' }).execute(undo)).toEqual(refusal('program_exercise_exists'));
    const archived = programsOf(
      { legs: 'AB' },
      { [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise({ ...N, exerciseId: own('A') })] },
    );
    const { before, after } = roundTrip(archived, remove('A'));
    expect(after).toEqual(before);
  });
});

describe('ReplaceProgramExercise', () => {
  it.each([
    ['ABC', 'B', 'ANC'],
    ['[AB]C', 'A', '[NB]C'],
    ['[AB]C', 'B', '[AN]C'],
  ])(
    'of %s puts N in the place of %s: %s; «Отменить» restores the very rows',
    (shape, letter, now) => {
      const model = programsOf({ legs: shape });
      const { before, after } = roundTrip(model, replace(letter));
      expect(after).toEqual(before);
      const undo = run(model, replace(letter));
      expect(shapeOf(model)).toBe(now);
      run(model, order(now.replace(/[[\]]/g, '')));
      run(model, undo);
      expect(shapeOf(model)).toBe(shape);
    },
  );

  it('comes with the sets the gesture says and with nothing else of its own', () => {
    const model = programsOf({ legs: 'AB' });
    const sets = [5, 3].map((reps, at) => ({ ...newSet(testUuid(700 + at)), reps }));
    const { before, after } = roundTrip(model, replace('A', sets));
    expect(after).toEqual(before);
    run(model, replace('A', sets));
    expect(model.rows(TABLE_NAME.ProgramExercises, [legs('N')])).toMatchObject([
      { position: 0, ...N, ...NO_PROGRAM_DIFFERENCES },
    ]);
    expect(model.getProgramExerciseSets([legs('N')]).map(({ reps }) => reps)).toEqual([5, 3]);
    expect(model.getProgramExerciseSets([legs('A')])).toEqual([]);
    const timed = programsOf({ legs: 'A' });
    expect(timed.execute(replace('A', [{ ...newSet(testUuid(700)), timeSec: 30 }]))).toEqual(
      refusal('invalid_payload'),
    );
  });

  it('is not undone once what came instead is gone', () => {
    const model = programsOf({ legs: 'AB' });
    const undo = run(model, replace('A'));
    run(model, remove('N'));
    expect(model.execute(undo)).toEqual(refusal('program_exercise_not_found'));
  });

  it('refuses one that is not there, an id that is taken and an exercise of the archive', () => {
    expect(programsOf({}).execute(replace('A'))).toEqual(refusal('program_exercise_not_found'));
    expect(programsOf({ legs: 'AN' }).execute(replace('A'))).toEqual(
      refusal('program_exercise_exists'),
    );
    const archived = programsOf(
      { legs: 'A' },
      { [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise({ ...N })] },
    );
    expect(archived.execute(replace('A'))).toEqual(refusal('exercise_archived'));
  });
});

describe('the order and the supersets of a program workout', () => {
  it('a drag writes the places that change, and only in its workout', () => {
    const model = programsOf({ legs: 'A[BC]D', upper: 'AB' });
    const result = model.execute(order('BCAD'));
    expect(result.ok && result.changes).toHaveLength(3);
    expect(result).not.toHaveProperty('inverse');
    expect([shapeOf(model), shapeOf(model, UPPER)]).toEqual(['[BC]AD', 'AB']);
    expect(model.execute(order('BCAD'))).toEqual({ ok: true, changes: [] });
  });

  it.each([
    ['ABD', 'order_leaves_out'],
    ['ABBCD', 'order_names_twice'],
    ['ABCDE', 'program_exercise_not_found'],
    ['ABDC', 'order_tears_superset'],
  ])('refuses the order %s of A[BC]D', (letters, reason) => {
    expect(programsOf({ legs: 'A[BC]D' }).execute(order(letters))).toEqual(refusal(reason));
  });

  it('refuses the order of a workout there is not', () => {
    expect(programsOf({}).execute(order('', NONE))).toEqual(refusal('program_workout_not_found'));
  });

  it.each([
    ['ABCD', 'D', 'B', 'A[BD]C', 'Суперсет: Упр B + Упр D'],
    ['ABCD', 'A', 'C', '[AC]BD', 'Суперсет: Упр A + Упр C'],
    ['A[BC]D', 'A', 'C', '[BCA]D', 'Суперсет: Упр B + Упр C + Упр A'],
  ])('of %s joins %s with %s: %s; «Отменить» restores the rows', (shape, a, b, now, text) => {
    const model = programsOf({ legs: shape });
    expect(said(model, join(a, b))).toBe(text);
    const { before, after } = roundTrip(model, join(a, b));
    expect(after).toEqual(before);
    run(model, join(a, b));
    expect(shapeOf(model)).toBe(now);
  });

  it('leaves a superset right after it, and one of a single exercise is none', () => {
    const model = programsOf({ legs: '[ABC]D' });
    run(model, leave('A'));
    expect(shapeOf(model)).toBe('[BC]AD');
    run(model, leave('B'));
    expect(shapeOf(model)).toBe('CBAD');
    expect(model.execute(leave('B'))).toEqual(refusal('exercise_alone'));
  });

  it('joins no exercise of another workout, and none with itself or with its own superset', () => {
    const model = programsOf({ legs: '[AB]', upper: 'C' });
    const across = makeCommand(COMMAND_KIND.JoinProgramSuperset, {
      id: legs('A'),
      withId: upper('C'),
    });
    expect(model.execute(across)).toEqual(refusal('program_exercise_not_found'));
    expect(model.execute(join('A', 'B'))).toEqual(refusal('exercises_together'));
    expect(parseCommand(join('A', 'A')).ok).toBe(false);
  });
});

describe('an own exercise that is deleted', () => {
  const shapes = { legs: 'A[BC]', upper: '[AB]', other: 'DA' };
  const all = (model: MemoryModel) => [LEGS, UPPER, OTHER].map((id) => shapeOf(model, id));

  it('leaves every program, and «Отменить» puts it back at its places and in its supersets', () => {
    const model = programsOf(shapes);
    const { before, after } = roundTrip(model, forget('B'));
    expect(after).toEqual(before);
    run(model, forget('B'));
    expect(all(model)).toEqual(['AC', 'A', 'DA']);
    run(model, forget('A'));
    expect(all(model)).toEqual(['C', '', 'D']);
    expect(model.rows(TABLE_NAME.ProgramWorkouts)).toHaveLength(3);
  });

  it('comes back twice into a workout it stood in twice', () => {
    const twice = programsOf(
      {},
      {
        [TABLE_NAME.ProgramExercises]: ['A', 'B', 'C'].map((letter, position) =>
          makeProgramExercise({
            id: legs(letter),
            position,
            exerciseId: own(letter === 'C' ? 'A' : letter),
          }),
        ),
      },
    );
    const { before, after } = roundTrip(twice, forget('A'));
    expect(after).toEqual(before);
  });

  it('comes back without a place in a program that was deleted since', () => {
    const model = programsOf(shapes);
    const undo = run(model, forget('A'));
    run(model, makeCommand(COMMAND_KIND.DeleteProgram, { id: OTHER_PROGRAM }));
    run(model, undo);
    expect(all(model)).toEqual(['A[BC]', '[AB]', '']);
    expect(model.getExercise(own('A'))).not.toBeNull();
  });
});

describe('a deleted program', () => {
  const deleteOther = makeCommand(COMMAND_KIND.DeleteProgram, { id: OTHER_PROGRAM });

  it('takes the exercises of its workouts, and «Отменить» restores the very rows', () => {
    const model = programsOf({ legs: 'AB', other: 'A[BC]D' });
    const { before, after } = roundTrip(model, deleteOther);
    expect(after).toEqual(before);
    run(model, deleteOther);
    expect(model.rows(TABLE_NAME.ProgramExercises).map(({ id }) => id)).toEqual([
      legs('A'),
      legs('B'),
    ]);
    expect(model.rows(TABLE_NAME.ProgramExerciseSets)).toHaveLength(4);
  });

  it('comes back without an own exercise that was deleted since, as every program is', () => {
    const model = programsOf({ other: 'A[BC]D' });
    const undo = run(model, deleteOther);
    run(model, forget('B'));
    run(model, undo);
    expect(shapeOf(model, OTHER)).toBe('ACD');
  });
});
