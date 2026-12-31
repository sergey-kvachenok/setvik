import { describe, expect, it } from 'vitest';

import { formatMessage } from '../../i18n/format';
import { LOCALES } from '../../model/constants';
import { NO_PROGRAM_DIFFERENCES, PROGRAM_STATUS, type ProgramStatus } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  type DomainState,
  inverseOf,
  makeCommand,
  makeExercise,
  makeFinishedWorkout,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
  makeSettings,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  type MemorySeed,
  roundTrip,
  TEST_ID,
  TEST_NOW,
  testUuid,
} from '../../testing';
import type { Command } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';
import { programsInOrder } from './known-programs';

// The archive of programs (requirements 6.1): a program there is kept whole and only hidden.

const { Programs, ProgramWorkouts, ProgramExercises } = TABLE_NAME;
const SPLIT = TEST_ID.Program;
const [FULL, HOME, NEW] = [testUuid(100), testUuid(101), testUuid(102)];
const [LEGS, UPPER, FULL_A] = [TEST_ID.ProgramWorkout, testUuid(110), testUuid(111)];
const [PRESS, SECOND] = [TEST_ID.ProgramExercise, testUuid(121)];
const refusal = (reason: string) => ({ ok: false, refusal: reason });

const { Active, Idle, Archived } = PROGRAM_STATUS;

/** «Мой сплит», «Фулбади» and «Дома» with these statuses; the first one has two workouts and two exercises. */
const seedOf = (split: ProgramStatus, full: ProgramStatus, home: ProgramStatus): MemorySeed => ({
  [TABLE_NAME.UserSettings]: [makeSettings()],
  [TABLE_NAME.Exercises]: [makeExercise()],
  [Programs]: [
    makeProgram({ status: split }),
    makeProgram({ id: FULL, name: 'Фулбади', position: 1, status: full }),
    makeProgram({ id: HOME, name: 'Дома', position: 2, status: home }),
  ],
  [ProgramWorkouts]: [
    makeProgramWorkout(),
    makeProgramWorkout({ id: UPPER, name: 'Верх А', position: 1, isNext: false }),
    makeProgramWorkout({ id: FULL_A, programId: FULL, name: 'Фулбади А' }),
    makeProgramWorkout({ id: testUuid(112), programId: HOME, name: 'Дома А' }),
  ],
  [ProgramExercises]: [
    makeProgramExercise(),
    makeProgramExercise({ id: SECOND, position: 1, restSec: 60 }),
  ],
  [TABLE_NAME.ProgramExerciseSets]: [makeProgramExerciseSet({ reps: 8 })],
  // One that was begun from it and finished: the history.
  [TABLE_NAME.Workouts]: [makeFinishedWorkout({ id: testUuid(150), programWorkoutId: LEGS })],
  [TABLE_NAME.WorkoutExercises]: [makeWorkoutExercise({ workoutId: testUuid(150) })],
  [TABLE_NAME.WorkoutSets]: [makeWorkoutSet({ reps: 8, doneAt: TEST_NOW })],
});
const modelOf = (...statuses: Parameters<typeof seedOf>) => createMemoryModel(seedOf(...statuses));

const archive = (id: string) => makeCommand(COMMAND_KIND.ArchiveProgram, { id });
const bringBack = (id: string) =>
  makeCommand(COMMAND_KIND.UnarchiveProgram, { id, activeId: null });
const activate = (id: string) => makeCommand(COMMAND_KIND.ActivateProgram, { id });
const remove = (id: string) => makeCommand(COMMAND_KIND.DeleteProgram, { id });
const run = (model: MemoryModel, command: Command): Command | null => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`${command.kind}: ${result.refusal}`);
  return inverseOf(result);
};
const undo = (model: MemoryModel, inverse: Command | null): void => {
  if (inverse === null) throw new Error('no «Отменить»');
  run(model, inverse);
};

/** The rows of every other table. */
const butPrograms = (state: DomainState) => ({ ...state, [Programs]: [] });

const SIGN = { [Active]: ' *', [Idle]: '', [Archived]: ' (archive)' };
/** The programs in their order, with their places and what each of them is. */
const listed = (model: MemoryModel) =>
  programsInOrder(model).map(
    ({ name, position, status }) => `${String(position)} ${name}${SIGN[status]}`,
  );

