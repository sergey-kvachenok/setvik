import { applyCommand } from '../commands/apply/apply-command';
import type { ApplyResult } from '../commands/apply/apply-result';
import type { ReadModel } from '../commands/apply/read-model';
import type { Command } from '../commands/command';
import { inPlaceOrder } from '../exercise/place-order';
import { catalogRowsOf } from '../model/catalog-rows';
import type { CatalogSeed } from '../model/catalog-seed';
import { exerciseKeyOf } from '../model/named-exercise';
import { TABLE_NAME } from '../model/row-change-tables';
import { CATALOG_TABLE } from '../model/table-shape/catalog-tables';
import { isFinished, isRunning, type Workout, type WorkoutExercise } from '../model/workout';
import { doneCount } from '../workout/card-sets';
import { type WorkoutSummary, workoutSummaryOf } from '../workout/history';
import { laterInHistoryFirst } from '../workout/history-order';
import type { DayInProgram } from '../workout/past-times';
import type { Days } from '../workout/period';
import { datedDoneSets, type DatedSet } from '../workout/strongest-set';
import { TEST_NOW } from './clock';
import { createMemoryStore, type MemorySeed, type MemoryStore } from './memory-store';

// An in-memory ReadModel that commits RowWrite[] with the production rule. Tests chain
// commands on it and compare its domainState() before and after.

export type MemoryModel = ReadModel &
  MemoryStore & {
    /** applyCommand, then commit when it applied; made at TEST_NOW, unless the test is about when. */
    execute(command: Command, at?: string): ApplyResult;
  };

type Past = { readonly workout: Workout; readonly card: WorkoutExercise };

/** The cards in the workouts that are over which `isMeant` names. */
const pastCards = (store: MemoryStore, isMeant: (past: Past) => boolean): readonly Past[] =>
  store.rows(TABLE_NAME.WorkoutExercises).flatMap((card) => {
    const workout = store.one(TABLE_NAME.Workouts, card.workoutId);
    const past = workout !== null && isFinished(workout) ? { workout, card } : null;
    return past !== null && isMeant(past) ? [past] : [];
  });

const isOfKey =
  (key: string) =>
  ({ card }: Past): boolean =>
    exerciseKeyOf(card) === key;

/** Their sets, each with its card and its workout. */
const withSets = (store: MemoryStore, past: readonly Past[]) =>
  past.flatMap(({ workout, card }) =>
    store
      .rows(TABLE_NAME.WorkoutSets)
      .filter((set) => set.workoutExerciseId === card.id)
      .map((set) => ({ workout, card, set })),
  );

const isOfDays =
  ({ first, last }: Days) =>
  ({ localDay }: Pick<Workout, 'localDay'>): boolean =>
    localDay >= first && localDay <= last;

/** What «История» says of every workout that is over, the later first. */
const summaries = (store: MemoryStore): readonly WorkoutSummary[] =>
  store
    .rows(TABLE_NAME.Workouts)
    .filter(isFinished)
    .map((workout) => {
      const cards = pastCards(store, (past) => past.workout.id === workout.id).map(({ card }) => ({
        ...card,
        doneSets: doneCount(
          store.rows(TABLE_NAME.WorkoutSets).filter((set) => set.workoutExerciseId === card.id),
        ),
      }));
      return workoutSummaryOf(workout, cards);
    })
    .sort(laterInHistoryFirst);

