import { describe, expect, it } from 'vitest';

import { weightIn } from '../../exercise/set-editor';
import { cardioFlagsOf } from '../../model/cardio-fields';
import { plannedSetOf } from '../../model/exercise';
import { type ProgramDifferences, NO_PROGRAM_DIFFERENCES } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  inverseOf,
  makeArchivedExercise,
  makeArchivedGroup,
  makeCommand,
  makeExercise,
  makeExerciseSet,
  makeOwnGroup,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
  makeSettings,
  type MemorySeed,
  TEST_ID,
  testUuid,
} from '../../testing';
import { parseCommand } from '../command';
import { COMMAND_KIND } from '../vocabulary';

// «Сохранить» of an exercise of a program (requirements 6.3, 3.2).

const NONE = testUuid(999);
const refusal = (reason: string) => ({ ok: false, refusal: reason });
const seeded = (more: MemorySeed = {}) =>
  createMemoryModel({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Exercises]: [makeExercise({ equipment: 'barbell' })],
    [TABLE_NAME.ExerciseSets]: [makeExerciseSet({ ...weightIn(100, 'kg'), reps: 5 })],
    [TABLE_NAME.Programs]: [makeProgram()],
    [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout()],
    [TABLE_NAME.ProgramExercises]: [makeProgramExercise()],
    ...more,
  });

const FILLED = plannedSetOf(makeExerciseSet({ reps: 8 }));
const set = (n: number) => ({ ...FILLED, id: testUuid(n) });
const save = (differences: Partial<ProgramDifferences>, sets = [set(500), set(501)]) =>
  makeCommand(COMMAND_KIND.SaveProgramExercise, {
    id: TEST_ID.ProgramExercise,
    ...NO_PROGRAM_DIFFERENCES,
    ...differences,
    sets,
  });

describe('SaveProgramExercise', () => {
  it('writes what differs to the row, which keeps its place, and the sets in their order', () => {
    const model = seeded();
    const result = model.execute(
      save({ restSec: 60, equipment: 'dumbbell', changesEquipment: true }),
    );
    expect(inverseOf(result)).toBeNull();
    expect(model.rows(TABLE_NAME.ProgramExercises)).toEqual([
      makeProgramExercise({ restSec: 60, equipment: 'dumbbell', changesEquipment: true }),
    ]);
    const row = { reps: 8, programExerciseId: TEST_ID.ProgramExercise };
    expect(model.getProgramExerciseSets([TEST_ID.ProgramExercise])).toEqual([
      makeProgramExerciseSet({ ...row, id: testUuid(500) }),
      makeProgramExerciseSet({ ...row, id: testUuid(501), position: 1 }),
    ]);
  });

  it('writes all of it again: what differs no more, and a set that is there no more, is gone', () => {
    const model = seeded();
    model.execute(save({ restSec: 60 }));
    model.execute(save({ weightUnit: 'lb' }, [set(501)]));
    expect(model.rows(TABLE_NAME.ProgramExercises)).toEqual([
      makeProgramExercise({ weightUnit: 'lb' }),
    ]);
    expect(model.rows(TABLE_NAME.ProgramExerciseSets)).toMatchObject([{ id: testUuid(501) }]);
    const again = model.execute(save({ weightUnit: 'lb' }, [set(501)]));
    expect(again.ok).toBe(true);
    model.execute(save({}, []));
    expect(model.rows(TABLE_NAME.ProgramExercises)).toEqual([makeProgramExercise()]);
    expect(model.rows(TABLE_NAME.ProgramExerciseSets)).toEqual([]);
  });

  it('writes nothing to the library', () => {
    const model = seeded();
    const { Exercises, ExerciseSets } = TABLE_NAME;
    const before = [model.rows(Exercises), model.rows(ExerciseSets)];
    model.execute(save({ restSec: 60, weightStep: 5, weightStepUnit: 'kg' }));
    expect([model.rows(Exercises), model.rows(ExerciseSets)]).toEqual(before);
  });

  it.each([
    [
      'by itself',
      {
        [TABLE_NAME.ArchivedExercises]: [
          makeArchivedExercise({ exerciseSlug: null, exerciseId: TEST_ID.Exercise }),
        ],
      },
    ],
    [
      'with its group',
      {
        [TABLE_NAME.OwnGroups]: [makeOwnGroup()],
        [TABLE_NAME.ArchivedGroups]: [makeArchivedGroup()],
        [TABLE_NAME.Exercises]: [makeExercise({ ownGroupId: TEST_ID.OwnGroup })],
      },
    ],
  ])('is of one of the archive too: %s', (_name, archive: MemorySeed) => {
    const model = seeded(archive);
    expect(model.execute(save({ restSec: 60 })).ok).toBe(true);
    expect(model.rows(TABLE_NAME.ProgramExercises)).toMatchObject([{ restSec: 60 }]);
  });

  it('refuses an exercise that is not in the program, and what the exercise does not have', () => {
    const { payload } = save({});
    const gone = makeCommand(COMMAND_KIND.SaveProgramExercise, { ...payload, id: NONE });
    expect(seeded().execute(gone)).toEqual(refusal('program_exercise_not_found'));
    const invalid = refusal('invalid_payload');
    expect(seeded().execute(save({ timerMode: 'until_stopped' }))).toEqual(invalid);
    expect(seeded().execute(save({}, [{ ...set(500), timeSec: 30 }]))).toEqual(invalid);
    const plank = { [TABLE_NAME.Exercises]: [makeExercise({ type: 'time' })] };
    expect(seeded(plank).execute(save({ changesEquipment: true }, []))).toEqual(invalid);
  });

  it('leaves what waits for a field of cardio in the row, and lets nothing new wait there', () => {
    const waits = { distanceUnit: 'mi', restSec: 60 } as const;
    const model = seeded({
      [TABLE_NAME.Exercises]: [makeExercise({ type: 'cardio', ...cardioFlagsOf(['time']) })],
      [TABLE_NAME.ProgramExercises]: [makeProgramExercise(waits)],
    });
    expect(model.execute(save({ ...waits, restSec: 30 }, [])).ok).toBe(true);
    expect(model.rows(TABLE_NAME.ProgramExercises)).toEqual([
      makeProgramExercise({ ...waits, restSec: 30 }),
    ]);
    expect(model.execute(save({ distanceUnit: 'km' }, []))).toEqual(refusal('invalid_payload'));
    expect(model.execute(save({}, [])).ok).toBe(true);
    expect(model.rows(TABLE_NAME.ProgramExercises)).toEqual([makeProgramExercise()]);
  });

  it('writes nothing when nothing differs from the row', () => {
    const model = seeded();
    model.execute(save({ restSec: 60 }));
    const again = model.execute(save({ restSec: 60 }));
    expect(again.ok && again.changes).toEqual([]);
  });

  it('is no command with a step that is not offered, or a flag that is not said', () => {
    expect(parseCommand(save({ weightStep: 3, weightStepUnit: 'kg' })).ok).toBe(false);
    expect(parseCommand(save({ equipment: 'cable' })).ok).toBe(false);
    expect(parseCommand(save({ ownEquipment: 'Смит' })).ok).toBe(false);
    expect(parseCommand(save({}, [set(500), set(500)])).ok).toBe(false);
  });
});
