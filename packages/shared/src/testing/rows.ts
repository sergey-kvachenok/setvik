import { nextGroupPlace } from '../exercise/groups';
import { EMPTY_SET_VALUES, newSet } from '../exercise/set-editor';
import type { ArchivedExercise } from '../model/archived-exercise';
import { LOCALE } from '../model/constants';
import { EMPTY_EXERCISE_SETTINGS, type Exercise, type ExerciseSet } from '../model/exercise';
import {
  type ExerciseEdits,
  type ExerciseEditSet,
  NO_CATALOG_EDITS,
} from '../model/exercise-edits';
import { EXERCISE_TYPE } from '../model/exercise-constants';
import { type ArchivedGroup, type GroupPlace, NO_GROUP, type OwnGroup } from '../model/group';
import {
  type Program,
  type ProgramExercise,
  type ProgramWorkout,
  STARTED_FROM_NONE,
} from '../model/program';
import { initialSettings, type UserSettings } from '../model/user';
import type { RestTimer, SetTimer } from '../model/current-timer';
import type { EndedRest } from '../model/ended-rest';
import { ONLY_ROW } from '../model/row-fields';
import {
  NOT_DONE,
  type Workout,
  WORKOUT_STATE,
  type WorkoutExercise,
  type WorkoutSet,
} from '../model/workout';
import { setNumbersOf } from '../workout/card-sets';
import { cardSettingsOf } from '../workout/entry';
import { SQUAT } from './catalog';
import { TEST_DAY, TEST_NOW, testIsoAt } from './clock';
import { TEST_ID } from './ids';

// Row factories: a valid row of each table with deterministic ids; a test overrides only
// what it is about.

export const makeSettings = (overrides: Partial<UserSettings> = {}): UserSettings => ({
  ...initialSettings(LOCALE.Ru),
  ...overrides,
});

/** An own exercise nobody set: weight × reps, no group. */
export const makeExercise = (overrides: Partial<Exercise> = {}): Exercise => ({
  id: TEST_ID.Exercise,
  name: 'Жим в Смите',
  type: EXERCISE_TYPE.WeightReps,
  ...NO_GROUP,
  ...EMPTY_EXERCISE_SETTINGS,
  ...overrides,
});

/** The first set of that exercise, with nothing entered. */
export const makeExerciseSet = (overrides: Partial<ExerciseSet> = {}): ExerciseSet => ({
  ...newSet(TEST_ID.ExerciseSet),
  exerciseId: TEST_ID.Exercise,
  position: 0,
  ...overrides,
});

/** The row of a catalog exercise in which nothing is edited: «Присед». */
export const makeExerciseEdits = (overrides: Partial<ExerciseEdits> = {}): ExerciseEdits => ({
  id: TEST_ID.ExerciseEdits,
  exerciseSlug: SQUAT.slug,
  ...NO_CATALOG_EDITS,
  ...overrides,
});

/** The first set the user gave that exercise, with nothing entered. */
export const makeExerciseEditSet = (overrides: Partial<ExerciseEditSet> = {}): ExerciseEditSet => ({
  ...newSet(TEST_ID.ExerciseEditSet),
  editsId: TEST_ID.ExerciseEdits,
  position: 0,
  ...overrides,
});

/** «Присед» in the archive. */
export const makeArchivedExercise = (
  overrides: Partial<ArchivedExercise> = {},
): ArchivedExercise => ({
  id: TEST_ID.ArchivedExercise,
  exerciseSlug: SQUAT.slug,
  exerciseId: null,
  ...overrides,
});

/** An own group: «Мои базовые». */
export const makeOwnGroup = (overrides: Partial<OwnGroup> = {}): OwnGroup => ({
  id: TEST_ID.OwnGroup,
  name: 'Мои базовые',
  ...overrides,
});

/** Its place, the first after the muscle groups. */
export const makeGroupPlace = (overrides: Partial<GroupPlace> = {}): GroupPlace => ({
  id: TEST_ID.GroupPlace,
  ...NO_GROUP,
  ownGroupId: TEST_ID.OwnGroup,
  position: nextGroupPlace([]),
  ...overrides,
});

