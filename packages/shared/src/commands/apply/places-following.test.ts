import { describe, expect, it } from 'vitest';

import { newSet, weightIn } from '../../exercise/set-editor';
import { cardioFlagsOf } from '../../model/cardio-fields';
import { type PlannedSet, plannedSetOf } from '../../model/exercise';
import { NO_CATALOG_EDITS } from '../../model/exercise-edits';
import { namedExerciseOf } from '../../model/named-exercise';
import { NO_PROGRAM_DIFFERENCES } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import { differencesOf, type OwnInProgram } from '../../program/program-exercise';
import {
  createMemoryModel,
  inverseOf,
  JUMP_ROPE,
  makeCatalog,
  makeCommand,
  makeExerciseEdits,
  makeExerciseForm,
  makeExerciseSet,
  makeExercise,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
  makeSettings,
  type MemoryModel,
  type MemorySeed,
  roundTrip,
  SQUAT,
  TEST_ID,
  testUuid,
} from '../../testing';
import { type Command, parseCommand } from '../command';
import { COMMAND_KIND } from '../vocabulary';

// A change of the library and the programs (requirements 3.2 «Тип в истории»; owner, 29 Dec 2026).

/** The workouts of two programs, and the place of the exercise in each. */
const PLACES = [0, 1, 2].map((at) => testUuid(200 + at));
const [LEGS, UPPER, OTHER] = [TEST_ID.ProgramWorkout, testUuid(110), testUuid(112)];

const inPrograms = (
  key: string,
  own: readonly Partial<OwnInProgram<PlannedSet>>[],
): MemorySeed => ({
  [TABLE_NAME.UserSettings]: [makeSettings()],
  [TABLE_NAME.Programs]: [
    makeProgram(),
    makeProgram({ id: testUuid(100), position: 1, isActive: false }),
  ],
  [TABLE_NAME.ProgramWorkouts]: [
    makeProgramWorkout(),
    makeProgramWorkout({ id: UPPER, position: 1, isNext: false }),
    makeProgramWorkout({ id: OTHER, programId: testUuid(100) }),
  ],
  [TABLE_NAME.ProgramExercises]: own.map((row, at) =>
    makeProgramExercise({
      id: PLACES[at] ?? '',
      programWorkoutId: [LEGS, UPPER, OTHER][at] ?? '',
      ...namedExerciseOf(key, key === TEST_ID.Exercise),
      ...differencesOf({ ...NO_PROGRAM_DIFFERENCES, ...row }),
    }),
  ),
  [TABLE_NAME.ProgramExerciseSets]: own.flatMap(({ sets = [] }, at) =>
    sets.map((set, position) =>
      makeProgramExerciseSet({ ...set, programExerciseId: PLACES[at] ?? '', position }),
    ),
  ),
});
const placesOf = (model: MemoryModel) =>
  PLACES.flatMap((id) => {
    const [row] = model.rows(TABLE_NAME.ProgramExercises, [id]);
    return row === undefined ? [] : [{ ...row, sets: model.getProgramExerciseSets([id]) }];
  });

const set = (n: number, values: Partial<PlannedSet>): PlannedSet =>
  plannedSetOf(makeExerciseSet({ id: testUuid(n), ...values }));
/** «3 × 60×15 · отдых 1:00» with a step of its own; only the rest; nothing. */
const CALVES = [
  {
    sets: [1, 2, 3].map((at) => set(500 + at, { ...weightIn(60, 'kg'), reps: 15 })),
    restSec: 60,
    weightStep: 5,
    weightStepUnit: 'kg',
    equipment: 'machine',
    changesEquipment: true,
  },
  { restSec: 150 },
  {},
] as const;

const saveOwn = (form: Parameters<typeof makeExerciseForm>[0]) =>
  makeCommand(COMMAND_KIND.SaveExercise, makeExerciseForm(form));

