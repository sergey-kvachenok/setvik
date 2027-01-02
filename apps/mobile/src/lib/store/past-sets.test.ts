import { COMMAND_KIND } from '@setvik/shared/commands';
import { TABLE_NAME } from '@setvik/shared/model';
import {
  makeCatalog,
  makeHistory,
  PLANK,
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
import type { LocalDb } from '../db/local-db';
import { countingDb } from '../db/testing/counting-db';
import { failingDb } from '../db/testing/failing-db';
import { seedChanges } from '../db/testing/seed';
import { snapshotLocalDb } from '../db/testing/snapshot';
import { writeRowChanges } from '../db/write-row-changes';
import { readPastTimes, readWorkoutCount, registerHistory } from './history-reader';
import { readHistorySpan } from './past-workouts';
import { createHarness, openSettingsDb } from './testing/harness';
import { expectProjected } from './testing/projected';
import { runningApp } from './testing/running-app';

// A past workout corrected over the database of the phone (requirements 7.1).

const { WorkoutExercises, WorkoutSets } = TABLE_NAME;
const { Bench } = REFERENCE_EXERCISE;
const NEW = testUuid(700);
/** The ids makeHistory gives the first workout. */
const card = (at: number) => testUuid(8_000_100 + at * 100);
const set = (cardAt: number, at: number) => testUuid(8_000_101 + cardAt * 100 + at);

const edit = (id: string, weight: number) =>
  ({ kind: COMMAND_KIND.EditPastSet, payload: { id, weight } }) as const;
const add = (workoutExerciseId: string, id = NEW) =>
  ({ kind: COMMAND_KIND.AddPastSet, payload: { id, workoutExerciseId } }) as const;
const remove = (id: string) => ({ kind: COMMAND_KIND.DeletePastSet, payload: { id } }) as const;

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

/** A past workout with a superset of two and of three, each exercise with one done set and one that was not. */
const SUPERSETS = makeHistory([
  {
    workout: { localDay: '2026-01-04', startedAt: '2026-01-04T10:00:00.000Z' },
    cards: [false, true, false, true, true].map((isWithPrevious) => ({
      key: SQUAT.slug,
      settings: { isWithPrevious },
      sets: [
        { weight: 50, reps: 10 },
        { weight: 50, reps: 10, doneAt: null },
      ],
    })),
  },
]);
const withSupersets = (db: LocalDb) => {
  storeShippedCatalog(db, makeCatalog(1, SQUAT));
  writeRowChanges(db, seedChanges(SUPERSETS));
  return createHarness(db);
};

afterEach(() => {
  registerHistory(null);
});

describe('a corrected set of the history', () => {
  it('is forgotten by what was read of the past, and read again, also after each «Отменить»', () => {
    const db = openSettingsDb();
    storeShippedCatalog(db, SHIPPED_CATALOG);
    writeRowChanges(db, seedChanges(REFERENCE_HISTORY));
    registerHistory(createSqliteReadModel(db));
    const h = createHarness(db);
    const model = createSqliteReadModel(db);
    // The workout of 4 January, the last one with the bench press: one set there, 185 × 8 lb.
    const [cardId] = model
      .getWorkoutExercises(pastWorkoutId(7))
      .filter(({ exerciseSlug }) => exerciseSlug === Bench.key)
      .map(({ id }) => id);
    if (cardId === undefined) throw new Error('no bench press');
    const [only] = model.getWorkoutSets([cardId]);
    if (only === undefined) throw new Error('no set');
    const seen = () => {
      const { last } = readPastTimes(Bench.key, Bench.records);
      const sets = last?.sets.map(({ weight, reps }) => `${String(weight)}×${String(reps)}`);
      return [last?.localDay, sets, readWorkoutCount(Bench.key)];
    };
    expect(seen()).toEqual(['2026-01-04', ['185×8'], 5]);
    applied(h, edit(only.id, 190));
    expect(seen()).toEqual(['2026-01-04', ['190×8'], 5]);
    applied(h, add(cardId));
    expect(seen()).toEqual(['2026-01-04', ['190×8', '190×8'], 5]);
    const undoSet = applied(h, remove(NEW));
    expect(seen()).toEqual(['2026-01-04', ['190×8'], 5]);
    const undoCard = applied(h, remove(only.id));
    expect(seen()).toEqual(['2026-01-01', ['225×5', '245×1'], 4]);
    undone(h, undoCard);
    expect(seen()).toEqual(['2026-01-04', ['190×8'], 5]);
    undone(h, undoSet);
    expect(seen()).toEqual(['2026-01-04', ['190×8', '190×8'], 5]);
  });

  it('a delete and its «Отменить» give every row as it was: a set, an exercise of each superset, the workout', () => {
    const db = openSettingsDb();
    const h = withSupersets(db);
    applied(h, add(card(0)));
    for (const id of [set(0, 0), NEW, ...[1, 2, 3, 4].map((at) => set(at, 0))]) {
      const before = snapshotLocalDb(db);
      undone(h, applied(h, remove(id)));
      expect(snapshotLocalDb(db)).toEqual(before);
    }
    // One exercise after the other, until the workout goes with the last one; then all of it back.
    const before = snapshotLocalDb(db);
    const undos = [set(0, 0), NEW, ...[1, 2, 3, 4].map((at) => set(at, 0))].map((id) =>
      applied(h, remove(id)),
    );
    const model = createSqliteReadModel(db);
    expect(model.rows(WorkoutExercises)).toEqual([]);
    expect(model.rows(TABLE_NAME.Workouts)).toEqual([]);
    for (const undo of undos.reverse()) undone(h, undo);
    expect(snapshotLocalDb(db)).toEqual(before);
  });

  it('a failure in the middle of a delete or of its «Отменить» leaves every row as it was', () => {
    const db = failingDb(openSettingsDb());
    const h = withSupersets(db);
    const tryAll = (input: Parameters<typeof h.dispatch>[0], writes: readonly string[]) => {
      const stored = snapshotLocalDb(db);
      for (const write of writes) {
        db.failOnce(write);
        expect(h.dispatch(input, { undoable: false })).toMatchObject({ ok: false });
        expect(snapshotLocalDb(db)).toEqual(stored);
      }
      return applied(h, input);
    };
    const tables = [WorkoutSets, WorkoutExercises];
    const before = snapshotLocalDb(db);
    const undo = tryAll(remove(set(2, 0)), [
      ...tables.map((name) => `DELETE FROM ${name}`),
      'RELEASE',
    ]);
    if (undo === null) throw new Error('no «Отменить»');
    tryAll(undo, [...tables.map((name) => `INTO ${name}`), 'RELEASE']);
    expect(snapshotLocalDb(db)).toEqual(before);
  });

  it.each([1, 20])('takes a few statements, however many sets there are (%i)', (count) => {
    const db = countingDb(openSettingsDb());
    storeShippedCatalog(db, SHIPPED_CATALOG);
    const sets = Array.from({ length: count }, () => ({ weight: 50, reps: 10 }));
    const cards = [1, 2].map(() => ({ key: Bench.key, sets }));
    writeRowChanges(db, seedChanges(makeHistory([{ cards }])));
    const h = createHarness(db);
    const statementsOf = (act: () => void): number => {
      db.reset();
      act();
      return db.statements();
    };
    let undo: ReturnType<typeof applied> = null;
    expect(statementsOf(() => applied(h, edit(set(0, 0), 55)))).toBeLessThanOrEqual(7);
    expect(statementsOf(() => (undo = applied(h, remove(set(0, 0)))))).toBeLessThanOrEqual(13);
    const undoing = statementsOf(() => {
      undone(h, undo);
    });
    expect(undoing).toBeLessThanOrEqual(11);
  });
});

describe('beside a workout that runs', () => {
  const withHistory = () => {
    const h = runningApp();
    h.add(1_000, SQUAT.slug, 2);
    h.add(1_100, PLANK.slug, 2);
    writeRowChanges(h.db, seedChanges(SUPERSETS));
    return h;
  };
  type Running = ReturnType<typeof withHistory>;
  const rest = (h: Running) => {
    h.run(COMMAND_KIND.CompleteWorkoutSet, { id: testUuid(1_001), doneAt: TEST_NOW });
  };
  const time = (h: Running) => {
    h.run(COMMAND_KIND.StartTimedSet, { id: testUuid(1_101), startedAt: TEST_NOW });
  };
  it.each([
    ['waits', () => undefined],
    ['rests', rest],
    ['times a set', time],
  ])('corrections change neither its rows nor the store while it %s', (_name, begin) => {
    const h = withHistory();
    begin(h);
    const [stored, shown] = [snapshotLocalDb(h.db), h.store.getState()];
    applied(h, edit(set(0, 0), 55));
    applied(h, add(card(0)));
    expect(h.store.getState()).toEqual(shown);
    for (const id of [NEW, set(0, 0), set(2, 0)]) {
      const undo = applied(h, remove(id));
      expect(h.store.getState()).toEqual(shown);
      expectProjected(h);
      undone(h, undo);
      expect(h.store.getState()).toEqual(shown);
    }
    applied(h, edit(set(0, 0), 50));
    const model = createSqliteReadModel(h.db);
    expect(model.getWorkoutSets([card(0)]).map(({ id }) => id)).toEqual([set(0, 0), NEW]);
    expect(snapshotLocalDb(h.db)).not.toEqual(stored);
    expectProjected(h);
  });
});

describe('the message of a finish', () => {
  const ID = TEST_ID.Workout;
  const finished = () => {
    const h = runningApp();
    h.add(1_000, SQUAT.slug, 2);
    h.add(1_100, SQUAT.slug, 1);
    writeRowChanges(h.db, seedChanges(SUPERSETS));
    const [first, second, other] = [testUuid(1_001), testUuid(1_002), testUuid(1_101)];
    h.run(COMMAND_KIND.CompleteWorkoutSet, { id: first, doneAt: TEST_NOW });
    h.run(COMMAND_KIND.CompleteWorkoutSet, { id: second, doneAt: TEST_NOW });
    // The rest keeps the other exercise locked.
    h.run(COMMAND_KIND.EndRest, { setId: second, endedAt: TEST_NOW, goesOn: false });
    h.run(COMMAND_KIND.CompleteWorkoutSet, { id: other, doneAt: TEST_NOW });
    h.run(COMMAND_KIND.FinishWorkout, {
      id: ID,
      finishedAt: testIsoAt(9),
      isLeft: false,
      lineup: null,
    });
    return h;
  };
  const shown = (h: ReturnType<typeof finished>) =>
    h.toasts.getState().current?.message.key ?? null;

  it.each([
    ['an edit', edit(testUuid(1_001), 65)],
    ['a set added', add(testUuid(1_000))],
  ])(
    'leaves the screen after %s in that workout, which its «Отменить» would undo',
    (_name, input) => {
      const h = finished();
      expect(shown(h)).toBe('toast.workoutSaved');
      applied(h, input);
      expect(shown(h)).toBeNull();
    },
  );

  it.each([
    ['the last set of an exercise', testUuid(1_002)],
    ['an exercise, with its only set', testUuid(1_101)],
  ])('leaves it after a delete of %s too, which says nothing itself here', (_name, id) => {
    const h = finished();
    expect(h.dispatch(remove(id), { undoable: false }).ok).toBe(true);
    expect(shown(h)).toBeNull();
  });

  it('stays after a correction of another workout', () => {
    const h = finished();
    for (const id of [set(1, 0), set(2, 0)]) h.dispatch(remove(id), { undoable: false });
    applied(h, edit(set(0, 0), 55));
    applied(h, add(card(0)));
    expect(shown(h)).toBe('toast.workoutSaved');
  });

  it('another one stays: that of a deleted set, after an edit beside it', () => {
    const h = finished();
    applied(h, add(testUuid(1_000)));
    applied(h, remove(testUuid(1_001)));
    applied(h, edit(NEW, 65));
    expect(shown(h)).toBe('toast.setDeleted');
  });

  // «Продолжить тренировку» (requirements 7.1): the history has that workout no more.
  const reopened = (h: ReturnType<typeof finished>) =>
    applied(h, {
      kind: COMMAND_KIND.ReopenWorkout,
      payload: { id: ID, reopenedAt: testIsoAt(60) },
    });
  it.each([
    ['the finish', () => undefined],
    ['a set that was deleted in it', () => remove(testUuid(1_001))],
    ['an exercise that went with its last set', () => remove(testUuid(1_101))],
  ])('leaves it when that workout runs again: of %s', (_name, before) => {
    const h = finished();
    const input = before();
    if (input !== undefined) applied(h, input);
    expect(shown(h)).not.toBeNull();
    expect(reopened(h)).toBeNull();
    expect(shown(h)).toBeNull();
    expectProjected(h);
  });

  it('stays when another workout runs again', () => {
    const h = finished();
    applied(h, remove(set(1, 0)));
    expect(shown(h)).toBe('toast.setDeleted');
    reopened(h);
    expect(shown(h)).toBe('toast.setDeleted');
  });
});

it('a workout that runs again is none of the past until it is finished again', () => {
  const db = openSettingsDb();
  storeShippedCatalog(db, SHIPPED_CATALOG);
  writeRowChanges(db, seedChanges(REFERENCE_HISTORY));
  registerHistory(createSqliteReadModel(db));
  const h = createHarness(db);
  const id = pastWorkoutId(7);
  const seen = () => [
    readPastTimes(Bench.key, Bench.records).last?.localDay,
    readWorkoutCount(Bench.key),
    readHistorySpan(),
  ];
  const before = seen();
  expect(before[0]).toBe('2026-01-04');
  applied(h, { kind: COMMAND_KIND.ReopenWorkout, payload: { id, reopenedAt: TEST_NOW } });
  expect(seen()).toEqual([
    '2026-01-01',
    4,
    { ok: true, value: { count: 7, firstDay: '2025-12-08' } },
  ]);
  expectProjected(h);
  applied(h, {
    kind: COMMAND_KIND.FinishWorkout,
    payload: { id, finishedAt: testIsoAt(9), isLeft: false, lineup: null },
  });
  expect(seen()).toEqual(before);
});
