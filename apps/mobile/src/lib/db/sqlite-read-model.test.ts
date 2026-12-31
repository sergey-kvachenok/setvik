import {
  columnNamesOf,
  namedExerciseOf,
  TABLE_NAME,
  userSettingsSchema,
} from '@setvik/shared/model';
import {
  createMemoryModel,
  makeCatalog,
  makeExercise,
  makeFinishedWorkout,
  makeHistory,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  SQUAT,
  testUuid,
} from '@setvik/shared/testing';
import { describe, expect, it } from 'vitest';

import { storeShippedCatalog } from './catalog-store';
import { createSqliteReadModel } from './sqlite-read-model';
import { countingDb } from './testing/counting-db';
import { openMigratedNodeDb } from './testing/node-local-db';
import { plansOf } from './testing/plans-of';
import { seedChanges } from './testing/seed';
import { writeRowChanges } from './write-row-changes';

describe('the SQLite read model', () => {
  it('reads the settings row with its booleans and answers null without one', () => {
    const db = openMigratedNodeDb();
    const settings = makeSettings({ restTimerEnabled: false });
    writeRowChanges(db, seedChanges({ [TABLE_NAME.UserSettings]: [settings] }));
    const model = createSqliteReadModel(db);
    expect(model.getSettings()).toMatchObject(settings);
    expect(createSqliteReadModel(openMigratedNodeDb()).getSettings()).toBeNull();
  });

  it('finds the workout that runs through its index, whatever the history holds', () => {
    const db = openMigratedNodeDb();
    const history = [901, 902].map((n) => makeFinishedWorkout({ id: testUuid(n) }));
    // The clock was set back before one of them ended.
    history.push(makeFinishedWorkout({ id: testUuid(903), finishedAt: null }));
    writeRowChanges(db, seedChanges({ [TABLE_NAME.Workouts]: history }));
    expect(createSqliteReadModel(db).getRunningWorkout()).toBeNull();
    writeRowChanges(db, seedChanges({ [TABLE_NAME.Workouts]: [makeWorkout()] }));
    const plans = plansOf(db, (watched) => {
      expect(createSqliteReadModel(watched).getRunningWorkout()).toEqual(makeWorkout());
    });
    expect(plans).toEqual([['SCAN workouts USING INDEX workouts_active_idx']]);
  });

  it('counts the finished workouts an exercise of either kind stands in, each once, in one statement', () => {
    const db = countingDb(openMigratedNodeDb());
    storeShippedCatalog(db, makeCatalog(1, SQUAT));
    const model = createSqliteReadModel(db);
    const [DONE, RUNS] = [testUuid(911), testUuid(912)];
    const past = [901, 902].map((n) => makeFinishedWorkout({ id: testUuid(n) }));
    const [first, second] = past.map(({ id }) => id);
    const now = makeWorkout();
    const card = (n: number, workoutId: string | undefined, position: number, key: string) =>
      makeWorkoutExercise({
        id: testUuid(n),
        workoutId: workoutId ?? '',
        position,
        ...namedExerciseOf(key, key !== SQUAT.slug),
      });
    writeRowChanges(
      db,
      seedChanges({
        [TABLE_NAME.Exercises]: [DONE, RUNS].map((id) => makeExercise({ id })),
        [TABLE_NAME.Workouts]: [...past, now],
        [TABLE_NAME.WorkoutExercises]: [
          card(921, first, 0, DONE),
          card(922, first, 1, DONE),
          card(923, first, 2, SQUAT.slug),
          card(924, second, 0, DONE),
          card(925, now.id, 0, DONE),
          card(926, now.id, 1, RUNS),
        ],
      }),
    );
    db.reset();
    expect([DONE, RUNS, SQUAT.slug].map((key) => model.countFinishedWorkouts(key))).toEqual([
      2, 0, 1,
    ]);
    expect(db.statements()).toBe(3);
  });

  it('reads the past of the workouts of a program, without the one that runs, as the model of the tests does', () => {
    const db = countingDb(openMigratedNodeDb());
    storeShippedCatalog(db, makeCatalog(1, SQUAT));
    const [A, B, NEVER] = [testUuid(920), testUuid(921), testUuid(922)];
    const from = (programWorkoutId: string, localDay: string) => ({
      localDay,
      programWorkoutId,
      programWorkoutName: 'Ноги А',
      programName: 'Мой сплит',
    });
    const cards = [
      { key: SQUAT.slug, settings: { programExerciseId: testUuid(930) }, sets: [{ reps: 5 }, {}] },
    ];
    const seed = makeHistory([
      { workout: from(A, '2026-12-01'), cards },
      { workout: from(A, '2026-11-20'), cards },
      { workout: from(B, '2026-12-02'), cards },
      { workout: from(B, '2026-12-02'), cards },
      { cards },
    ]);
    const running = makeWorkout(from(A, '2026-12-05'));
    const rows = { ...seed, [TABLE_NAME.Workouts]: [...seed[TABLE_NAME.Workouts]!, running] };
    writeRowChanges(db, seedChanges(rows));
    const model = createSqliteReadModel(db);
    const expected = createMemoryModel(rows);
    db.reset();
    const past = model.getPastSetsOfProgramWorkout(A);
    const days = model.getDaysOfProgramWorkouts([A, B, NEVER]);
    expect(db.statements()).toBe(2);
    expect(past).toHaveLength(4);
    const ids = (sets: typeof past) => sets.map(({ set }) => set.id).sort();
    expect(ids(past)).toEqual(ids(expected.getPastSetsOfProgramWorkout(A)));
    expect(past[0]).toMatchObject({
      workout: { localDay: expect.any(String) as string },
      card: { exerciseSlug: SQUAT.slug, exerciseId: null, programExerciseId: testUuid(930) },
    });
    const said = (all: typeof days) =>
      all.map(({ programWorkoutId, localDay }) => `${programWorkoutId} ${localDay}`).sort();
    // Two were done on one day of B.
    expect(said(days)).toEqual([`${A} 2026-11-20`, `${A} 2026-12-01`, `${B} 2026-12-02`]);
    expect(said(expected.getDaysOfProgramWorkouts([A, B, NEVER]))).toEqual(said(days));
  });

  it('stores each storage kind with its SQLite type and reads the values back', () => {
    const db = openMigratedNodeDb();
    const settings = makeSettings({ theme: 'night', restTimerEnabled: true, defaultRestSec: 95 });
    writeRowChanges(db, seedChanges({ [TABLE_NAME.UserSettings]: [settings] }));
    const C = columnNamesOf(userSettingsSchema);
    const [types] = db.all(
      `SELECT typeof(${C.theme}) AS text, typeof(${C.defaultRestSec}) AS integer,
         typeof(${C.restTimerEnabled}) AS boolean FROM ${TABLE_NAME.UserSettings}`,
    );
    expect(types).toEqual({ text: 'text', integer: 'integer', boolean: 'integer' });
    const declared = new Map(
      db.all(`PRAGMA table_info(${TABLE_NAME.UserSettings})`).map((c) => [c.name, c.type]),
    );
    expect([C.theme, C.defaultRestSec, C.restTimerEnabled].map((c) => declared.get(c))).toEqual([
      'TEXT',
      'INTEGER',
      'INTEGER',
    ]);
    expect(createSqliteReadModel(db).getSettings()).toMatchObject({
      theme: 'night',
      restTimerEnabled: true,
      defaultRestSec: 95,
    });
  });
});
