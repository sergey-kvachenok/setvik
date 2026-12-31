import { describe, expect, it } from 'vitest';

import { formatMessage } from '../../i18n/format';
import { PROGRAM_NAME_MAX_LENGTH, PROGRAM_STATUS } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  makeCommand,
  makeExercise,
  makeFinishedWorkout,
  makeProgram,
  makeProgramWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  type MemorySeed,
  roundTrip,
  TEST_ID,
  TEST_NOW,
  testUuid,
} from '../../testing';
import { parseCommand } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';
import { programsInOrder } from './known-programs';

const { Programs, ProgramWorkouts } = TABLE_NAME;
const SPLIT = TEST_ID.Program;
const [FULL, HOME, NEW] = [testUuid(100), testUuid(101), testUuid(102)];
const NONE = testUuid(999);
const refusal = (reason: string) => ({ ok: false, refusal: reason });

/** «Мой сплит», which is active, «Фулбади» and «Дома», each with its own next workout. */
const SEED: MemorySeed = {
  [Programs]: [
    makeProgram(),
    makeProgram({ id: FULL, name: 'Фулбади', position: 1, status: PROGRAM_STATUS.Idle }),
    makeProgram({ id: HOME, name: 'Дома', position: 2, status: PROGRAM_STATUS.Idle }),
  ],
  [ProgramWorkouts]: [
    makeProgramWorkout({ isNext: false }),
    makeProgramWorkout({ id: testUuid(110), name: 'Верх А', position: 1 }),
    makeProgramWorkout({ id: testUuid(111), programId: FULL, name: 'Фулбади А' }),
    makeProgramWorkout({ id: testUuid(112), programId: HOME, name: 'Дома А' }),
  ],
};
const seeded = () => createMemoryModel(SEED);

const create = (id = NEW, name = 'Программа 4') =>
  makeCommand(COMMAND_KIND.CreateProgram, {
    id,
    name,
    workout: { id: testUuid(120), name: 'Тренировка 1' },
  });
const rename = (id: string) => makeCommand(COMMAND_KIND.RenameProgram, { id, name: 'Осень' });
const activate = (id: string) => makeCommand(COMMAND_KIND.ActivateProgram, { id });
const remove = (id: string) => makeCommand(COMMAND_KIND.DeleteProgram, { id });

/** The programs in their order, with their places; the active one is marked. */
const listed = (model: MemoryModel) =>
  programsInOrder(model).map(
    ({ name, position, status }) =>
      `${String(position)} ${name}${status === PROGRAM_STATUS.Active ? ' *' : ''}`,
  );

describe('CreateProgram', () => {
  it('stands after the others, is active at once and has one workout, its next one', () => {
    const model = seeded();
    const result = model.execute(create());
    expect(listed(model)).toEqual(['0 Мой сплит', '1 Фулбади', '2 Дома', '3 Программа 4 *']);
    expect(model.getProgramWorkouts(NEW)).toEqual([
      {
        id: testUuid(120),
        programId: NEW,
        name: 'Тренировка 1',
        position: 0,
        isNext: true,
        isDoneInRound: false,
      },
    ]);
    expect(result).not.toHaveProperty('inverse');
  });

  it('is the active one when it is the first', () => {
    const model = createMemoryModel();
    model.execute(create(NEW, 'Программа 1'));
    expect(listed(model)).toEqual(['0 Программа 1 *']);
  });

  it('refuses the id of a program there is', () => {
    expect(seeded().execute(create(FULL))).toEqual(refusal('program_exists'));
  });

  it('takes a name of the length the requirements give and refuses a longer or an empty one', () => {
    const isParsed = (name: string) => parseCommand(create(NEW, name)).ok;
    expect(PROGRAM_NAME_MAX_LENGTH).toBe(40);
    expect(isParsed('а'.repeat(PROGRAM_NAME_MAX_LENGTH))).toBe(true);
    expect(isParsed('а'.repeat(PROGRAM_NAME_MAX_LENGTH + 1))).toBe(false);
    expect(isParsed('  ')).toBe(false);
  });
});

describe('RenameProgram', () => {
  it('changes the name alone, and refuses a program there is not', () => {
    const model = seeded();
    model.execute(rename(FULL));
    expect(listed(model)).toEqual(['0 Мой сплит *', '1 Осень', '2 Дома']);
    expect(model.execute(rename(NONE))).toEqual(refusal('program_not_found'));
  });
});