describe('ArchiveProgram', () => {
  it.each([
    [
      'the active one: the first of the others becomes active',
      modelOf(Active, Idle, Idle),
      SPLIT,
      ['0 Мой сплит (archive)', '1 Фулбади *', '2 Дома'],
    ],
    [
      'the active one, and one of the archive stands first: it is passed over',
      modelOf(Archived, Active, Idle),
      FULL,
      ['0 Мой сплит (archive)', '1 Фулбади (archive)', '2 Дома *'],
    ],
    [
      'one that is not active: the active one stays',
      modelOf(Active, Idle, Idle),
      FULL,
      ['0 Мой сплит *', '1 Фулбади (archive)', '2 Дома'],
    ],
  ])('%s; it keeps its place, and «Отменить» gives every row back', (_name, model, id, left) => {
    const { before, after } = roundTrip(model, archive(id));
    expect(after).toEqual(before);
    run(model, archive(id));
    expect(listed(model)).toEqual(left);
    expect(butPrograms(model.domainState())).toEqual(butPrograms(before));
  });

  it('writes the one that is active no more first: the table never holds two', () => {
    const result = modelOf(Idle, Idle, Active).execute(archive(HOME));
    expect(result.ok && result.changes.map(({ table, id }) => [table, id])).toEqual([
      [Programs, HOME],
      [Programs, SPLIT],
    ]);
  });

  it('refuses the only one outside the archive, as its delete does', () => {
    const model = modelOf(Archived, Active, Archived);
    expect(model.execute(archive(FULL))).toEqual(refusal('program_only'));
    expect(model.execute(remove(FULL))).toEqual(refusal('program_only'));
    expect(model.execute(archive(testUuid(999)))).toEqual(refusal('program_not_found'));
  });

  it('is undone around a later choice: the program made active since stays so', () => {
    const model = modelOf(Active, Idle, Idle);
    const inverse = run(model, archive(SPLIT));
    run(model, activate(HOME));
    undo(model, inverse);
    expect(listed(model)).toEqual(['0 Мой сплит', '1 Фулбади', '2 Дома *']);
  });

  it('is said with the one that became active, and without it when none did', () => {
    const said = (model: MemoryModel, command: Command) => {
      const description = describeCommand(command, model);
      if (description?.ok !== true) throw new Error('no description');
      return LOCALES.map((locale) => formatMessage(locale, description.message));
    };
    expect(said(modelOf(Active, Idle, Idle), archive(SPLIT))).toEqual([
      'В архиве: Мой сплит · активная — «Фулбади»',
      'Archived: Мой сплит · active: “Фулбади”',
      'W archiwum: Мой сплит · aktywny: „Фулбади”',
    ]);
    expect(said(modelOf(Active, Idle, Idle), archive(FULL))).toEqual([
      'В архиве: Фулбади',
      'Archived: Фулбади',
      'W archiwum: Фулбади',
    ]);
    expect(said(modelOf(Archived, Active, Idle), bringBack(SPLIT))).toEqual([
      'Вернули: Мой сплит',
      'Is back: Мой сплит',
      'Przywrócono: Мой сплит',
    ]);
  });
});

describe('UnarchiveProgram', () => {
  it('puts it where it stood, not active; «Отменить» gives every row back', () => {
    const model = modelOf(Archived, Active, Archived);
    const { before, after } = roundTrip(model, bringBack(SPLIT));
    expect(after).toEqual(before);
    run(model, bringBack(SPLIT));
    expect(listed(model)).toEqual(['0 Мой сплит', '1 Фулбади *', '2 Дома (archive)']);
  });

  it('refuses one that is not in the archive', () => {
    expect(modelOf(Active, Idle, Idle).execute(bringBack(FULL))).toEqual(
      refusal('program_not_archived'),
    );
  });
});

