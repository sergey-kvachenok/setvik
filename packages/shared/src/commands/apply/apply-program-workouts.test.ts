import { describe, expect, it } from 'vitest';

import { PROGRAM_STATUS } from '../../model/program';
import { formatMessage } from '../../i18n/format';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  draggedBefore,
  makeCommand,
  inverseOf,
  makeExercise,
  makeProgram,
  makeProgramExercise,
  makeProgramWorkout,
  type MemorySeed,
  roundTrip,
  TEST_ID,
  testUuid,
} from '../../testing';
import type { Command } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';

const [LEGS, UPPER, LEGS_B] = [TEST_ID.ProgramWorkout, testUuid(110), testUuid(111)];
const OTHER = { program: testUuid(100), workout: testUuid(112) };
const [NEW, NONE] = [testUuid(120), testUuid(999)];
const refusal = (reason: string) => ({ ok: false, refusal: reason });

/** Three workouts of «Мой сплит», of which the second is next, and one of another program. */
const SEED: MemorySeed = {
  [TABLE_NAME.Programs]: [
    makeProgram(),
    makeProgram({ id: OTHER.program, position: 1, status: PROGRAM_STATUS.Idle }),
  ],
  [TABLE_NAME.ProgramWorkouts]: [
    makeProgramWorkout({ isNext: false }),
    makeProgramWorkout({ id: UPPER, name: 'Верх А', position: 1 }),
    makeProgramWorkout({ id: LEGS_B, name: 'Ноги Б', position: 2, isNext: false }),
    makeProgramWorkout({ id: OTHER.workout, programId: OTHER.program }),
  ],
};
const seeded = () => createMemoryModel(SEED);
type Model = ReturnType<typeof seeded>;

const listed = (model: Model, programId: string = TEST_ID.Program) =>
  model
    .getProgramWorkouts(programId)
    .map(({ name, position, isNext }) => `${String(position)} ${name}${isNext ? ' - next' : ''}`);

const add = (id = NEW, programId: string = TEST_ID.Program) =>
  makeCommand(COMMAND_KIND.AddProgramWorkout, { id, programId, name: 'Тренировка 4' });
const order = (ids: readonly string[], programId: string = TEST_ID.Program) =>
  makeCommand(COMMAND_KIND.OrderProgramWorkouts, { programId, order: [...ids] });

it('what was done in the round stays with its workout, whatever is made of the program', () => {
  const rows = SEED[TABLE_NAME.ProgramWorkouts]!.map((row) => ({
    ...row,
    isDoneInRound: row.id === LEGS || row.id === OTHER.workout,
  }));
  const done = (model: Model) =>
    model
      .rows(TABLE_NAME.ProgramWorkouts)
      .flatMap(({ id, isDoneInRound }) => (isDoneInRound ? [id] : []));
  const commands: readonly Command[] = [
    add(),
    order([LEGS_B, UPPER, LEGS]),
    makeCommand(COMMAND_KIND.MakeProgramWorkoutNext, { id: LEGS }),
    makeCommand(COMMAND_KIND.RenameProgramWorkout, { id: LEGS, name: 'Ноги' }),
    makeCommand(COMMAND_KIND.DeleteProgramWorkout, { id: UPPER }),
  ];
  for (const command of commands) {
    const model = createMemoryModel({ ...SEED, [TABLE_NAME.ProgramWorkouts]: rows });
    expect(model.execute(command).ok).toBe(true);
    expect(done(model)).toEqual([LEGS, OTHER.workout]);
  }
  // A delete takes it along, and «Отменить» brings it back.
  for (const command of [
    makeCommand(COMMAND_KIND.DeleteProgramWorkout, { id: LEGS }),
    makeCommand(COMMAND_KIND.DeleteProgram, { id: TEST_ID.Program }),
  ]) {
    const model = createMemoryModel({ ...SEED, [TABLE_NAME.ProgramWorkouts]: rows });
    const { before, undoResult, after } = roundTrip(model, command);
    expect(undoResult?.ok).toBe(true);
    expect(after).toEqual(before);
  }
});