describe('a save of the library', () => {
  const own = () =>
    createMemoryModel({
      ...inPrograms(TEST_ID.Exercise, CALVES),
      [TABLE_NAME.Exercises]: [makeExercise()],
      [TABLE_NAME.ExerciseSets]: [makeExerciseSet()],
    });

  it('of another type takes the sets of every program and what the type does not have', () => {
    const model = own();
    const [calves, rest, none] = placesOf(model);
    model.execute(saveOwn({ type: 'bodyweight' }));
    expect(placesOf(model)).toEqual([
      { ...calves, equipment: null, changesEquipment: false, sets: [] },
      rest,
      none,
    ]);
    model.execute(saveOwn({ type: 'time' }));
    expect(placesOf(model)[0]).toMatchObject({ restSec: 60, weightStep: null, sets: [] });
  });

  it('of anything else writes nothing to a program', () => {
    const model = own();
    const { restSec, weightUnit, equipment } = makeExercise({
      restSec: 60,
      weightUnit: 'lb',
      equipment: 'cable',
    });
    const sets = [{ ...newSet(testUuid(700)), reps: 3 }];
    const result = model.execute(saveOwn({ restSec, weightUnit, equipment, sets }));
    expect(result.ok && result.changes.map(({ table }) => table)).toEqual([
      TABLE_NAME.Exercises,
      TABLE_NAME.ExerciseSets,
      TABLE_NAME.ExerciseSets,
    ]);
  });

  it('of cardio without a field takes only its numbers from the programs', () => {
    const run = makeExercise({ type: 'cardio', ...cardioFlagsOf(['distance', 'time']) });
    const five = { distance: 5, distanceUnit: 'mi', timeSec: 1800 } as const;
    const model = createMemoryModel({
      ...inPrograms(run.id, [{ distanceUnit: 'mi', sets: [set(500, five)] }, { restSec: 60 }]),
      [TABLE_NAME.Exercises]: [run],
    });
    const [runs, rest] = placesOf(model);
    model.execute(saveOwn({ type: 'cardio', ...cardioFlagsOf(['time']) }));
    expect(placesOf(model)).toEqual([
      { ...runs, sets: [{ ...runs?.sets[0], distance: null, distanceUnit: null }] },
      rest,
    ]);
    const more = saveOwn({ type: 'cardio', ...cardioFlagsOf(['time', 'reps']) });
    const result = model.execute(more);
    expect(result.ok && result.changes.map(({ table }) => table)).not.toContain(
      TABLE_NAME.ProgramExercises,
    );
  });

  it('of cardio that leaves the sets of a program without a number gives it those of the library', () => {
    const run = makeExercise({ type: 'cardio', ...cardioFlagsOf(['distance', 'time']) });
    const far = { distance: 5, distanceUnit: 'km' } as const;
    // The library has no sets of its own by then.
    const model = createMemoryModel({
      ...inPrograms(run.id, [
        { restSec: 60, sets: [set(500, far), set(501, far)] },
        { sets: [set(502, far), set(503, { ...far, timeSec: 60 })] },
      ]),
      [TABLE_NAME.Exercises]: [run],
    });
    const { sets, ...form } = makeExerciseForm({ type: 'cardio', ...cardioFlagsOf(['time']) });
    expect(sets).toHaveLength(1);
    model.execute(makeCommand(COMMAND_KIND.SaveExercise, { ...form, sets }));
    expect(placesOf(model)).toMatchObject([
      { restSec: 60, sets: [] },
      { sets: [{ timeSec: null }, { timeSec: 60 }] },
    ]);
  });

  it('of the edits of a catalog exercise does the same', () => {
    const model = createMemoryModel(inPrograms(SQUAT.slug, CALVES), makeCatalog(1, SQUAT));
    const edits = { id: TEST_ID.ExerciseEdits, exerciseSlug: SQUAT.slug, ...NO_CATALOG_EDITS };
    const save = (type: 'bodyweight' | null) =>
      makeCommand(COMMAND_KIND.SaveCatalogExercise, { ...edits, type, sets: [] });
    model.execute(save('bodyweight'));
    expect(placesOf(model)[0]).toMatchObject({ restSec: 60, changesEquipment: false, sets: [] });
  });
});