describe('a program in the archive', () => {
  const named = { exerciseSlug: null, exerciseId: TEST_ID.Exercise };
  const [NEW_WORKOUT, NEW_ROW] = [testUuid(130), testUuid(131)];
  it.each<[string, Command]>([
    ['renamed', makeCommand(COMMAND_KIND.RenameProgram, { id: SPLIT, name: 'Осень' })],
    ['made active', activate(SPLIT)],
    ['archived again', archive(SPLIT)],
    ['deleted', remove(SPLIT)],
    [
      'begun',
      makeCommand(COMMAND_KIND.StartProgramWorkout, {
        id: TEST_ID.Workout,
        startedAt: TEST_NOW,
        localDay: '2026-12-31',
        programWorkoutId: LEGS,
        cards: [],
      }),
    ],
    [
      'given a workout',
      makeCommand(COMMAND_KIND.AddProgramWorkout, { id: NEW_WORKOUT, programId: SPLIT, name: 'Б' }),
    ],
    [
      'put in another order',
      makeCommand(COMMAND_KIND.OrderProgramWorkouts, { programId: SPLIT, order: [UPPER, LEGS] }),
    ],
    [
      'changed in the name of a workout',
      makeCommand(COMMAND_KIND.RenameProgramWorkout, { id: UPPER, name: 'Верх' }),
    ],
    [
      'moved to another next workout',
      makeCommand(COMMAND_KIND.MakeProgramWorkoutNext, { id: UPPER }),
    ],
    ['robbed of a workout', makeCommand(COMMAND_KIND.DeleteProgramWorkout, { id: UPPER })],
    [
      'given an exercise',
      makeCommand(COMMAND_KIND.AddProgramExercise, {
        id: NEW_ROW,
        programWorkoutId: LEGS,
        ...named,
      }),
    ],
    ['robbed of an exercise', makeCommand(COMMAND_KIND.RemoveProgramExercise, { id: PRESS })],
    [
      'given another one in its place',
      makeCommand(COMMAND_KIND.ReplaceProgramExercise, {
        replacedId: PRESS,
        id: NEW_ROW,
        ...named,
        sets: [],
      }),
    ],
    [
      'given another order of them',
      makeCommand(COMMAND_KIND.OrderProgramExercises, {
        programWorkoutId: LEGS,
        order: [SECOND, PRESS],
      }),
    ],
    [
      'given a superset',
      makeCommand(COMMAND_KIND.JoinProgramSuperset, { id: PRESS, withId: SECOND }),
    ],
    ['robbed of a superset', makeCommand(COMMAND_KIND.LeaveProgramSuperset, { id: PRESS })],
    [
      'given settings of an exercise',
      makeCommand(COMMAND_KIND.SaveProgramExercise, {
        id: PRESS,
        ...NO_PROGRAM_DIFFERENCES,
        restSec: 90,
        sets: [],
      }),
    ],
  ])('is not %s: it is brought back first', (_name, command) => {
    const model = modelOf(Archived, Active, Idle);
    const before = model.domainState();
    expect(model.execute(command)).toEqual(refusal('program_archived'));
    expect(model.domainState()).toEqual(before);
  });

  it('takes back what was done before it went there', () => {
    const model = modelOf(Active, Idle, Idle);
    const workout = run(model, makeCommand(COMMAND_KIND.DeleteProgramWorkout, { id: UPPER }));
    const exercise = run(model, makeCommand(COMMAND_KIND.RemoveProgramExercise, { id: PRESS }));
    run(model, archive(SPLIT));
    undo(model, exercise);
    undo(model, workout);
    run(model, bringBack(SPLIT));
    expect(butPrograms(model.domainState())).toEqual(
      butPrograms(modelOf(Active, Idle, Idle).domainState()),
    );
  });

  it('loses an own exercise that is deleted from the library, and gets it back with «Отменить»', () => {
    const { Workouts, WorkoutExercises, WorkoutSets } = TABLE_NAME;
    const none = { [Workouts]: [], [WorkoutExercises]: [], [WorkoutSets]: [] };
    const model = createMemoryModel({ ...seedOf(Archived, Active, Idle), ...none });
    const command = makeCommand(COMMAND_KIND.DeleteExercise, { id: TEST_ID.Exercise });
    const { before, after } = roundTrip(model, command);
    expect(after).toEqual(before);
    run(model, command);
    expect(model.getProgramExercises([LEGS])).toEqual([]);
  });

  it('stays there, whatever happens to the others', () => {
    const model = modelOf(Idle, Archived, Active);
    run(model, activate(SPLIT));
    expect(listed(model)).toEqual(['0 Мой сплит *', '1 Фулбади (archive)', '2 Дома']);
    const inverse = run(model, remove(SPLIT));
    expect(listed(model)).toEqual(['0 Фулбади (archive)', '1 Дома *']);
    undo(model, inverse);
    const workout = { id: testUuid(140), name: 'Тренировка 1' };
    run(model, makeCommand(COMMAND_KIND.CreateProgram, { id: NEW, name: 'Программа 4', workout }));
    expect(listed(model)).toEqual([
      '0 Мой сплит',
      '1 Фулбади (archive)',
      '2 Дома',
      '3 Программа 4 *',
    ]);
  });

  it('is never what an «Отменить» of a ready program leaves alone', () => {
    const undoTake = makeCommand(COMMAND_KIND.UndoTakeReadyProgram, { id: HOME, activeId: SPLIT });
    expect(modelOf(Archived, Archived, Active).execute(undoTake)).toEqual(refusal('program_only'));
    const model = modelOf(Archived, Idle, Active);
    run(model, undoTake);
    expect(listed(model)).toEqual(['0 Мой сплит (archive)', '1 Фулбади *']);
  });
});
