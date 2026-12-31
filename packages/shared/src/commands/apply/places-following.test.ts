import { isDeepStrictEqual } from 'node:util';

import { describe, expect, it } from 'vitest';

import { newSet, weightIn } from '../../exercise/set-editor';
import { cardioFlagsOf } from '../../model/cardio-fields';
import { type PlannedSet, plannedSetOf } from '../../model/exercise';
import { NO_CATALOG_EDITS } from '../../model/exercise-edits';
import { groupFieldsOf } from '../../model/group';
import { namedExerciseOf } from '../../model/named-exercise';
import {
  NO_PROGRAM_DIFFERENCES,
  type ProgramDifferences,
  PROGRAM_STATUS,
} from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import { differencesOf, type OwnInProgram } from '../../program/program-exercise';
import {
  createMemoryModel,
  inverseOf,
  JUMP_ROPE,
  makeCatalog,
  makeCommand,
  makeExerciseEdits,
  makeExerciseEditSet,
  makeExerciseForm,
  makeExerciseSet,
  makeExercise,
  makeOwnGroup,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
  makeSettings,
  type MemoryModel,
  type MemorySeed,
  roundTrip,
  seededPick,
  SQUAT,
  TEST_ID,
  testUuid,
} from '../../testing';
import { type Command, parseCommand, type PayloadOf } from '../command';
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
    makeProgram({ id: testUuid(100), position: 1, status: PROGRAM_STATUS.Idle }),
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

