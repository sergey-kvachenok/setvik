import { COMMAND_KIND } from '@setvik/shared/commands';
import { TABLE_NAME } from '@setvik/shared/model';
import {
  makeHistory,
  pastWorkoutId,
  REFERENCE_EXERCISE,
  REFERENCE_HISTORY,
  SQUAT,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { storeShippedCatalog } from '../db/catalog-store';
import { SHIPPED_CATALOG } from '../db/shipped-catalog';
import { createSqliteReadModel } from '../db/sqlite-read-model';
import { countingDb } from '../db/testing/counting-db';
import { failingDb } from '../db/testing/failing-db';
import { seedChanges } from '../db/testing/seed';
import { snapshotLocalDb } from '../db/testing/snapshot';
import { writeRowChanges } from '../db/write-row-changes';
import { readPastTimes, readWorkoutCount, registerHistory } from './history-reader';
import { createHarness, openSettingsDb } from './testing/harness';
import { expectProjected } from './testing/projected';
import { runningApp } from './testing/running-app';
import { TOAST_KIND } from './toast-store';

// «Удалить тренировку» and its «Отменить» over the database of the phone (requirements 7.1).

const { Workouts, WorkoutExercises, WorkoutSets } = TABLE_NAME;
const { Bench } = REFERENCE_EXERCISE;

/** The reference history in a database, and its workout of 4 January, which was the last one with the bench press. */
const LAST = pastWorkoutId(7);
const withReference = (db = openSettingsDb()) => {
  storeShippedCatalog(db, SHIPPED_CATALOG);
  writeRowChanges(db, seedChanges(REFERENCE_HISTORY));
  registerHistory(createSqliteReadModel(db));
  return createHarness(db);
};
const removal = (id: string) => ({ kind: COMMAND_KIND.DeleteWorkout, payload: { id } });

type App = Pick<ReturnType<typeof createHarness>, 'dispatch'>;
const applied = (h: App, input: Parameters<App['dispatch']>[0]) => {
  const result = h.dispatch(input);
  if (!result.ok) throw new Error(JSON.stringify(result));
  return result.inverse;
};
const undone = (h: App, inverse: ReturnType<typeof applied>) => {
  if (inverse === null) throw new Error('no «Отменить»');
  expect(h.dispatch(inverse, { undoable: false }).ok).toBe(true);
};

afterEach(() => {
  registerHistory(null);
});

describe('a deleted workout of the history', () => {
  it('leaves nothing of it in the database, and its «Отменить» gives every row as it was', () => {
    const h = withReference();
    const before = snapshotLocalDb(h.db);
    for (let at = 0; at < 8; at += 1) {
      const undo = applied(h, removal(pastWorkoutId(at)));
      const model = createSqliteReadModel(h.db);
      expect(model.rows(Workouts)).toHaveLength(7);
      expect(model.getWorkoutExercises(pastWorkoutId(at))).toEqual([]);
      expect(h.db.all('PRAGMA foreign_key_check')).toEqual([]);
      undone(h, undo);
      expect(snapshotLocalDb(h.db)).toEqual(before);
    }
  });

  it('is forgotten by what was read of the past, and read again after its «Отменить»', () => {
    const h = withReference();
    const last = () => readPastTimes(Bench.key, Bench.records).last?.localDay;
    const seen = () => [last(), readWorkoutCount(Bench.key)];
    expect(seen()).toEqual(['2026-01-04', 5]);
    const undo = applied(h, removal(LAST));
    expect(seen()).toEqual(['2026-01-01', 4]);
    undone(h, undo);
    expect(seen()).toEqual(['2026-01-04', 5]);
  });

  it('takes the message of its finish away, whose «Отменить» would bring it back as running', () => {
    const h = runningApp();
    h.add(1_000, SQUAT.slug, 1);
    h.run(COMMAND_KIND.CompleteWorkoutSet, { id: testUuid(1_001), doneAt: TEST_NOW });
    const id = TEST_ID.Workout;
    const finish = { id, finishedAt: testIsoAt(9), isLeft: false, lineup: null };
    h.run(COMMAND_KIND.FinishWorkout, finish);
    expect(h.toasts.getState().current).toMatchObject({ message: { key: 'toast.workoutSaved' } });
    applied(h, removal(id));
    expect(h.toasts.getState().current).toMatchObject({
      kind: TOAST_KIND.Undo,
      message: { key: 'toast.workoutDeleted' },
      inverses: [{ kind: COMMAND_KIND.RestoreDeletedWorkout }],
    });
  });

  it('leaves the workout that runs as it is, on the screen and in the database', () => {
    const h = runningApp();
    h.add(1_000, SQUAT.slug, 2);
    const history = makeHistory([
      { cards: [{ key: SQUAT.slug, sets: [{ weight: 50, reps: 10 }] }] },
    ]);
    writeRowChanges(h.db, seedChanges(history));
    const [stored, shown] = [snapshotLocalDb(h.db), h.store.getState()];
    const undo = applied(h, removal(pastWorkoutId(0)));
    expect(h.store.getState()).toEqual(shown);
    expectProjected(h);
    undone(h, undo);
    expect(h.store.getState()).toEqual(shown);
    expect(snapshotLocalDb(h.db)).toEqual(stored);
  });

  it.each([1, 20])('goes and comes back under a ceiling of statements (%i exercises)', (count) => {
    const db = countingDb(openSettingsDb());
    storeShippedCatalog(db, SHIPPED_CATALOG);
    const set = { weight: 50, reps: 10 };
    const cards = Array.from({ length: count }, () => ({ key: Bench.key, sets: [set, set, set] }));
    writeRowChanges(db, seedChanges(makeHistory([{ cards }])));
    const h = createHarness(db);
    db.reset();
    const undo = applied(h, removal(pastWorkoutId(0)));
    expect(db.statements()).toBeLessThanOrEqual(13);
    db.reset();
    undone(h, undo);
    expect(db.statements()).toBeLessThanOrEqual(12);
  });

  it('a failure in the middle of it or of its «Отменить» leaves every row as it was', () => {
    const db = failingDb(openSettingsDb());
    const h = withReference(db);
    const tryAll = (input: Parameters<typeof h.dispatch>[0], writes: readonly string[]) => {
      const stored = snapshotLocalDb(db);
      for (const write of writes) {
        db.failOnce(write);
        expect(h.dispatch(input, { undoable: false })).toMatchObject({ ok: false });
        expect(snapshotLocalDb(db)).toEqual(stored);
      }
      return applied(h, input);
    };
    const all = [WorkoutSets, WorkoutExercises, Workouts];
    const before = snapshotLocalDb(db);
    const undo = tryAll(removal(LAST), [...all.map((table) => `DELETE FROM ${table}`), 'RELEASE']);
    if (undo === null) throw new Error('no «Отменить»');
    tryAll(undo, [...all.map((table) => `INTO ${table}`), 'RELEASE']);
    expect(snapshotLocalDb(db)).toEqual(before);
  });
});
