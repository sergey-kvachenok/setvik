import {
  EXERCISE_TYPE,
  exerciseKeyOf,
  isActiveProgram,
  isArchivedProgram,
  isFinished,
  SIDES,
  TABLE_NAME,
  type TableName,
  type Workout,
  type WorkoutExercise,
  type WorkoutSet,
} from '@setvik/shared/model';
import { makeLongHistory, type MemorySeed } from '@setvik/shared/testing';
import {
  blocksOf,
  canBeDone,
  isDone,
  isSuperset,
  mayHold,
  warmUpsOf,
  workingSetsOf,
} from '@setvik/shared/workout';
import { beforeAll, expect, it } from 'vitest';

import { storeShippedCatalog } from './catalog-store';
import type { LocalDb } from './local-db';
import { SHIPPED_CATALOG } from './shipped-catalog';
import { openMigratedNodeDb } from './testing/node-local-db';
import { seedChanges } from './testing/seed';
import { writeRowChanges } from './write-row-changes';

// The ten years that the app is measured with (makeLongHistory) are a history the phone could have: its own database
// takes every row, and there is in it what makeLongHistory says of it.

const END_DAY = '2026-12-30';

type Card = {
  readonly workout: Workout;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
};

let db: LocalDb;
let parts: readonly MemorySeed[];
let cards: readonly Card[];

/** The rows of a table in all the parts. */
const rowsOf = <T extends TableName>(table: T) =>
  parts.flatMap((part): readonly NonNullable<MemorySeed[T]>[number][] => part[table] ?? []);

/** The rows by what `keyOf` says of each, in their order. */
const grouped = <R>(rows: readonly R[], keyOf: (row: R) => string): ReadonlyMap<string, R[]> => {
  const groups = new Map<string, R[]>();
  for (const row of rows) {
    const group = groups.get(keyOf(row));
    if (group === undefined) groups.set(keyOf(row), [row]);
    else group.push(row);
  }
  return groups;
};

const cardsOf = (key: string): readonly Card[] =>
  cards.filter(({ card }) => exerciseKeyOf(card) === key);

/** Each value once, in the order it comes for the first time. */
const inTurn = <T>(values: readonly T[]): readonly T[] => [...new Set(values)];

const expectWithin = (value: number, [least, most]: readonly [number, number]): void => {
  expect(value).toBeGreaterThanOrEqual(least);
  expect(value).toBeLessThanOrEqual(most);
};

beforeAll(() => {
  parts = [...makeLongHistory({ seed: 1, endDay: END_DAY })];
  db = openMigratedNodeDb();
  storeShippedCatalog(db, SHIPPED_CATALOG);
  for (const part of parts) writeRowChanges(db, seedChanges(part));
  const sets = grouped(rowsOf(TABLE_NAME.WorkoutSets), (set) => set.workoutExerciseId);
  const ofWorkout = grouped(rowsOf(TABLE_NAME.WorkoutExercises), (card) => card.workoutId);
  cards = rowsOf(TABLE_NAME.Workouts).flatMap((workout) =>
    (ofWorkout.get(workout.id) ?? []).map((card) => ({
      workout,
      card,
      sets: sets.get(card.id) ?? [],
    })),
  );
});

it('the database of the phone takes every row, each as a row of its own', () => {
  for (const table of Object.values(TABLE_NAME)) {
    const [stored] = db.all(`SELECT count(*) AS n FROM ${table}`);
    expect({ table, n: stored?.n }).toEqual({ table, n: rowsOf(table).length });
  }
  expect(db.all('PRAGMA foreign_key_check')).toEqual([]);
});

it('is as large as ten years of four workouts a week', () => {
  const workouts = rowsOf(TABLE_NAME.Workouts);
  expect(workouts.every(isFinished)).toBe(true);
  expectWithin(workouts.length, [1_900, 2_000]);
  expectWithin(rowsOf(TABLE_NAME.WorkoutSets).length, [47_000, 55_000]);
  for (const ofOne of grouped(cards, ({ workout }) => workout.id).values()) {
    expectWithin(ofOne.length, [5, 8]);
  }
  for (const { sets } of cards) expectWithin(workingSetsOf(sets).length, [3, 5]);
});

it('goes day by day to the last one, a year in each part after the first', () => {
  const days = rowsOf(TABLE_NAME.Workouts).map(({ localDay }) => localDay);
  expect(days).toEqual([...new Set(days)].sort());
  expectWithin(Number(days[0]?.slice(0, 4)), [2016, 2017]);
  expect((days.at(-1) ?? '') <= END_DAY).toBe(true);
  const [library, ...years] = parts;
  expect(library?.[TABLE_NAME.Workouts]).toBeUndefined();
  expect(years).toHaveLength(10);
  for (const year of years) expectWithin(year[TABLE_NAME.Workouts]?.length ?? 0, [150, 212]);
});

it('gives the same rows for the same seed, and others for another', () => {
  const twoYears = (seed: number) => [...makeLongHistory({ seed, endDay: END_DAY, years: 2 })];
  expect(twoYears(7)).toEqual(twoYears(7));
  expect(twoYears(7)).not.toEqual(twoYears(8));
});

