import { COMMAND_KIND } from '@setvik/shared/commands';
import { TABLE_NAME, PROGRAM_STATUS } from '@setvik/shared/model';
import {
  draggedBefore,
  makeProgram,
  makeProgramWorkout,
  TEST_ID,
  testUuid,
} from '@setvik/shared/testing';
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
const archive = ({ run }: StartedApp, id: string) =>
  run({ kind: COMMAND_KIND.ArchiveProgram, payload: { id } });
const bringBack = ({ run }: StartedApp, id: string) =>
  run({ kind: COMMAND_KIND.UnarchiveProgram, payload: { id, activeId: null } });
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
        [FULL]: makeProgram({
          id: FULL,
          name: 'Фулбади',
          position: 1,
          status: PROGRAM_STATUS.Idle,
        }),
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

  it('that went to the archive are there after a restart, and come back whole', () => {
    const app = arranged();
    const before = app.rows();
    archive(app, SPLIT);
    const inArchive = [
      makeProgram({ status: PROGRAM_STATUS.Archived }),
      makeProgram({ id: FULL, name: 'Фулбади', position: 1 }),
    ];
    const restarted = app.restart();
    const after = restarted.rows();
    expect(after[TABLE_NAME.Programs]).toEqual(expect.arrayContaining(inArchive));
    expect({ ...after, [TABLE_NAME.Programs]: before[TABLE_NAME.Programs] }).toEqual(before);
    bringBack(restarted, SPLIT);
    activate(restarted, SPLIT);
    expect(restarted.rows()[TABLE_NAME.Programs]).toEqual(
      expect.arrayContaining([...before[TABLE_NAME.Programs]]),
    );
  });

  it.each<[string, (app: StartedApp) => ReturnType<StartedApp['run']>]>([
    ['another one made active', (app) => activate(app, FULL)],
    ['a delete of the active one', (app) => remove(app, SPLIT)],
    ['a delete of the other one', (app) => remove(app, FULL)],
    ['the archiving of the active one', (app) => archive(app, SPLIT)],
    ['the archiving of the other one', (app) => archive(app, FULL)],
  ])('are as they were after «Отменить» of %s', (_name, act) => {
    const app = arranged();
    expectUndone(app, () => act(app));
  });

  it('and after «Отменить» of a return from the archive', () => {
    const app = arranged();
    archive(app, SPLIT);
    expectUndone(app, () => bringBack(app, SPLIT));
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
      makeProgram({ id: FULL, name: 'Фулбади', position: 1, status: PROGRAM_STATUS.Idle }),
      makeProgram({ id: LATER, name: 'Программа 2', position: 2, status: PROGRAM_STATUS.Idle }),
    ];
    expect(programs(app)).toHaveLength(expected.length);
    expect(programs(app)).toEqual(expect.arrayContaining(expected));
    expect(programs(app.restart())).toEqual(programs(app));
    expect(app.state().programWorkoutIds[SPLIT]).toEqual([UPPER, LEGS, LEGS_B]);
  });
});
