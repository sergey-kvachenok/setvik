import { describe, expect, it } from 'vitest';

import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  draggedBefore,
  makeCommand,
  makeProgram,
  makeProgramWorkout,
  type MemorySeed,
  TEST_ID,
  testUuid,
} from '../../testing';
import { COMMAND_KIND } from '../vocabulary';

const [LEGS, UPPER, LEGS_B] = [TEST_ID.ProgramWorkout, testUuid(110), testUuid(111)];
const OTHER = { program: testUuid(100), workout: testUuid(112) };
const [NEW, NONE] = [testUuid(120), testUuid(999)];
const refusal = (reason: string) => ({ ok: false, refusal: reason });

/** Three workouts of «Мой сплит», of which the second is next, and one of another program. */
const SEED: MemorySeed = {
  [TABLE_NAME.Programs]: [
    makeProgram(),
    makeProgram({ id: OTHER.program, position: 1, isActive: false }),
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