const run = (model: MemoryModel, command: Command): Command | null => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(result.refusal);
  const inverse = inverseOf(result);
  if (inverse !== null) expect(parseCommand(inverse).ok).toBe(true);
  return inverse;
};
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

  it('that keeps the type changes no program, nor does its «Отменить»', () => {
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
    if (undo !== null) run(model, undo);
    expect(placesOf(model)).toEqual(before);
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

describe('the «Отменить» of a save that took something from a program', () => {
  const GROUP = testUuid(170);
  const own = (rows: readonly Partial<OwnInProgram<PlannedSet>>[] = CALVES) =>
    createMemoryModel({
      ...inPrograms(TEST_ID.Exercise, rows),
      [TABLE_NAME.OwnGroups]: [makeOwnGroup({ id: GROUP })],
      [TABLE_NAME.Exercises]: [makeExercise({ name: 'Икры', ownGroupId: GROUP, note: 'Носок' })],
      [TABLE_NAME.ExerciseSets]: [
        makeExerciseSet({ ...weightIn(60, 'kg'), reps: 15 }),
        makeExerciseSet({ id: testUuid(701), position: 1, reps: 12 }),
      ],
    });
  /** Another type, name, group and sets: one of the two stays, one is new. */
  const saveCalves = saveOwn({
    name: 'Икры без веса',
    type: 'bodyweight',
    muscleGroup: 'calves',
    sets: [
      { ...newSet(testUuid(702)), reps: 20 },
      { ...newSet(testUuid(701)), reps: 25 },
    ],
  });
  const catalog = (edits: Parameters<typeof makeExerciseEdits>[0] | null) =>
    createMemoryModel(
      {
        ...inPrograms(SQUAT.slug, CALVES),
        ...(edits === null
          ? {}
          : {
              [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ id: testUuid(180), ...edits })],
              [TABLE_NAME.ExerciseEditSets]: [
                makeExerciseEditSet({ editsId: testUuid(180), reps: 7 }),
              ],
            }),
      },
      makeCatalog(1, SQUAT),
    );
  const saveSquat = (values: Partial<PayloadOf<typeof COMMAND_KIND.SaveCatalogExercise>>) =>
    makeCommand(COMMAND_KIND.SaveCatalogExercise, {
      id: TEST_ID.ExerciseEdits,
      exerciseSlug: SQUAT.slug,
      ...NO_CATALOG_EDITS,
      sets: [],
      ...values,
    });
  const undoOf = (model: MemoryModel, save: Command): Command => {
    const undo = run(model, save);
    if (undo === null) throw new Error('no inverse');
    return undo;
  };

  it.each<[string, () => MemoryModel, Command]>([
    ['an own exercise, its name, group and sets too', own, saveCalves],
    ['a catalog exercise never edited', () => catalog(null), saveSquat({ type: 'bodyweight' })],
    [
      'a catalog exercise edited before',
      () => catalog({ name: 'Мой присед', restSec: 200 }),
      saveSquat({ type: 'time', sets: [{ ...newSet(testUuid(703)), timeSec: 40 }] }),
    ],
  ])('gives back the very rows of %s', (_name, modelOf, save) => {
    const model = modelOf();
    const { before, undoResult, after } = roundTrip(model, save);
    expect(undoResult?.ok).toBe(true);
    expect(after).toEqual(before);
    // The library and the programs are what the next save finds: it takes the same, and is undone the same.
    expect(roundTrip(model, save).after).toEqual(before);
  });

  it('leaves no row of edits after the first one, and brings back the row a save took away', () => {
    const first = catalog(null);
    run(first, undoOf(first, saveSquat({ type: 'bodyweight' })));
    expect(first.rows(TABLE_NAME.ExerciseEdits)).toEqual([]);
    const byWeight = catalog({ type: 'bodyweight' });
    const { before, after } = roundTrip(byWeight, saveSquat({}));
    expect(after).toEqual(before);
    run(byWeight, saveSquat({}));
    expect(byWeight.rows(TABLE_NAME.ExerciseEdits)).toEqual([]);
  });

  it('gives back the numbers of a field that cardio records no more', () => {
    const model = createMemoryModel({
      ...inPrograms(TEST_ID.Exercise, [
        { sets: [set(500, { distance: 5, distanceUnit: 'km', timeSec: 1800 })] },
      ]),
      [TABLE_NAME.Exercises]: [
        makeExercise({ type: 'cardio', ...cardioFlagsOf(['distance', 'time']) }),
      ],
      [TABLE_NAME.ExerciseSets]: [makeExerciseSet()],
    });
    const { before, undoResult, after } = roundTrip(
      model,
      saveOwn({ type: 'cardio', ...cardioFlagsOf(['time']) }),
    );
    expect(undoResult?.ok).toBe(true);
    expect(after).toEqual(before);
  });

  it('gives back what waits in a place the change never touched', () => {
    const run = { type: 'cardio', ...cardioFlagsOf(['distance', 'time']) } as const;
    const model = createMemoryModel({
      ...inPrograms(TEST_ID.Exercise, [
        { timerMode: 'until_stopped' },
        { sets: [set(500, { distance: 5, distanceUnit: 'km', timeSec: 1800 })] },
      ]),
      [TABLE_NAME.Exercises]: [makeExercise(run)],
      [TABLE_NAME.ExerciseSets]: [makeExerciseSet()],
    });
    model.execute(saveOwn({ type: 'cardio', ...cardioFlagsOf(['distance']) }));
    const { before, undoResult, after } = roundTrip(model, saveOwn({ type: 'time' }));
    expect(undoResult?.ok).toBe(true);
    expect(after).toEqual(before);
    expect(placesOf(model)[0]).toMatchObject({ timerMode: 'until_stopped' });
  });

  it('is not there when no program lost anything, of another type too', () => {
    const [, rest, none] = CALVES;
    expect(run(own([rest, none]), saveCalves)).toBeNull();
    expect(run(own(), saveOwn({ restSec: 60, name: 'Икры сидя' }))).toBeNull();
    expect(run(catalog(null), saveSquat({ note: 'Пояс' }))).toBeNull();
  });

  it('leaves what was chosen in a program since, and what is gone from it', () => {
    const [calves] = CALVES;
    const model = own(
      [calves, calves, calves].map((row, at) => ({
        ...row,
        sets: row.sets.map((one, n) => ({ ...one, id: testUuid(500 + 10 * at + n) })),
      })),
    );
    const before = placesOf(model);
    const undo = undoOf(model, saveCalves);
    const [first = '', second = '', third = ''] = PLACES;
    run(
      model,
      makeCommand(COMMAND_KIND.SaveProgramExercise, {
        id: first,
        ...NO_PROGRAM_DIFFERENCES,
        restSec: 200,
        sets: [{ ...newSet(testUuid(600)), reps: 30 }],
      }),
    );
    const instead = testUuid(300);
    run(
      model,
      makeCommand(COMMAND_KIND.ReplaceProgramExercise, {
        id: instead,
        replacedId: second,
        exerciseSlug: null,
        exerciseId: TEST_ID.Exercise,
        sets: [],
      }),
    );
    run(model, undo);
    expect(placesOf(model)).toEqual([
      // The sets of the other type go, as after a save of that type.
      { ...before[0], ...differencesOf({ ...NO_PROGRAM_DIFFERENCES, restSec: 200 }), sets: [] },
      before[2],
    ]);
    expect(model.rows(TABLE_NAME.ProgramExercises, [instead, third])).toHaveLength(2);
    expect(model.getProgramExerciseSets([instead])).toEqual([]);
  });

  it('gives the exercise back when the program went since', () => {
    const model = own(CALVES.slice(0, 1));
    const before = model.getExercise(TEST_ID.Exercise);
    const undo = undoOf(model, saveCalves);
    run(model, makeCommand(COMMAND_KIND.DeleteProgram, { id: TEST_ID.Program }));
    run(model, undo);
    expect(model.getExercise(TEST_ID.Exercise)).toEqual(before);
    expect(placesOf(model)).toEqual([]);
  });

  const named = { exerciseSlug: null, exerciseId: TEST_ID.Exercise };
  const squat = { exerciseSlug: SQUAT.slug, exerciseId: null };
  const intoArchive = (one: typeof named | typeof squat) =>
    makeCommand(COMMAND_KIND.ArchiveExercise, {
      id: testUuid(190),
      ...one,
      editsId: testUuid(191),
    });
  const archiveGroup = (group: string) =>
    makeCommand(COMMAND_KIND.ArchiveGroup, { id: testUuid(192), ...groupFieldsOf(group) });
  const savedAgain = (values: Partial<typeof saveCalves.payload>) =>
    makeCommand(COMMAND_KIND.SaveExercise, { ...saveCalves.payload, ...values });
  const byWeight = saveSquat({ type: 'bodyweight' });

  it.each<[string, () => MemoryModel, Command, Command, string]>([
    ['was renamed', own, saveCalves, savedAgain({ name: 'Другое' }), 'edits_changed'],
    [
      'has another number in a set',
      own,
      saveCalves,
      savedAgain({ sets: saveCalves.payload.sets.map((one) => ({ ...one, reps: 1 })) }),
      'edits_changed',
    ],
    ['is in the archive', own, saveCalves, intoArchive(named), 'exercise_archived'],
    [
      'was deleted',
      own,
      saveCalves,
      makeCommand(COMMAND_KIND.DeleteExercise, { id: TEST_ID.Exercise }),
      'exercise_not_found',
    ],
    ['is in a group of the archive', own, saveCalves, archiveGroup('calves'), 'group_archived'],
    ['was in a group that is there now', own, saveCalves, archiveGroup(GROUP), 'group_archived'],
    [
      'of the catalog was edited',
      () => catalog(null),
      byWeight,
      saveSquat({ type: 'bodyweight', note: 'Пояс' }),
      'edits_changed',
    ],
    [
      'of the catalog has another set',
      () => catalog(null),
      byWeight,
      saveSquat({ type: 'bodyweight', sets: [{ ...newSet(testUuid(704)), reps: 9 }] }),
      'edits_changed',
    ],
    [
      'of the catalog was reset',
      () => catalog({ name: 'Мой присед' }),
      byWeight,
      makeCommand(COMMAND_KIND.ResetCatalogExercise, { exerciseSlug: SQUAT.slug }),
      'edits_changed',
    ],
    [
      'of the catalog is in the archive',
      () => catalog(null),
      byWeight,
      intoArchive(squat),
      'exercise_archived',
    ],
    [
      'of the catalog was in a group that is there now',
      () => catalog(null),
      saveSquat({ type: 'bodyweight', muscleGroup: 'glutes', changesGroup: true }),
      archiveGroup(SQUAT.muscleGroup),
      'group_archived',
    ],
    [
      'of the catalog had edits with a group that is there now, under a type without one',
      () =>
        catalog({
          type: 'cardio',
          ...cardioFlagsOf(['time']),
          changesCardioFields: true,
          muscleGroup: 'glutes',
          changesGroup: true,
        }),
      byWeight,
      archiveGroup('glutes'),
      'group_archived',
    ],
  ])(
    'is refused, and changes nothing, once the exercise %s',
    (_name, modelOf, save, since, why) => {
      const model = modelOf();
      const undo = undoOf(model, save);
      run(model, since);
      const before = model.domainState();
      expect(model.execute(undo)).toEqual({ ok: false, refusal: why });
      expect(model.domainState()).toEqual(before);
    },
  );

  it('is refused the second time', () => {
    const model = own();
    const undo = undoOf(model, saveCalves);
    run(model, undo);
    expect(model.execute(undo)).toEqual({ ok: false, refusal: 'edits_changed' });
  });
});

