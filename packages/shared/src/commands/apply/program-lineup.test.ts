import { describe, expect, it } from 'vitest';

import { EMPTY_SET_VALUES } from '../../exercise/set-editor';
import { formatMessage } from '../../i18n/format';
import { exerciseKeyOf, namedExerciseOf } from '../../model/named-exercise';
import { PROGRAM_STATUS } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  DEADLIFT,
  inverseOf,
  makeArchivedExercise,
  makeCatalog,
  makeCommand,
  makeExercise,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkouts,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  type MemorySeed,
  PLANK,
  roundTrip,
  SQUAT,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '../../testing';
import type { Command, PayloadOf } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';

// «Записать эти изменения в программу» (requirements 3.2 «Состав в программу», 5.5): what the finish makes of the workout
// of the program, and «Отменить». What counts as a difference: program/lineup.test.ts.

const { Workouts, WorkoutExercises, WorkoutSets, ProgramExercises, ProgramExerciseSets } =
  TABLE_NAME;
const [LEGS, UPPER] = [TEST_ID.ProgramWorkout, testUuid(110)];
const OWN = TEST_ID.Exercise;
const [SQUATS, PRESS, PLANKS, OTHER] = [120, 121, 122, 123].map(testUuid) as [
  string,
  string,
  string,
  string,
];
const card = (at: number) => testUuid(200 + at);
/** The id of the row an exercise gets if it is new, and of the set of its own. */
const newRow = (at: number) => testUuid(300 + at);
const newSet = (at: number) => testUuid(320 + at);

/** «Ноги А»: the squat with a rest and two sets of its own, then an own exercise and the plank, a superset; «Верх А». */
const PROGRAM: MemorySeed = {
  [TABLE_NAME.UserSettings]: [makeSettings()],
  [TABLE_NAME.Exercises]: [makeExercise({ name: 'Жим ногами' })],
  [TABLE_NAME.Programs]: [makeProgram()],
  [TABLE_NAME.ProgramWorkouts]: makeProgramWorkouts(
    TEST_ID.Program,
    [LEGS, UPPER],
    ['Ноги А', 'Верх А'],
  ),
  [ProgramExercises]: [
    makeProgramExercise({ id: SQUATS, ...namedExerciseOf(SQUAT.slug, false), restSec: 60 }),
    makeProgramExercise({ id: PRESS, position: 1 }),
    makeProgramExercise({
      id: PLANKS,
      position: 2,
      isWithPrevious: true,
      ...namedExerciseOf(PLANK.slug, false),
    }),
    makeProgramExercise({ id: OTHER, programWorkoutId: UPPER }),
  ],
  [ProgramExerciseSets]: [0, 1].map((position) =>
    makeProgramExerciseSet({
      id: testUuid(140 + position),
      programExerciseId: SQUATS,
      position,
      reps: 12 - position,
    }),
  ),
};

type Card = Parameters<typeof makeWorkoutExercise>[0] & { readonly key: string };

/** The running workout of «Ноги А» with these cards, in their order; the first set of the first one is done. */
const running = (cards: readonly Card[], more: MemorySeed = {}): MemoryModel =>
  createMemoryModel(
    {
      ...PROGRAM,
      [Workouts]: [
        makeWorkout({
          programWorkoutId: LEGS,
          programWorkoutName: 'Ноги А',
          programName: 'Мой сплит',
        }),
      ],
      [WorkoutExercises]: cards.map(({ key, ...rest }, position) =>
        makeWorkoutExercise({
          id: card(position),
          position,
          ...namedExerciseOf(key, key === OWN),
          ...rest,
        }),
      ),
      [WorkoutSets]: cards.map((_, at) =>
        makeWorkoutSet({
          id: testUuid(220 + at),
          workoutExerciseId: card(at),
          reps: 5,
          doneAt: at === 0 ? testIsoAt(0) : null,
        }),
      ),
      ...more,
    },
    makeCatalog(1, SQUAT, PLANK, DEADLIFT),
  );

const AS_PLANNED: readonly Card[] = [
  { key: SQUAT.slug, programExerciseId: SQUATS },
  { key: OWN, programExerciseId: PRESS },
  { key: PLANK.slug, programExerciseId: PLANKS, isWithPrevious: true },
];
/** The own exercise goes, a deadlift comes in place of the plank and stands alone at the start of the workout. */
const CHANGED: readonly Card[] = [
  { key: DEADLIFT.slug, replacedProgramExerciseId: PLANKS },
  { key: SQUAT.slug, programExerciseId: SQUATS },
];

