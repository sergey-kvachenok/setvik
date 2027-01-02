import { TABLE_NAME, WORKOUT_STATE } from '@setvik/shared/model';
import {
  makeCatalog,
  makeExercise,
  makeHistory,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  SQUAT,
  TEST_ID,
  testUuid,
} from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { storeShippedCatalog } from './catalog-store';
import { createSqliteReadModel } from './sqlite-read-model';
import { openMigratedNodeDb } from './testing/node-local-db';
import { plansOf } from './testing/plans-of';
import { seedChanges } from './testing/seed';
import { writeRowChanges } from './write-row-changes';

// What a running workout asks of a phone with a long history: every row is found by an index, so neither
// the history nor a table is walked through.

const WORKOUTS = 1_000;

const openWithHistory = () => {
  const db = openMigratedNodeDb();
  storeShippedCatalog(db, makeCatalog(1, SQUAT));
  const past = Array.from({ length: WORKOUTS }, () => ({
    cards: [
      { key: SQUAT.slug, sets: [{ weight: 100, reps: 5 }] },
      { key: TEST_ID.Exercise, isOwn: true, sets: [{ weight: 50, reps: 8 }] },
    ],
  }));
  const running = {
    [TABLE_NAME.Exercises]: [makeExercise()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
    [TABLE_NAME.WorkoutExercises]: [makeWorkoutExercise()],
    [TABLE_NAME.WorkoutSets]: [makeWorkoutSet()],
  };
  for (const seed of [running, makeHistory(past)]) writeRowChanges(db, seedChanges(seed));
  return db;
};

/** The steps that find rows; the others put together what was found. */
const found = (plan: readonly string[] | undefined) =>
  plan?.filter((step) => /^(SCAN|SEARCH)/.test(step));

/** A card of the exercise of a key, of either kind. */
const BY_EXERCISE = [
  'SEARCH workout_exercises USING INDEX workout_exercises_exercise_slug_idx (exercise_slug=?)',
  'SEARCH workout_exercises USING INDEX workout_exercises_exercise_id_idx (exercise_id=?)',
];

/** Which index finds the rows of each table that is read. */
const indexes = (plan: readonly string[] | undefined) =>
  found(plan)?.map((step) => step.replace(/^SEARCH (\w+) .*(INDEX \w+).*$/, '$1: $2'));

it('the past of a workout of a program is found by an index too, and only that', () => {
  const db = openWithHistory();
  const [A, B] = [testUuid(900), testUuid(901)];
  const from = (programWorkoutId: string) => ({
    programWorkoutId,
    programWorkoutName: 'Ноги А',
    programName: 'Мой сплит',
  });
  const past = [A, B, A].map((id) => ({
    workout: from(id),
    cards: [{ key: SQUAT.slug, sets: [{ weight: 100, reps: 5 }] }],
  }));
  writeRowChanges(db, seedChanges(makeHistory(past, WORKOUTS)));
  const [sets, days] = plansOf(db, (watched) => {
    const model = createSqliteReadModel(watched);
    expect(model.getPastSetsOfProgramWorkout(A)).toHaveLength(2);
    const ids = model
      .getDaysOfProgramWorkouts([A, B, testUuid(902)])
      .map(({ programWorkoutId }) => programWorkoutId);
    expect(new Set(ids)).toEqual(new Set([A, B]));
  });
  expect(indexes(sets)).toEqual([
    'workout: INDEX workouts_program_workout_id_idx',
    'card: INDEX workout_exercises_workout_id_idx',
    'set: INDEX workout_sets_workout_exercise_id_idx',
  ]);
  expect(indexes(days)).toEqual(['workouts: INDEX workouts_program_workout_id_idx']);
});

it('the sets the maximum is made of are found by the exercise, each different one once with its last day', () => {
  const db = openWithHistory();
  const past = ['2025-06-02', '2025-06-01'].map((localDay) => ({
    workout: { localDay },
    cards: [{ key: SQUAT.slug, sets: [{ weight: 110, reps: 5 }] }],
  }));
  writeRowChanges(db, seedChanges(makeHistory(past, WORKOUTS)));
  const [plan] = plansOf(db, (watched) => {
    const sets = createSqliteReadModel(watched).getDifferentSets(SQUAT.slug, 'weight_reps');
    expect(sets.map(({ set }) => set.weight).sort()).toEqual([100, 110]);
    expect(sets.find(({ set }) => set.weight === 110)?.localDay).toBe('2025-06-02');
  });
  expect(indexes(plan)).toEqual([
    'card: INDEX workout_exercises_exercise_slug_idx',
    'card: INDEX workout_exercises_exercise_id_idx',
    'workout: INDEX sqlite_autoindex_workouts_1',
    'set: INDEX workout_sets_workout_exercise_id_idx',
  ]);
});

it('every row is found by an index', () => {
  const db = openWithHistory();
  const [workout, cards, sets, own, catalog, ofOwn, ofCatalog] = plansOf(db, (watched) => {
    const model = createSqliteReadModel(watched);
    expect(model.getRunningWorkout()?.state).toBe(WORKOUT_STATE.Running);
    expect(model.getWorkoutExercises(TEST_ID.Workout)).toHaveLength(1);
    expect(model.getWorkoutSets([TEST_ID.WorkoutExercise])).toHaveLength(1);
    expect(model.countFinishedWorkouts(TEST_ID.Exercise)).toBe(WORKOUTS);
    expect(model.countFinishedWorkouts(SQUAT.slug)).toBe(WORKOUTS);
    expect(model.getPastSets(TEST_ID.Exercise)).toHaveLength(WORKOUTS);
    expect(model.getPastSets(SQUAT.slug)).toHaveLength(WORKOUTS);
  });
  expect(workout).toEqual(['SCAN workouts USING INDEX workouts_active_idx']);
  expect(cards).toEqual([
    'SEARCH workout_exercises USING INDEX workout_exercises_workout_id_idx (workout_id=?)',
  ]);
  expect(sets).toEqual([
    'SEARCH workout_sets USING INDEX workout_sets_workout_exercise_id_idx (workout_exercise_id=?)',
  ]);
  expect(found(own)).toEqual([
    ...BY_EXERCISE,
    expect.stringMatching(/^SEARCH workouts .*INDEX sqlite_autoindex_workouts_1 \(id=\?\)$/),
  ]);
  expect(catalog).toEqual(own);
  // The entry of an exercise: its cards, then the workout and the sets of each.
  expect(indexes(ofOwn)).toEqual([
    'card: INDEX workout_exercises_exercise_slug_idx',
    'card: INDEX workout_exercises_exercise_id_idx',
    'workout: INDEX sqlite_autoindex_workouts_1',
    'set: INDEX workout_sets_workout_exercise_id_idx',
  ]);
  expect(ofCatalog).toEqual(ofOwn);
});

it('the workouts of «История» are looked through by themselves, and only what they show is read of the rest', () => {
  const db = openWithHistory();
  const plans = plansOf(db, (watched) => {
    const model = createSqliteReadModel(watched);
    const page = model.getWorkoutsAfter(null, 30);
    expect(page).toHaveLength(30);
    expect(model.getWorkoutsAfter(page.at(-1) ?? null, 30)).toHaveLength(30);
    expect(model.getWorkoutsOfDays('2026-01-01', '2026-01-31')).toHaveLength(WORKOUTS);
  });
  const ofWorkouts = ['SCAN workouts'];
  const ofCards = [
    'card: INDEX workout_exercises_workout_id_idx',
    'set: INDEX workout_sets_workout_exercise_id_idx',
  ];
  // The days take two: a thousand workouts are two lists of ids.
  expect(plans.map(indexes)).toEqual([
    ofWorkouts,
    ofCards,
    ofWorkouts,
    ofCards,
    ofWorkouts,
    ofCards,
    ofCards,
  ]);
});