describe('any change of the library with an «Отменить»', () => {
  const RECORDINGS = [
    { type: 'weight_reps' },
    { type: 'bodyweight' },
    { type: 'time' },
    { type: 'cardio', ...cardioFlagsOf(['distance', 'time']) },
    { type: 'cardio', ...cardioFlagsOf(['distance']) },
    { type: 'cardio', ...cardioFlagsOf(['time', 'reps']) },
  ] as const;
  type Recording = (typeof RECORDINGS)[number];
  /** What may differ in a program, whether the exercise has it now or it waits. */
  const DIFFERENCES: readonly Partial<ProgramDifferences>[] = [
    { restSec: 60 },
    { timerMode: 'until_stopped' },
    { distanceUnit: 'mi' },
    { weightUnit: 'lb' },
    { weightStep: 5, weightStepUnit: 'kg' },
    { equipment: 'machine', changesEquipment: true },
  ];
  const VALUES: readonly Partial<PlannedSet>[] = [
    { ...weightIn(60, 'kg'), reps: 5 },
    { timeSec: 60 },
    { distance: 5, distanceUnit: 'km' },
    { distance: 5, distanceUnit: 'km', timeSec: 1800 },
  ];
  const editsAs = (recording: Recording) => ({
    ...recording,
    changesCardioFields: recording.type === 'cardio',
  });

  it('gives every row back, whatever stands in the programs', () => {
    /** How many changes of each kind took nothing from a place that has something of its own. */
    const seen = new Map<string, number>();
    for (let seed = 1; seed <= 400; seed += 1) {
      const pick = seededPick(seed);
      const any = <T>(of: readonly T[]): T => of[pick(of.length)] as T;
      const own = PLACES.map((_, at) => ({
        ...DIFFERENCES.filter(() => pick(3) === 0).reduce((all, one) => ({ ...all, ...one }), {}),
        sets: Array.from({ length: pick(3) }, (_one, n) => set(500 + 10 * at + n, any(VALUES))),
      }));
      const [was, next] = [any(RECORDINGS), any(RECORDINGS)];
      const isOwn = pick(2) === 0;
      const model = isOwn
        ? createMemoryModel({
            ...inPrograms(TEST_ID.Exercise, own),
            [TABLE_NAME.Exercises]: [makeExercise(was)],
            [TABLE_NAME.ExerciseSets]: [makeExerciseSet()],
          })
        : createMemoryModel(
            {
              ...inPrograms(SQUAT.slug, own),
              [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits(editsAs(was))],
            },
            makeCatalog(1, SQUAT),
          );
      const inCatalog = any([
        makeCommand(COMMAND_KIND.ResetCatalogExercise, { exerciseSlug: SQUAT.slug }),
        makeCommand(COMMAND_KIND.SaveCatalogExercise, {
          id: TEST_ID.ExerciseEdits,
          exerciseSlug: SQUAT.slug,
          ...NO_CATALOG_EDITS,
          ...editsAs(next),
          sets: [],
        }),
      ]);
      const command: Command = isOwn ? saveOwn(next) : inCatalog;
      const placesBefore = placesOf(model);
      const { before, result, undoResult, after } = roundTrip(model, command);
      if (!result.ok) throw new Error(result.refusal);
      if (undoResult === null) continue;
      expect(undoResult.ok, `seed ${String(seed)}`).toBe(true);
      expect(after, `seed ${String(seed)}`).toEqual(before);
      model.execute(command);
      const isAnyLeft = placesOf(model).some((place, at) => {
        const { sets, ...differences } = own[at] ?? { sets: [] };
        const isSomething = sets.length > 0 || Object.keys(differences).length > 0;
        return isSomething && isDeepStrictEqual(place, placesBefore[at]);
      });
      if (isAnyLeft) seen.set(command.kind, (seen.get(command.kind) ?? 0) + 1);
    }
    const { SaveExercise, SaveCatalogExercise, ResetCatalogExercise } = COMMAND_KIND;
    for (const kind of [SaveExercise, SaveCatalogExercise, ResetCatalogExercise]) {
      expect(seen.get(kind) ?? 0, kind).toBeGreaterThan(10);
    }
  });
});
