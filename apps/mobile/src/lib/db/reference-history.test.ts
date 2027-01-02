import { mainMeasureOf, strongestOf } from '@setvik/shared/exercise';
import { exerciseKeyOf, TABLE_NAME } from '@setvik/shared/model';
import {
  createMemoryModel,
  REFERENCE_ANSWERS,
  REFERENCE_EXERCISE,
  REFERENCE_HISTORY,
  REFERENCE_PROGRAM,
  REFERENCE_WORKOUTS,
  type ReferenceExercise,
} from '@setvik/shared/testing';
import {
  mayHold,
  type PastSet,
  pastTimesInProgram,
  pastTimesOf,
  strongestDated,
  type WorkoutSummary,
} from '@setvik/shared/workout';
import { describe, expect, it } from 'vitest';

import { storeShippedCatalog } from './catalog-store';
import { SHIPPED_CATALOG } from './shipped-catalog';
import { createSqliteReadModel } from './sqlite-read-model';
import { openMigratedNodeDb } from './testing/node-local-db';
import { seedChanges } from './testing/seed';
import { writeRowChanges } from './write-row-changes';

// The reference history against its answers, which were worked out by hand: over its rows, and over what the database of
// the phone reads of them.

const storedModel = () => {
  const db = openMigratedNodeDb();
  storeShippedCatalog(db, SHIPPED_CATALOG);
  writeRowChanges(db, seedChanges(REFERENCE_HISTORY));
  return createSqliteReadModel(db);
};

const NAMES = Object.keys(REFERENCE_ANSWERS) as ReferenceExercise[];
const IN_PROGRAM = NAMES.flatMap((name) => {
  const { inProgram } = REFERENCE_ANSWERS[name];
  return inProgram ? [{ name, ...inProgram }] : [];
});
const daysIn = (rows: readonly PastSet[]) => [
  ...new Set(rows.map(({ workout }) => workout.localDay).sort()),
];

it('the reference history has only sets that their cards may have', () => {
  const cards = REFERENCE_HISTORY[TABLE_NAME.WorkoutExercises] ?? [];
  const sets = REFERENCE_HISTORY[TABLE_NAME.WorkoutSets] ?? [];
  const wrong = cards.flatMap((card) =>
    sets.filter((set) => set.workoutExerciseId === card.id && !mayHold(card, set)),
  );
  expect(wrong).toEqual([]);
});

describe.each([
  ['its rows', () => createMemoryModel(REFERENCE_HISTORY)],
  ['the database', storedModel],
])('the reference history, by %s', (_from, open) => {
  const model = open();

  it.each(NAMES)('%s has its measure in every workout', (name) => {
    const { key, records } = REFERENCE_EXERCISE[name];
    const { days } = REFERENCE_ANSWERS[name];
    const rows = model.getPastSets([key]);
    expect(daysIn(rows)).toEqual(days.map(({ day }) => day));
    // A day with help alone is not checked: whether it counts is seen from the other days, which only the graph will ask.
    for (const { day, measure } of days.filter(({ isHelpLeftOut }) => !isHelpLeftOut)) {
      const { best } = pastTimesOf(
        records,
        rows.filter(({ workout }) => workout.localDay === day),
      );
      const strongest = strongestOf(records, best?.sets ?? []);
      const measured = strongest && mainMeasureOf(records, strongest);
      if (measure === null) expect({ day, measured }).toEqual({ day, measured: null });
      else expect(measured, day).toBeCloseTo(measure, 9);
    }
  });

  it.each(NAMES)('%s has its best and its last time', (name) => {
    const { key, records } = REFERENCE_EXERCISE[name];
    const answer = REFERENCE_ANSWERS[name];
    const { best, last } = pastTimesOf(records, model.getPastSets([key]));
    expect([best?.localDay, last?.localDay]).toEqual([answer.best.day, answer.last]);
    expect(strongestOf(records, best?.sets ?? [])).toMatchObject(answer.best.set);
  });

  it.each(NAMES)('%s has its strongest set over all time, with its day', (name) => {
    const { key, records } = REFERENCE_EXERCISE[name];
    const { best } = REFERENCE_ANSWERS[name];
    const strongest = strongestDated(records, model.getDifferentSets(key, records.type));
    expect([strongest?.localDay, strongest?.set]).toMatchObject([best.day, best.set]);
  });

  it.each(IN_PROGRAM)('$name has them in its workout of the program too', (answer) => {
    const { key, records } = REFERENCE_EXERCISE[answer.name];
    const { id, rows }: { id: string; rows: Partial<Record<ReferenceExercise, string>> } =
      REFERENCE_PROGRAM[answer.workout];
    const { best, last } = pastTimesInProgram(
      key,
      records,
      { rowId: rows[answer.name] ?? '', rowIds: Object.values(rows) },
      model.getPastSetsOfProgramWorkout(id),
    );
    expect([best?.localDay, last?.localDay]).toEqual([answer.best, answer.last]);
  });

  const saidOf = (workouts: readonly WorkoutSummary[]) =>
    workouts.map(({ localDay, name, minutes, sets, exercises }) => ({
      day: localDay,
      name,
      minutes,
      sets,
      exercises: exercises.map(
        (named) => NAMES.find((one) => REFERENCE_EXERCISE[one].key === exerciseKeyOf(named)) ?? '',
      ),
    }));
  const inDecember = REFERENCE_WORKOUTS.slice(2);

  it('stands in the list, page by page, and in the months of the calendar', () => {
    expect(model.getHistorySpan()).toEqual({ count: 8, firstDay: '2025-12-08' });
    const pages: WorkoutSummary[][] = [];
    do {
      pages.push([...model.getWorkoutsAfter(pages.at(-1)?.at(-1) ?? null, 3)]);
    } while (pages.at(-1)?.length === 3);
    expect(pages.map((page) => page.length)).toEqual([3, 3, 2]);
    expect(saidOf(pages.flat())).toEqual(REFERENCE_WORKOUTS);
    expect(saidOf(model.getWorkoutsOfDays('2025-12-01', '2025-12-31'))).toEqual(inDecember);
    expect(model.getWorkoutsOfDays('2025-11-01', '2025-11-31')).toEqual([]);
  });
});