export const createMemoryModel = (
  seed: MemorySeed = {},
  catalog: CatalogSeed | null = null,
): MemoryModel => {
  const store = createMemoryStore(seed);
  const rows = catalog === null ? [] : catalogRowsOf(catalog)[CATALOG_TABLE.Exercises];
  const model: MemoryModel = {
    ...store,
    getSettings: () => store.rows(TABLE_NAME.UserSettings)[0] ?? null,
    getExercise: (id) => store.one(TABLE_NAME.Exercises, id),
    getExerciseSets: (exerciseId) =>
      store
        .rows(TABLE_NAME.ExerciseSets)
        .filter((set) => set.exerciseId === exerciseId)
        .sort(inPlaceOrder),
    getCatalogEntry: (slug) => model.getCatalogEntries([slug])[0] ?? null,
    getCatalogEntries: (slugs) =>
      rows
        .filter(({ slug }) => slugs.includes(slug))
        .flatMap((row) => {
          const names = catalog?.exercises.find(({ slug }) => slug === row.slug)?.names;
          return names === undefined ? [] : [{ ...row, names }];
        }),
    getExerciseEdits: (exerciseSlug) =>
      store.rows(TABLE_NAME.ExerciseEdits).find((row) => row.exerciseSlug === exerciseSlug) ?? null,
    getExerciseEditSets: (editsId) =>
      store
        .rows(TABLE_NAME.ExerciseEditSets)
        .filter((set) => set.editsId === editsId)
        .sort(inPlaceOrder),
    getArchivedExercise: (key) =>
      store.rows(TABLE_NAME.ArchivedExercises).find((row) => exerciseKeyOf(row) === key) ?? null,
    getProgramWorkouts: (programId) =>
      store
        .rows(TABLE_NAME.ProgramWorkouts)
        .filter((workout) => workout.programId === programId)
        .sort(inPlaceOrder),
    getProgramExercises: (workoutIds) =>
      store
        .rows(TABLE_NAME.ProgramExercises)
        .filter((row) => workoutIds.includes(row.programWorkoutId))
        .sort(inPlaceOrder),
    getPlacesInPrograms: (key) =>
      store.rows(TABLE_NAME.ProgramExercises).filter((row) => exerciseKeyOf(row) === key),
    getProgramExerciseSets: (rowIds) =>
      store
        .rows(TABLE_NAME.ProgramExerciseSets)
        .filter((set) => rowIds.includes(set.programExerciseId))
        .sort(inPlaceOrder),
    getWorkout: (id) => store.one(TABLE_NAME.Workouts, id),
    getRunningWorkout: () => store.rows(TABLE_NAME.Workouts).find(isRunning) ?? null,
    countFinishedWorkouts: (key) =>
      new Set(pastCards(store, isOfKey(key)).map(({ workout }) => workout.id)).size,
    getPastSets: (keys) =>
      withSets(
        store,
        pastCards(store, (past) => keys.some((key) => isOfKey(key)(past))),
      ),
    getDifferentSets: (key, type) => {
      const last = new Map<string, DatedSet>();
      for (const { workout, card } of pastCards(store, isOfKey(key))) {
        const sets = store
          .rows(TABLE_NAME.WorkoutSets)
          .filter(({ workoutExerciseId }) => workoutExerciseId === card.id);
        for (const one of datedDoneSets(key, { ...card, type }, workout, [{ card, sets }])) {
          const alike = JSON.stringify(one.set);
          if ((last.get(alike)?.localDay ?? '') < one.localDay) last.set(alike, one);
        }
      }
      return [...last.values()];
    },
    getPastSetsOfProgramWorkout: (id) =>
      withSets(
        store,
        pastCards(store, ({ workout }) => workout.programWorkoutId === id),
      ),
    getDaysOfProgramWorkouts: (ids) => {
      const days = new Map<string, DayInProgram>();
      for (const { programWorkoutId, localDay } of store
        .rows(TABLE_NAME.Workouts)
        .filter(isFinished)) {
        if (programWorkoutId === null || !ids.includes(programWorkoutId)) continue;
        days.set(`${programWorkoutId} ${localDay}`, { programWorkoutId, localDay });
      }
      return [...days.values()];
    },
    getHistorySpan: () => {
      const past = summaries(store);
      return { count: past.length, firstDay: past.at(-1)?.localDay ?? null };
    },
    getWorkoutsOfDays: (first, last) => summaries(store).filter(isOfDays({ first, last })),
    getTimedWorkouts: (days) =>
      store
        .rows(TABLE_NAME.Workouts)
        .filter(isFinished)
        .filter(days === null ? () => true : isOfDays(days)),
    getWorkoutsAfter: (place, limit) =>
      summaries(store)
        .filter((one) => place === null || laterInHistoryFirst(place, one) < 0)
        .slice(0, limit),
    getWorkoutExercise: (id) => store.one(TABLE_NAME.WorkoutExercises, id),
    getWorkoutExercises: (workoutId) =>
      store
        .rows(TABLE_NAME.WorkoutExercises)
        .filter((card) => card.workoutId === workoutId)
        .sort(inPlaceOrder),
    getCurrentTimer: () => store.rows(TABLE_NAME.CurrentTimer)[0] ?? null,
    getEndedRest: () => store.rows(TABLE_NAME.EndedRest)[0] ?? null,
    getWorkoutSet: (id) => store.one(TABLE_NAME.WorkoutSets, id),
    getWorkoutSets: (cardIds) =>
      store
        .rows(TABLE_NAME.WorkoutSets)
        .filter((set) => cardIds.includes(set.workoutExerciseId))
        .sort(inPlaceOrder),
    execute: (command, at = TEST_NOW) => {
      const result = applyCommand(model, command, at);
      if (result.ok) store.commit(result.changes);
      return result;
    },
  };
  return model;
};
