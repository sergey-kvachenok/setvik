import { expect, it } from 'vitest';

import { EMPTY_SET_VALUES, weightIn } from '../../exercise/set-editor';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  makeArchivedExercise,
  makeCatalog,
  makeCommand,
  makeExercise,
  makeExerciseEdits,
  makeHistory,
  makeProgram,
  makeProgramWorkout,
  makeSettings,
  makeWorkout,
  type MemorySeed,
  type PastCard,
  pastWorkoutId,
  PLANK,
  SQUAT,
  TEST_DAY,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '../../testing';
import { COMMAND_KIND } from '../vocabulary';

// «Повторить тренировку» (requirements 3.2): the workout begins as one of the history was. Which numbers it has is chosen by the
// gesture (past-times.test.ts).

const PAST = pastWorkoutId(0);
const NEW = testUuid(600);
const NONE = testUuid(999);
/** As they were then; the library has other settings since, and the plank another type. */
const CARDS: readonly PastCard[] = [
  {
    key: SQUAT.slug,
    settings: { restSec: 30, weightUnit: 'lb' },
    sets: [{ weight: 100, reps: 5 }],
  },
  {
    key: TEST_ID.Exercise,
    isOwn: true,
    settings: { programExerciseId: testUuid(700) },
    sets: [{ weight: 50, reps: 8 }],
  },
  { key: PLANK.slug, settings: { isWithPrevious: true }, sets: [{ weight: 20, reps: 5 }] },
];
const STARTED_FROM = {
  programWorkoutId: TEST_ID.ProgramWorkout,
  name: 'Ноги А',
  programName: 'Мой сплит',
};
const SEED: MemorySeed = {
  [TABLE_NAME.UserSettings]: [makeSettings()],
  [TABLE_NAME.Exercises]: [makeExercise({ restSec: 45 })],
  [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ restSec: 150 })],
  [TABLE_NAME.Programs]: [makeProgram()],
  [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout()],
  ...makeHistory([{ workout: STARTED_FROM, cards: CARDS }]),
};
const seeded = (more: MemorySeed = {}) =>
  createMemoryModel({ ...SEED, ...more }, makeCatalog(1, SQUAT, PLANK));
const PAST_CARDS = seeded().getWorkoutExercises(PAST);

const cardId = (at: number) => testUuid(610 + at);
const repeatOf = (pastWorkoutId: string, pastCardIds = PAST_CARDS.map(({ id }) => id)) =>
  makeCommand(COMMAND_KIND.RepeatWorkout, {
    id: NEW,
    startedAt: testIsoAt(0),
    localDay: TEST_DAY,
    pastWorkoutId,
    cards: pastCardIds.map((pastCardId, at) => ({
      id: cardId(at),
      pastCardId,
      numbersFrom: 'last' as const,
      warmUp: [],
      sets: [
        {
          id: testUuid(620 + at),
          ...EMPTY_SET_VALUES,
          ...(at === 2 ? { timeSec: 20 } : { ...weightIn(60, 'kg'), reps: 6 }),
        },
      ],
    })),
  });

it('begins with its name, its exercises in their order and supersets, each as the library has it now', () => {
  const model = seeded();
  const result = model.execute(repeatOf(PAST));
  expect(result.ok).toBe(true);
  expect(result).not.toHaveProperty('inverse');
  expect(model.getRunningWorkout()).toEqual(
    makeWorkout({
      id: NEW,
      startedAt: testIsoAt(0),
      lastActionAt: testIsoAt(0),
      programWorkoutId: null,
      name: 'Ноги А',
      programName: null,
    }),
  );
  const cards = model.getWorkoutExercises(NEW);
  expect(
    cards.map((card) => [
      card.id,
      card.exerciseSlug ?? card.exerciseId,
      card.isWithPrevious,
      card.type,
      card.weightUnit,
      card.restSec,
      card.numbersFrom,
      card.programExerciseId,
    ]),
  ).toEqual([
    [cardId(0), SQUAT.slug, false, 'weight_reps', 'kg', 150, 'last', null],
    [cardId(1), TEST_ID.Exercise, false, 'weight_reps', 'kg', 45, 'last', null],
    [cardId(2), PLANK.slug, true, 'time', 'kg', 90, 'last', null],
  ]);
  const sets = model.getWorkoutSets(cards.map(({ id }) => id));
  expect(sets.map(({ weight, reps, timeSec, isDone }) => [weight, reps, timeSec, isDone])).toEqual([
    [60, 6, null, false],
    [60, 6, null, false],
    [null, null, 20, false],
  ]);
});

it('changes nothing of the past workout, and the round of its program stays at the finish', () => {
  const model = seeded();
  expect(model.execute(repeatOf(PAST)).ok).toBe(true);
  for (const command of [
    makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id: testUuid(620), doneAt: testIsoAt(5) }),
    makeCommand(COMMAND_KIND.FinishWorkout, {
      id: NEW,
      finishedAt: testIsoAt(9),
      isLeft: false,
      lineup: null,
    }),
  ]) {
    expect(model.execute(command).ok).toBe(true);
  }
  expect(model.rows(TABLE_NAME.ProgramWorkouts)).toEqual(SEED[TABLE_NAME.ProgramWorkouts]);
  expect(model.getWorkout(PAST)).toMatchObject(STARTED_FROM);
  expect(model.getWorkoutExercises(PAST)).toEqual(PAST_CARDS);
});

it('begins with an exercise of the archive too, and without a name when that one had none', () => {
  const model = seeded({
    [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise()],
    [TABLE_NAME.Workouts]: [...seeded().rows(TABLE_NAME.Workouts)].map((row) => ({
      ...row,
      programWorkoutId: null,
      name: null,
      programName: null,
    })),
  });
  expect(model.execute(repeatOf(PAST)).ok).toBe(true);
  expect(model.getRunningWorkout()?.name).toBeNull();
});

it.each([
  ['a workout there is not', repeatOf(NONE), [], 'workout_not_found'],
  ['one that runs', repeatOf(TEST_ID.Workout, []), [makeWorkout()], 'workout_runs'],
  ['while another runs', repeatOf(PAST), [makeWorkout()], 'active_workout_exists'],
  [
    'a card left out',
    repeatOf(
      PAST,
      PAST_CARDS.slice(1).map(({ id }) => id),
    ),
    [],
    'order_leaves_out',
  ],
  ['a card of another workout', repeatOf(PAST, [NONE]), [], 'workout_card_not_found'],
])('refuses %s', (_name, command, running, refusal) => {
  const model = seeded({
    [TABLE_NAME.Workouts]: [...(SEED[TABLE_NAME.Workouts] ?? []), ...running],
  });
  const before = model.domainState();
  expect(model.execute(command)).toEqual({ ok: false, refusal });
  expect(model.domainState()).toEqual(before);
});
