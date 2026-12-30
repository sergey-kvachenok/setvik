import type {
  ArchivedExercise,
  ArchivedGroup,
  CurrentTimer,
  EndedRest,
  Exercise,
  ExerciseEdits,
  ExerciseEditSet,
  ExerciseSet,
  GroupPlace,
  OwnGroup,
  Program,
  ProgramExercise,
  ProgramExerciseSet,
  ProgramWorkout,
  RunningWorkout,
  UserSettings,
  WorkoutExercise,
  WorkoutSet,
} from '@setvik/shared/model';

import type { RowsById } from './stable-rows';

// What screens read: the settings, the groups, the user's own exercises, their edits of the catalog's,
// the archive, the programs and the running workout. Written only through store-writes.ts: a command patches exactly the rows
// it touched; the runtime start projects everything.

/** Per parent the ids of its rows, in their order. */
export type IdLists = Readonly<Record<string, readonly string[]>>;

/** The rows the store projects from SQLite. */
export type AppState = {
  readonly settings: UserSettings | null;
  /** The user's own groups, the places of groups and the groups in the archive, by the ids of the rows. */
  readonly ownGroups: RowsById<OwnGroup>;
  readonly groupPlaces: RowsById<GroupPlace>;
  readonly archivedGroups: RowsById<ArchivedGroup>;
  /** The own exercises by id. */
  readonly exercises: RowsById<Exercise>;
  /** Their sets by id, and per exercise the ids of its sets in their order. */
  readonly exerciseSets: RowsById<ExerciseSet>;
  readonly exerciseSetIds: IdLists;
  /** The user's edits of catalog exercises by the id of their row; their sets as those of the own ones. */
  readonly exerciseEdits: RowsById<ExerciseEdits>;
  readonly exerciseEditSets: RowsById<ExerciseEditSet>;
  readonly exerciseEditSetIds: IdLists;
  /** The exercises in the archive, of the catalog and own ones, by the id of the row that says so. */
  readonly archivedExercises: RowsById<ArchivedExercise>;
  /** The programs by id, their workouts, and per program the ids of its workouts in their order. */
  readonly programs: RowsById<Program>;
  readonly programWorkouts: RowsById<ProgramWorkout>;
  readonly programWorkoutIds: IdLists;
  /** The exercises of the workouts of all programs by id, and per workout the ids of its exercises in their order. */
  readonly programExercises: RowsById<ProgramExercise>;
  readonly programExerciseIds: IdLists;
  /** The sets some of these have of their own, by id, and per exercise the ids of its sets in their order. */
  readonly programExerciseSets: RowsById<ProgramExerciseSet>;
  readonly programExerciseSetIds: IdLists;
  /**
   * The workout that runs, its cards by id and those that stand in it (isStanding) in their order, and the
   * sets of each card in theirs. Of the history nothing is here: the store does not grow with it.
   */
  readonly runningWorkout: RunningWorkout | null;
  readonly workoutExercises: RowsById<WorkoutExercise>;
  readonly workoutExerciseIds: IdLists;
  readonly workoutSets: RowsById<WorkoutSet>;
  readonly workoutSetIds: IdLists;
  /** The timer that runs, of a rest or of a set. */
  readonly currentTimer: CurrentTimer | null;
  /** The rest that waits to be recorded. No screen shows it; it says that a round is over (turnCardsOf). */
  readonly endedRest: EndedRest | null;
};

export const INITIAL_APP_STATE: AppState = {
  settings: null,
  ownGroups: {},
  groupPlaces: {},
  archivedGroups: {},
  exercises: {},
  exerciseSets: {},
  exerciseSetIds: {},
  exerciseEdits: {},
  exerciseEditSets: {},
  exerciseEditSetIds: {},
  archivedExercises: {},
  programs: {},
  programWorkouts: {},
  programWorkoutIds: {},
  programExercises: {},
  programExerciseIds: {},
  programExerciseSets: {},
  programExerciseSetIds: {},
  runningWorkout: null,
  workoutExercises: {},
  workoutExerciseIds: {},
  workoutSets: {},
  workoutSetIds: {},
  currentTimer: null,
  endedRest: null,
};