/** That group in the archive. */
export const makeArchivedGroup = (overrides: Partial<ArchivedGroup> = {}): ArchivedGroup => ({
  id: TEST_ID.ArchivedGroup,
  ...NO_GROUP,
  ownGroupId: TEST_ID.OwnGroup,
  ...overrides,
});

/** The only program, which is active: «Мой сплит». */
export const makeProgram = (overrides: Partial<Program> = {}): Program => ({
  id: TEST_ID.Program,
  name: 'Мой сплит',
  position: 0,
  isActive: true,
  ...overrides,
});

/** Its first workout, which is the next one: «Ноги А». */
export const makeProgramWorkout = (overrides: Partial<ProgramWorkout> = {}): ProgramWorkout => ({
  id: TEST_ID.ProgramWorkout,
  programId: TEST_ID.Program,
  name: 'Ноги А',
  position: 0,
  isNext: true,
  ...overrides,
});

/** The own exercise nobody set (makeExercise) as the first exercise of that workout. */
export const makeProgramExercise = (overrides: Partial<ProgramExercise> = {}): ProgramExercise => ({
  id: TEST_ID.ProgramExercise,
  programWorkoutId: TEST_ID.ProgramWorkout,
  position: 0,
  isWithPrevious: false,
  exerciseSlug: null,
  exerciseId: TEST_ID.Exercise,
  ...overrides,
});

/** The running workout. */
export const makeWorkout = (overrides: Partial<Workout> = {}): Workout => ({
  id: TEST_ID.Workout,
  state: WORKOUT_STATE.Running,
  startedAt: TEST_NOW,
  finishedAt: null,
  localDay: TEST_DAY,
  pausedSec: 0,
  lastActionAt: TEST_NOW,
  ...STARTED_FROM_NONE,
  ...overrides,
});

/** A workout of the history: it took a minute. */
export const makeFinishedWorkout = (overrides: Partial<Workout> = {}): Workout =>
  makeWorkout({
    state: WORKOUT_STATE.Finished,
    finishedAt: testIsoAt(60),
    lastActionAt: null,
    ...overrides,
  });

/** The own exercise nobody set (makeExercise) as the first card of that workout. */
export const makeWorkoutExercise = (overrides: Partial<WorkoutExercise> = {}): WorkoutExercise => ({
  id: TEST_ID.WorkoutExercise,
  workoutId: TEST_ID.Workout,
  position: 0,
  isWithPrevious: false,
  exerciseSlug: null,
  exerciseId: TEST_ID.Exercise,
  ...cardSettingsOf(makeExercise(), makeSettings()),
  numbersFrom: null,
  ...overrides,
});

/** The first set of that card, with nothing entered and not done. */
export const makeWorkoutSet = (overrides: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: TEST_ID.WorkoutSet,
  workoutExerciseId: TEST_ID.WorkoutExercise,
  position: 0,
  ...setNumbersOf(EMPTY_SET_VALUES),
  ...NOT_DONE,
  ...overrides,
});

/** The rest after that set, which is to be done at TEST_NOW: it runs for a minute. */
export const makeRestTimer = (overrides: Partial<RestTimer> = {}): RestTimer => ({
  id: ONLY_ROW.Phone,
  setId: TEST_ID.WorkoutSet,
  restEndsAt: testIsoAt(60),
  setStartsAt: null,
  goesOn: false,
  ...overrides,
});

/** That set, which runs: its time begins at TEST_NOW. */
export const makeSetTimer = (overrides: Partial<SetTimer> = {}): SetTimer => ({
  id: ONLY_ROW.Phone,
  setId: TEST_ID.WorkoutSet,
  restEndsAt: null,
  setStartsAt: testIsoAt(0),
  goesOn: true,
  ...overrides,
});

/** The rest after that set, which «Начать подход» ended a minute after TEST_NOW. */
export const makeEndedRest = (overrides: Partial<EndedRest> = {}): EndedRest => ({
  id: ONLY_ROW.Phone,
  setId: TEST_ID.WorkoutSet,
  endedAt: testIsoAt(60),
  ...overrides,
});