type Lineup = NonNullable<PayloadOf<'FinishWorkout'>['lineup']>;
/** What the gesture gives of each card: one set of ten. */
const givenOf = (cards: readonly Card[]): Lineup =>
  cards.map((_, at) => ({
    cardId: card(at),
    id: newRow(at),
    sets: [{ id: newSet(at), ...EMPTY_SET_VALUES, reps: 10, isCustomized: false }],
  }));
const finish = (lineup: Lineup | null) =>
  makeCommand(COMMAND_KIND.FinishWorkout, {
    id: TEST_ID.Workout,
    finishedAt: testIsoAt(60),
    isLeft: false,
    lineup,
  });
const run = (model: MemoryModel, command: Command): Command | null => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return inverseOf(result);
};
const undone = (model: MemoryModel, undo: Command | null) => {
  if (undo === null) throw new Error('no «Отменить»');
  run(model, undo);
};
/** The exercises of a workout of the program: where each stands, its row, what it is, and whether with the one before. */
const rowsOf = (model: MemoryModel, programWorkoutId = LEGS) =>
  model
    .getProgramExercises([programWorkoutId])
    .map((row) => [row.position, row.id, exerciseKeyOf(row), row.isWithPrevious]);
const programOf = (model: MemoryModel) => {
  const state = model.domainState();
  return [state[ProgramExercises], state[ProgramExerciseSets]];
};
const said = (model: MemoryModel, command: Command) => {
  const description = describeCommand(command, model);
  return description?.ok === true && formatMessage('ru', description.message);
};