describe('AddProgramWorkout', () => {
  it('stands after the others and leaves the next one', () => {
    const model = seeded();
    expect(model.execute(add())).not.toHaveProperty('inverse');
    expect(listed(model)).toEqual(['0 Ноги А', '1 Верх А - next', '2 Ноги Б', '3 Тренировка 4']);
    expect(listed(model, OTHER.program)).toEqual(['0 Ноги А - next']);
  });

  it('refuses a program there is not, and the id of a workout of any program', () => {
    expect(seeded().execute(add(NEW, NONE))).toEqual(refusal('program_not_found'));
    expect(seeded().execute(add(OTHER.workout))).toEqual(refusal('program_workout_exists'));
  });
});

describe('OrderProgramWorkouts', () => {
  const ALL = [LEGS, UPPER, LEGS_B];

  it('writes the places that change, and «Следующая» stays with its workout', () => {
    const model = seeded();
    const result = model.execute(order(draggedBefore(ALL, UPPER, LEGS)));
    expect(result.ok && result.changes).toHaveLength(2);
    expect(result).not.toHaveProperty('inverse');
    expect(listed(model)).toEqual(['0 Верх А - next', '1 Ноги А', '2 Ноги Б']);
    expect(listed(model, OTHER.program)).toEqual(['0 Ноги А - next']);
  });

  it('of the order there is writes nothing', () => {
    expect(seeded().execute(order(ALL))).toEqual({ ok: true, changes: [] });
  });

  it.each([
    ['one left out', [LEGS, UPPER], 'order_leaves_out'],
    ['one named twice', [LEGS, UPPER, UPPER], 'order_names_twice'],
    ['one of another program', [LEGS, UPPER, OTHER.workout], 'program_workout_not_found'],
  ])('refuses an order with %s', (_name, ids, reason) => {
    expect(seeded().execute(order(ids))).toEqual(refusal(reason));
  });

  it('refuses a program there is not', () => {
    expect(seeded().execute(order([], NONE))).toEqual(refusal('program_not_found'));
  });
});

const rename = (id: string, name: string) =>
  makeCommand(COMMAND_KIND.RenameProgramWorkout, { id, name });
const next = (id: string) => makeCommand(COMMAND_KIND.MakeProgramWorkoutNext, { id });
const remove = (id: string) => makeCommand(COMMAND_KIND.DeleteProgramWorkout, { id });
const run = (model: Model, command: Command): Command | null => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return inverseOf(result);
};
const undo = (model: Model, inverse: Command | null) => {
  if (inverse === null) throw new Error('no «Отменить»');
  return model.execute(inverse);
};
const said = (model: Model, command: Command) => {
  const description = describeCommand(command, model);
  return description?.ok === true && formatMessage('ru', description.message);
};

describe('RenameProgramWorkout', () => {
  it('changes the name alone and has no «Отменить»', () => {
    const model = seeded();
    expect(run(model, rename(UPPER, 'Верх Б'))).toBeNull();
    expect(listed(model)).toEqual(['0 Ноги А', '1 Верх Б - next', '2 Ноги Б']);
    expect(model.execute(rename(NONE, 'Верх Б'))).toEqual(refusal('program_workout_not_found'));
  });
});

describe('MakeProgramWorkoutNext', () => {
  it('moves the mark in its program only; «Отменить» moves it back', () => {
    const model = seeded();
    expect(said(model, next(LEGS_B))).toBe('Следующая: Ноги Б');
    const { before, after } = roundTrip(model, next(LEGS_B));
    expect(after).toEqual(before);
    run(model, next(LEGS_B));
    expect(listed(model)).toEqual(['0 Ноги А', '1 Верх А', '2 Ноги Б - next']);
    expect(listed(model, OTHER.program)).toEqual(['0 Ноги А - next']);
  });

  it('refuses the one that is next, and one that is not there', () => {
    expect(seeded().execute(next(UPPER))).toEqual(refusal('program_workout_next'));
    expect(seeded().execute(next(NONE))).toEqual(refusal('program_workout_not_found'));
  });
});