it('has only sets that a card may have, and done ones that could be done, but for runs without a distance', () => {
  const sets = cards.flatMap(({ card, sets: ofCard }) => ofCard.map((set) => ({ card, set })));
  expect(sets.filter(({ card, set }) => !mayHold(card, set))).toEqual([]);
  const short = sets.filter(({ card, set }) => isDone(set) && !canBeDone(card, set));
  expect(short.length).toBeGreaterThan(100);
  for (const { card, set } of short) {
    expect(card.type).toBe(EXERCISE_TYPE.Cardio);
    expect(set.distance).toBeNull();
    expect(set.timeSec).not.toBeNull();
  }
});

it('has every type, warm-ups, and sets that were not done', () => {
  const types = grouped(cards, ({ card }) => card.type);
  expect(new Set(types.keys())).toEqual(new Set(Object.values(EXERCISE_TYPE)));
  for (const ofType of types.values()) expect(ofType.length).toBeGreaterThan(500);
  const sets = rowsOf(TABLE_NAME.WorkoutSets);
  expect(warmUpsOf(sets).length).toBeGreaterThan(1_000);
  expect(warmUpsOf(sets).every(isDone)).toBe(true);
  expect(sets.filter((set) => !isDone(set)).length).toBeGreaterThan(100);
});

it('has supersets, done in rounds with a rest only before each', () => {
  const supersets = [...grouped(cards, ({ workout }) => workout.id).values()]
    .flatMap((ofWorkout) => blocksOf(ofWorkout.map(({ card, sets }) => ({ ...card, sets }))))
    .filter(isSuperset);
  expect(supersets.length).toBeGreaterThan(100);
  for (const [first, second, ...others] of supersets) {
    expect([others, warmUpsOf(second?.sets ?? [])]).toEqual([[], []]);
    // Three sets each or more, of which only the last one may be not done.
    const [a, b] = [first?.sets.slice(0, 2), second?.sets.slice(0, 2)];
    const done = [a?.[0], b?.[0], a?.[1], b?.[1]].map((set) => set?.doneAt ?? '');
    expect(done).toEqual([...new Set(done)].sort());
    expect(b?.map(({ restBeforeSec }) => restBeforeSec)).toEqual([null, null]);
    expect(a?.[1]?.restBeforeSec).not.toBeNull();
  }
});

it('has an exercise in kg and then in lb, one in km and then in mi, and sides that came apart', () => {
  const unitsOf = (key: string, unit: 'weightUnit' | 'distanceUnit') =>
    inTurn(cardsOf(key).map(({ card }) => card[unit]));
  expect(unitsOf('incline-dumbbell-bench-press', 'weightUnit')).toEqual(['kg', 'lb']);
  expect(unitsOf('running', 'distanceUnit')).toEqual(['km', 'mi']);
  const rows = cardsOf('dumbbell-row');
  expect(inTurn(rows.map(({ card }) => card.sides))).toEqual([SIDES.Together, SIDES.Apart]);
  const sided = rows.flatMap(({ sets }) => sets).filter(({ repsLeft }) => repsLeft !== null);
  expect(sided.filter((set) => set.repsLeft !== set.repsRight).length).toBeGreaterThan(100);
});

it('has workouts of a program that is in the archive, then of the active one, and some of none', () => {
  const programs = rowsOf(TABLE_NAME.Programs);
  const names = [programs.find(isArchivedProgram), programs.find(isActiveProgram)].map(
    (program) => program?.name,
  );
  const started = rowsOf(TABLE_NAME.Workouts).map(({ programName }) => programName);
  expect(inTurn(started.filter((name) => name !== null))).toEqual(names);
  expect(started.filter((name) => name === null).length).toBeGreaterThan(100);
  const planned = new Set(rowsOf(TABLE_NAME.ProgramExercises).map(({ id }) => id));
  for (const { workout, card } of cards) {
    const isPlanned = card.programExerciseId !== null && planned.has(card.programExerciseId);
    expect(isPlanned).toBe(workout.programName !== null);
  }
});

it('has own exercises, and one of them is in the archive', () => {
  const [archived, ...others] = rowsOf(TABLE_NAME.ArchivedExercises).map(
    ({ exerciseId }) => exerciseId,
  );
  expect(others).toEqual([]);
  const own = rowsOf(TABLE_NAME.Exercises).map(({ id }) => id);
  expect(own).toHaveLength(3);
  expect(own).toContain(archived);
  for (const id of own) expect(cardsOf(id).length).toBeGreaterThan(50);
});

it('has a heavier bench press in every year than in the one before', () => {
  const heaviest = parts.slice(1).map((year) => {
    const ofYear = new Set(year[TABLE_NAME.WorkoutExercises]?.map(({ id }) => id));
    const sets = cardsOf('barbell-bench-press').flatMap(({ card, sets: ofCard }) =>
      ofYear.has(card.id) ? ofCard : [],
    );
    return Math.max(...sets.map(({ weight }) => weight ?? 0));
  });
  expect(inTurn(heaviest)).toHaveLength(10);
  expect(heaviest).toEqual([...heaviest].sort((a, b) => a - b));
});