describe('the finish that writes the exercises to the program', () => {
  it('gives it those that stand in the workout, the ones without a done set too, and moves the round', () => {
    const model = running(CHANGED);
    const [stays] = model.getProgramExercises([LEGS]);
    const command = finish(givenOf(CHANGED));
    expect(said(model, command)).toBe('Тренировка сохранена · программа обновлена');
    run(model, command);
    expect(rowsOf(model)).toEqual([
      [0, newRow(0), DEADLIFT.slug, false],
      [1, SQUATS, SQUAT.slug, false],
    ]);
    // The one that stays has all that differed there; the new one the library's settings and the sets it was given.
    expect(model.rows(ProgramExercises, [SQUATS])).toEqual([{ ...stays, position: 1 }]);
    expect(model.rows(ProgramExercises, [newRow(0)])).toEqual([
      makeProgramExercise({ id: newRow(0), ...namedExerciseOf(DEADLIFT.slug, false) }),
    ]);
    expect(
      model
        .getProgramExerciseSets([SQUATS, newRow(0)])
        .map(({ programExerciseId, reps }) => [programExerciseId, reps]),
    ).toEqual(
      expect.arrayContaining([
        [SQUATS, 12],
        [SQUATS, 11],
        [newRow(0), 10],
      ]),
    );
    expect(model.rows(ProgramExerciseSets)).toHaveLength(3);
    // The squat had no done set.
    expect(model.getWorkoutExercises(TEST_ID.Workout)).toHaveLength(1);
    expect(rowsOf(model, UPPER)).toEqual([[0, OTHER, OWN, false]]);
    expect(
      model
        .getProgramWorkouts(TEST_ID.Program)
        .map(({ isNext, isDoneInRound }) => [isNext, isDoneInRound]),
    ).toEqual([
      [false, true],
      [true, false],
    ]);
  });

  it('is undone to exactly what there was, also when the program was changed since', () => {
    const { before, undoResult, after } = roundTrip(running(CHANGED), finish(givenOf(CHANGED)));
    expect(undoResult?.ok).toBe(true);
    expect(after).toEqual(before);
    const model = running(CHANGED);
    const was = programOf(model);
    const undo = run(model, finish(givenOf(CHANGED)));
    run(model, makeCommand(COMMAND_KIND.RemoveProgramExercise, { id: newRow(0) }));
    undone(model, undo);
    expect(programOf(model)).toEqual(was);
  });

  it('writes them to a program that went to the archive since, and is undone there', () => {
    const model = running(CHANGED, {
      [TABLE_NAME.Programs]: [
        makeProgram({ status: PROGRAM_STATUS.Archived }),
        makeProgram({ id: testUuid(100), position: 1 }),
      ],
    });
    const before = model.domainState();
    const undo = run(model, finish(givenOf(CHANGED)));
    expect(rowsOf(model).map(([, id]) => id)).toEqual([newRow(0), SQUATS]);
    undone(model, undo);
    expect(model.domainState()).toEqual(before);
  });

  it('is undone without an own exercise that was deleted since: the others close up', () => {
    const model = running(CHANGED);
    const undo = run(model, finish(givenOf(CHANGED)));
    run(model, makeCommand(COMMAND_KIND.DeleteExercise, { id: OWN }));
    undone(model, undo);
    expect(rowsOf(model)).toEqual([
      [0, SQUATS, SQUAT.slug, false],
      [1, PLANKS, PLANK.slug, false],
    ]);
  });

  it('leaves an exercise of the program its row, with its rest and sets, when it comes in place of another', () => {
    const cards = [
      { key: SQUAT.slug, replacedProgramExerciseId: PRESS },
      { key: PLANK.slug, programExerciseId: PLANKS },
    ];
    const model = running(cards);
    const [squat] = model.rows(ProgramExercises, [SQUATS]);
    const sets = model.getProgramExerciseSets([SQUATS]);
    expect(squat).toMatchObject({ restSec: 60 });
    const { before, undoResult, after } = roundTrip(running(cards), finish(givenOf(cards)));
    expect(undoResult?.ok).toBe(true);
    expect(after).toEqual(before);
    run(model, finish(givenOf(cards)));
    expect(rowsOf(model)).toEqual([
      [0, SQUATS, SQUAT.slug, false],
      [1, PLANKS, PLANK.slug, false],
    ]);
    expect(model.rows(ProgramExercises, [SQUATS])).toEqual([squat]);
    expect(model.getProgramExerciseSets([SQUATS])).toEqual(sets);
    expect(sets).toHaveLength(2);
  });

  it('writes a superset that was made, and only the places of the exercises that stay', () => {
    const [squat, own, plank] = AS_PLANNED as [Card, Card, Card];
    const cards = [squat, { ...plank, isWithPrevious: true }, { ...own, isWithPrevious: false }];
    const model = running(cards);
    run(model, finish(givenOf(cards)));
    expect(rowsOf(model)).toEqual([
      [0, SQUATS, SQUAT.slug, false],
      [1, PLANKS, PLANK.slug, true],
      [2, PRESS, OWN, false],
    ]);
  });

  it.each<[string, readonly Card[], Lineup | null, MemorySeed]>([
    ['the user did not ask for it', CHANGED, null, {}],
    ['nothing differs', AS_PLANNED, givenOf(AS_PLANNED), {}],
    [
      'only an exercise of the archive was added',
      [...AS_PLANNED, { key: DEADLIFT.slug }],
      givenOf([...AS_PLANNED, { key: DEADLIFT.slug }]),
      {
        [TABLE_NAME.ArchivedExercises]: [
          makeArchivedExercise({ exerciseSlug: DEADLIFT.slug, exerciseId: null }),
        ],
      },
    ],
    ['the workout is of no program', CHANGED, givenOf(CHANGED), { [Workouts]: [makeWorkout()] }],
    [
      'its workout there was deleted',
      CHANGED,
      givenOf(CHANGED),
      {
        [TABLE_NAME.ProgramWorkouts]: makeProgramWorkouts(TEST_ID.Program, [UPPER], ['Верх А']),
        [ProgramExercises]: [makeProgramExercise({ id: OTHER, programWorkoutId: UPPER })],
        [ProgramExerciseSets]: [],
      },
    ],
  ])('leaves the program as it is when %s', (_name, cards, lineup, more) => {
    const model = running(cards, more);
    const before = programOf(model);
    const command = finish(lineup);
    expect(said(model, command)).toBe('Тренировка сохранена');
    const undo = run(model, command);
    expect(programOf(model)).toEqual(before);
    expect(undo?.payload).toMatchObject({ lineup: null });
  });

  it('keeps an exercise whose replacement is in the archive', () => {
    const cards = [
      ...AS_PLANNED.slice(1),
      { key: DEADLIFT.slug, replacedProgramExerciseId: SQUATS },
    ];
    const model = running(cards, {
      [TABLE_NAME.ArchivedExercises]: [
        makeArchivedExercise({ exerciseSlug: DEADLIFT.slug, exerciseId: null }),
      ],
    });
    run(model, finish(givenOf(cards)));
    expect(rowsOf(model)).toEqual([
      [0, PRESS, OWN, false],
      [1, PLANKS, PLANK.slug, true],
      [2, SQUATS, SQUAT.slug, false],
    ]);
  });

  it.each<[string, Lineup, string]>([
    ['nothing is given of a new exercise', givenOf(CHANGED).slice(1), 'invalid_payload'],
    [
      'its sets are none of it',
      givenOf(CHANGED).map((one) => ({
        ...one,
        sets: one.sets.map((set) => ({ ...set, timeSec: 20 })),
      })),
      'invalid_payload',
    ],
    [
      'its row is there already',
      givenOf(CHANGED).map((one) => ({ ...one, id: OTHER })),
      'program_exercise_exists',
    ],
  ])('is refused when %s, and the workout runs on', (_name, lineup, refusal) => {
    const model = running(CHANGED);
    const before = model.domainState();
    expect(model.execute(finish(lineup))).toEqual({ ok: false, refusal });
    expect(model.domainState()).toEqual(before);
  });
});