describe('DeleteProgramWorkout', () => {
  /** The same workouts, with an exercise in the first and two of a superset in the second. */
  const filled = () =>
    createMemoryModel({
      ...SEED,
      [TABLE_NAME.Exercises]: [makeExercise()],
      [TABLE_NAME.ProgramExercises]: [
        makeProgramExercise(),
        makeProgramExercise({ id: testUuid(201), programWorkoutId: UPPER }),
        makeProgramExercise({
          id: testUuid(202),
          programWorkoutId: UPPER,
          position: 1,
          isWithPrevious: true,
        }),
      ],
    });

  it.each([
    ['the first', LEGS, ['0 Верх А - next', '1 Ноги Б'], 2],
    ['the next one, and the one behind it is next', UPPER, ['0 Ноги А', '1 Ноги Б - next'], 1],
    ['the last', LEGS_B, ['0 Ноги А', '1 Верх А - next'], 3],
  ])('takes %s with its exercises; «Отменить» restores the very rows', (_name, id, left, rows) => {
    const model = filled();
    const { before, after } = roundTrip(model, remove(id));
    expect(after).toEqual(before);
    run(model, remove(id));
    expect(listed(model)).toEqual(left);
    expect(model.rows(TABLE_NAME.ProgramExercises)).toHaveLength(rows);
    expect(listed(model, OTHER.program)).toEqual(['0 Ноги А - next']);
  });

  it('of the last one, when it was next, makes the first one next', () => {
    const model = filled();
    run(model, next(LEGS_B));
    const { before, after } = roundTrip(model, remove(LEGS_B));
    expect(after).toEqual(before);
    expect(said(model, remove(LEGS_B))).toBe('Удалено: Ноги Б');
    run(model, remove(LEGS_B));
    expect(listed(model)).toEqual(['0 Ноги А - next', '1 Верх А']);
  });

  it('refuses the only workout of a program, and one that is not there', () => {
    expect(seeded().execute(remove(OTHER.workout))).toEqual(refusal('program_workout_only'));
    expect(seeded().execute(remove(NONE))).toEqual(refusal('program_workout_not_found'));
  });

  it('is undone beside another one made next since, which stays next', () => {
    const model = filled();
    const back = run(model, remove(UPPER));
    run(model, next(LEGS));
    expect(undo(model, back).ok).toBe(true);
    expect(listed(model)).toEqual(['0 Ноги А - next', '1 Верх А', '2 Ноги Б']);
  });

  it('is undone at the end of a list that is too short for its place by now', () => {
    const model = filled();
    const back = run(model, remove(LEGS_B));
    run(model, remove(LEGS));
    expect(undo(model, back).ok).toBe(true);
    expect(listed(model)).toEqual(['0 Верх А - next', '1 Ноги Б']);
  });

  it('is undone without an own exercise that was deleted since', () => {
    const model = filled();
    const back = run(model, remove(UPPER));
    run(model, makeCommand(COMMAND_KIND.DeleteExercise, { id: TEST_ID.Exercise }));
    expect(undo(model, back).ok).toBe(true);
    expect(listed(model)).toEqual(['0 Ноги А', '1 Верх А - next', '2 Ноги Б']);
    expect(model.rows(TABLE_NAME.ProgramExercises)).toEqual([]);
  });

  it('is not undone once its program is gone, nor twice', () => {
    const model = filled();
    const back = run(model, remove(LEGS));
    expect(undo(model, back).ok).toBe(true);
    expect(undo(model, back)).toEqual(refusal('program_workout_exists'));
    run(model, remove(LEGS));
    run(model, makeCommand(COMMAND_KIND.DeleteProgram, { id: TEST_ID.Program }));
    expect(undo(model, back)).toEqual(refusal('program_not_found'));
  });
});