describe('ActivateProgram', () => {
  it('leaves one active, writes no workout, and «Отменить» gives the mark back', () => {
    const model = seeded();
    const { before, after, result } = roundTrip(model, activate(HOME));
    expect(after).toEqual(before);
    expect(result.ok && result.changes.map(({ table, id }) => [table, id])).toEqual([
      // The one that is active no more is written first: the table never holds two.
      [Programs, SPLIT],
      [Programs, HOME],
    ]);
    model.execute(activate(HOME));
    expect(listed(model)).toEqual(['0 Мой сплит', '1 Фулбади', '2 Дома *']);
  });

  it('refuses the active one and one there is not', () => {
    expect(seeded().execute(activate(SPLIT))).toEqual(refusal('program_active'));
    expect(seeded().execute(activate(NONE))).toEqual(refusal('program_not_found'));
  });

  it('is said by its name', () => {
    const said = describeCommand(activate(FULL), seeded());
    expect(said?.ok === true && formatMessage('ru', said.message)).toBe('Активная: Фулбади');
  });
});

describe('DeleteProgram', () => {
  it.each([
    ['the active one: the first of the others is active', SPLIT, ['0 Фулбади *', '1 Дома']],
    ['one in the middle: the active one stays', FULL, ['0 Мой сплит *', '1 Дома']],
    ['the last one', HOME, ['0 Мой сплит *', '1 Фулбади']],
  ])('%s; «Отменить» brings back the very rows', (_name, id, left) => {
    const model = seeded();
    const { before, after } = roundTrip(model, remove(id));
    expect(after).toEqual(before);
    model.execute(remove(id));
    expect(listed(model)).toEqual(left);
    expect(model.getProgramWorkouts(id)).toEqual([]);
    expect(model.rows(ProgramWorkouts).filter(({ isNext }) => isNext)).toHaveLength(2);
  });

  it('of the active one in the middle makes the first active, and «Отменить» gives it back', () => {
    const model = seeded();
    model.execute(activate(FULL));
    const { before, after } = roundTrip(model, remove(FULL));
    expect(after).toEqual(before);
    model.execute(remove(FULL));
    expect(listed(model)).toEqual(['0 Мой сплит *', '1 Дома']);
  });

  it('comes back active in place of the one made active since, and only once', () => {
    const model = seeded();
    const gone = model.execute(remove(SPLIT));
    model.execute(activate(HOME));
    if (!gone.ok || gone.inverse === undefined) throw new Error('no inverse');
    model.execute(gone.inverse);
    expect(listed(model)).toEqual(['0 Мой сплит *', '1 Фулбади', '2 Дома']);
    expect(model.execute(gone.inverse)).toEqual(refusal('program_exists'));
  });

  it.each([
    ['one that was not active', SPLIT, ['0 Мой сплит *', '1 Дома']],
    ['the active one', HOME, ['0 Мой сплит', '1 Дома *']],
  ])('comes back the last when the list is shorter by then: %s', (_name, active, back) => {
    const model = seeded();
    if (active !== SPLIT) model.execute(activate(active));
    const gone = model.execute(remove(HOME));
    model.execute(remove(FULL));
    if (!gone.ok || gone.inverse === undefined) throw new Error('no inverse');
    expect(model.execute(gone.inverse).ok).toBe(true);
    expect(listed(model)).toEqual(back);
    expect(model.getProgramWorkouts(HOME)).toHaveLength(1);
  });

  it('refuses the only program, and one there is not', () => {
    const model = createMemoryModel({ [Programs]: [makeProgram()] });
    expect(model.execute(remove(SPLIT))).toEqual(refusal('program_only'));
    expect(model.execute(remove(NONE))).toEqual(refusal('program_not_found'));
    expect(listed(model)).toEqual(['0 Мой сплит *']);
  });

  it('writes nothing of the history, nor of the library', () => {
    const past: MemorySeed = {
      [TABLE_NAME.Exercises]: [makeExercise()],
      [TABLE_NAME.Workouts]: [makeFinishedWorkout()],
      [TABLE_NAME.WorkoutExercises]: [makeWorkoutExercise()],
      [TABLE_NAME.WorkoutSets]: [makeWorkoutSet({ reps: 8, doneAt: TEST_NOW })],
    };
    const model = createMemoryModel({ ...SEED, ...past });
    const result = model.execute(remove(SPLIT));
    const tables = new Set(result.ok ? result.changes.map(({ table }) => table) : []);
    expect([...tables]).toEqual([ProgramWorkouts, Programs]);
    expect(model.domainState()).toMatchObject(past);
  });

  it('is said by its name', () => {
    const said = describeCommand(remove(SPLIT), seeded());
    expect(said?.ok === true && formatMessage('ru', said.message)).toBe('Удалено: Мой сплит');
  });
});