describe('«Сбросить свои правки»', () => {
  const reset = makeCommand(COMMAND_KIND.ResetCatalogExercise, { exerciseSlug: SQUAT.slug });
  /** The squat is «Свой вес» by the user; two programs have sets of it, a third has not. */
  const byWeight = (own: readonly Partial<OwnInProgram<PlannedSet>>[]) =>
    createMemoryModel(
      {
        ...inPrograms(SQUAT.slug, own),
        [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ type: 'bodyweight' })],
      },
      makeCatalog(1, SQUAT),
    );
  const OWN = [
    { sets: [set(500, { reps: 20 }), set(501, { reps: 15 })], restSec: 60 },
    { sets: [set(502, { reps: 12 })] },
    { restSec: 30 },
  ];
  const run = (model: MemoryModel, command: Command): Command | null => {
    const result = model.execute(command);
    if (!result.ok) throw new Error(result.refusal);
    const inverse = inverseOf(result);
    if (inverse !== null) expect(parseCommand(inverse).ok).toBe(true);
    return inverse;
  };

  it('gives the type of the catalog back to the programs too, and «Отменить» the very rows', () => {
    const model = byWeight(OWN);
    const { before, after } = roundTrip(model, reset);
    expect(after).toEqual(before);
    run(model, reset);
    expect(placesOf(model).map(({ sets, restSec }) => [sets.length, restSec])).toEqual([
      [0, 60],
      [0, null],
      [0, 30],
    ]);
  });

  it('that keeps the type changes no program', () => {
    const model = createMemoryModel(
      {
        ...inPrograms(SQUAT.slug, CALVES),
        [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ note: 'Пояс' })],
      },
      makeCatalog(1, SQUAT),
    );
    const before = placesOf(model);
    const undo = run(model, reset);
    expect(placesOf(model)).toEqual(before);
    expect(undo?.payload).toMatchObject({ places: [] });
  });

  it('is undone where a program was not changed since; what was chosen later stays', () => {
    const model = byWeight(OWN);
    const undo = run(model, reset);
    if (undo === null) throw new Error('no inverse');
    run(
      model,
      makeCommand(COMMAND_KIND.SaveProgramExercise, {
        id: PLACES[0] ?? '',
        ...NO_PROGRAM_DIFFERENCES,
        restSec: 200,
        equipment: 'cable',
        changesEquipment: true,
        sets: [set(600, { ...weightIn(40, 'kg'), reps: 5 })],
      }),
    );
    run(model, makeCommand(COMMAND_KIND.RemoveProgramExercise, { id: PLACES[2] ?? '' }));
    run(model, undo);
    // The sets of the other type and the equipment go with it, as after a save of that type.
    expect(placesOf(model)).toMatchObject([
      { restSec: 200, equipment: null, changesEquipment: false, sets: [] },
      { sets: [{ id: testUuid(502), reps: 12 }] },
    ]);
  });

  it('is undone at the place and in the superset the exercise has by then', () => {
    const model = byWeight(OWN);
    const undo = run(model, reset);
    const NEW = testUuid(300);
    run(
      model,
      makeCommand(COMMAND_KIND.AddProgramExercise, {
        id: NEW,
        programWorkoutId: LEGS,
        exerciseSlug: SQUAT.slug,
        exerciseId: null,
      }),
    );
    run(
      model,
      makeCommand(COMMAND_KIND.OrderProgramExercises, {
        programWorkoutId: LEGS,
        order: [NEW, PLACES[0] ?? ''],
      }),
    );
    if (undo !== null) run(model, undo);
    expect(placesOf(model)[0]).toMatchObject({ position: 1, restSec: 60, sets: [{}, {}] });
    expect(model.rows(TABLE_NAME.ProgramExercises, [NEW])).toMatchObject([{ position: 0 }]);
  });

  it('is of a cardio exercise too: a field the catalog does not have takes its numbers', () => {
    const model = createMemoryModel(
      {
        ...inPrograms(JUMP_ROPE.slug, [
          {
            distanceUnit: 'mi',
            sets: [set(500, { distance: 2, distanceUnit: 'km', timeSec: 60 })],
          },
        ]),
        [TABLE_NAME.ExerciseEdits]: [
          makeExerciseEdits({
            exerciseSlug: JUMP_ROPE.slug,
            changesCardioFields: true,
            ...cardioFlagsOf(['distance', 'time']),
          }),
        ],
      },
      makeCatalog(1, JUMP_ROPE),
    );
    const resetRope = makeCommand(COMMAND_KIND.ResetCatalogExercise, {
      exerciseSlug: JUMP_ROPE.slug,
    });
    const { before, after } = roundTrip(model, resetRope);
    expect(after).toEqual(before);
    run(model, resetRope);
    expect(placesOf(model)).toMatchObject([
      { distanceUnit: 'mi', sets: [{ distance: null, distanceUnit: null, timeSec: 60 }] },
    ]);
  });
});
