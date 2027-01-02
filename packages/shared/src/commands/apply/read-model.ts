import type { z } from 'zod';

import type { ArchivedExercise } from '../../model/archived-exercise';
import type { CurrentTimer } from '../../model/current-timer';
import type { EndedRest } from '../../model/ended-rest';
import type { Exercise, ExerciseSet } from '../../model/exercise';
import type { ExerciseEdits, ExerciseEditSet } from '../../model/exercise-edits';
import type { ProgramExercise, ProgramExerciseSet, ProgramWorkout } from '../../model/program';
import type { ExerciseType } from '../../model/exercise-constants';
import type { TableName } from '../../model/row-change-tables';
import type { CatalogEntry } from '../../model/table-shape/catalog-tables';
import type { ROW_SCHEMAS } from '../../model/table-shape/row-schemas';
import type { UserSettings } from '../../model/user';
import type { RunningWorkout, Workout, WorkoutExercise, WorkoutSet } from '../../model/workout';
import type { TimedWorkout } from '../../workout/duration';
import type { HistorySpan, WorkoutSummary } from '../../workout/history';
import type { HistoryPlace } from '../../workout/history-order';
import type { DayInProgram, PastSet } from '../../workout/past-times';
import type { Days } from '../../workout/period';
import type { DatedSet } from '../../workout/strongest-set';

/**
 * The synchronous lookups a pure applier needs. The phone implements it over SQLite, tests
 * over createMemoryModel. Rows are camelCase row-schema shapes.
 */
export type ReadModel = {
  getSettings(): UserSettings | null;
  /** An own exercise. */
  getExercise(id: string): Exercise | null;
  /** The sets of an own exercise, in their order (inPlaceOrder). */
  getExerciseSets(exerciseId: string): readonly ExerciseSet[];
  /** A catalog exercise as the catalog has it, a retired one too. */
  getCatalogEntry(slug: string): CatalogEntry | null;
  /** The same of several, in no order. */
  getCatalogEntries(slugs: readonly string[]): readonly CatalogEntry[];
  /** The user's row of a catalog exercise: at most one. */
  getExerciseEdits(exerciseSlug: string): ExerciseEdits | null;
  /** The sets the user gave it, in their order (inPlaceOrder). */
  getExerciseEditSets(editsId: string): readonly ExerciseEditSet[];
  /** The row that says the exercise of a key (exerciseKeyOf) is in the archive; null: it is not. */
  getArchivedExercise(key: string): ArchivedExercise | null;
  /** The workouts of a program, in their order (inPlaceOrder). */
  getProgramWorkouts(programId: string): readonly ProgramWorkout[];
  /** The exercises of workouts of programs, those of each in their order (inPlaceOrder). */
  getProgramExercises(programWorkoutIds: readonly string[]): readonly ProgramExercise[];
  /** Every place the exercise of a key (exerciseKeyOf) has in the programs, in no order. */
  getPlacesInPrograms(key: string): readonly ProgramExercise[];
  /** The sets that exercises of programs have of their own, those of each in their order (inPlaceOrder). */
  getProgramExerciseSets(programExerciseIds: readonly string[]): readonly ProgramExerciseSet[];
  getWorkout(id: string): Workout | null;
  /** The workout that runs: at most one. */
  getRunningWorkout(): RunningWorkout | null;
  /** How many workouts of the history the exercise of a key (exerciseKeyOf) stands in. */
  countFinishedWorkouts(key: string): number;
  /** Every set the exercises of these keys have in the history, in no order: what pastTimesOf is made of, of each by itself. */
  getPastSets(keys: readonly string[]): readonly PastSet[];
  /**
   * The done working sets the exercise of a key has in the history under this type, each that is different (DIFFERENT_SET)
   * once with the last day it was done, in no order: what strongestDated is made of.
   */
  getDifferentSets(key: string, type: ExerciseType): readonly DatedSet[];
  /**
   * Every set of the workouts of the history that were started from this one of a program, in no order: what
   * pastTimesInProgram is made of.
   */
  getPastSetsOfProgramWorkout(programWorkoutId: string): readonly PastSet[];
  /**
   * The days of the workouts of the history that were started from these of a program, those of each once and in no
   * order: what lastDaysOf is made of.
   */
  getDaysOfProgramWorkouts(programWorkoutIds: readonly string[]): readonly DayInProgram[];
  /** How many workouts of the history there are, and the day of the earliest. */
  getHistorySpan(): HistorySpan;
  /** The workouts of the history of the days from `first` to `last`, the later first (laterInHistoryFirst). */
  getWorkoutsOfDays(first: string, last: string): readonly WorkoutSummary[];
  /** The workouts of the history of these days, or of every day, in no order: what durationsOf is made of. */
  getTimedWorkouts(days: Days | null): readonly TimedWorkout[];
  /** At most `limit` workouts of the history in the same order: the ones after `place`, or the first ones. */
  getWorkoutsAfter(place: HistoryPlace | null, limit: number): readonly WorkoutSummary[];
  /** The card of an exercise in a workout. */
  getWorkoutExercise(id: string): WorkoutExercise | null;
  /** The cards of a workout, in their order (inPlaceOrder). */
  getWorkoutExercises(workoutId: string): readonly WorkoutExercise[];
  /** The timer that runs, of a rest or of a set: at most one. */
  getCurrentTimer(): CurrentTimer | null;
  /** The rest that waits to be recorded with the next set: at most one. */
  getEndedRest(): EndedRest | null;
  getWorkoutSet(id: string): WorkoutSet | null;
  /** The sets of the cards, those of each in their order (inPlaceOrder). */
  getWorkoutSets(workoutExerciseIds: readonly string[]): readonly WorkoutSet[];
  /** The rows of a table with the keys `ids`, or all of them, in no order: what a store projects. */
  rows<T extends TableName>(table: T, ids?: readonly string[]): readonly TableRow[T][];
};

/** Row type of every table a command writes; RowChange is typed through it. */
export type TableRow = {
  [T in TableName]: z.infer<(typeof ROW_SCHEMAS)[T]>;
};
