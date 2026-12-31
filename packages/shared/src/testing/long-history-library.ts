import catalogSource from '../catalog/catalog.json';
import { catalogFields, exerciseAsEdited } from '../exercise/catalog-edits';
import { catalogRowsOf } from '../model/catalog-rows';
import { type CatalogSeed, catalogSeedSchema } from '../model/catalog-seed';
import type { ExerciseFields } from '../model/exercise';
import { NO_CATALOG_EDITS } from '../model/exercise-edits';
import { namedExerciseOf } from '../model/named-exercise';
import { type Program, PROGRAM_STATUS, type StartedFrom } from '../model/program';
import { TABLE_NAME } from '../model/row-change-tables';
import { CATALOG_TABLE } from '../model/table-shape/catalog-tables';
import type { CardSettings } from '../model/workout';
import { cardSettingsOf } from '../workout/entry';
import { testUuid } from './ids';
import {
  ARCHIVED,
  FIRST_LIBRARY_ID,
  FIRST_PROGRAM,
  type PlannedProgram,
  SECOND_PROGRAM,
  TRAINED,
  type Trained,
} from './long-history-plan';
import type { MemorySeed } from './memory-store';
import {
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
} from './program-rows';
import { makeArchivedExercise, makeExercise, makeExerciseEdits, makeSettings } from './rows';

// The library and the programs of the long history, and what a card takes of them.

const ALL: readonly Trained[] = [...TRAINED, ARCHIVED];

/** An exercise that a workout begins with. */
type ToDo = {
  readonly exercise: Trained;
  readonly sets: number;
  /** The row of the program it is made of; null: of none. */
  readonly programExerciseId: string | null;
  /** In a superset with the one before it. */
  readonly isWithPrevious: boolean;
};
/** A workout of a program as one of the history is started from it. */
export type Origin = { readonly startedFrom: StartedFrom; readonly exercises: readonly ToDo[] };

export const isOwn = ({ own }: Trained): boolean => own !== undefined;
/** The fields that name the exercise in a row. */
const namedOf = (exercise: Trained) => namedExerciseOf(exercise.key, isOwn(exercise));

const inCatalog = (catalog: CatalogSeed, slug: string): ExerciseFields => {
  const entry = catalog.exercises.find((one) => one.slug === slug);
  const [row] = catalogRowsOf({ ...catalog, exercises: entry ? [entry] : [] })[
    CATALOG_TABLE.Exercises
  ];
  if (entry === undefined || row === undefined) throw new Error(`the catalog has no ${slug}`);
  return catalogFields({ ...row, names: entry.names }, makeSettings().locale);
};

const ownRow = ({ key, own }: Trained) => makeExercise({ id: key, ...own });

/** What a card keeps of an exercise: as it is before the user sets `later` of it, and after. */
export type SettingsOf = (exercise: Trained) => {
  readonly before: CardSettings;
  readonly after: CardSettings;
};

export const cardSettingsOfAll = (): SettingsOf => {
  const catalog = catalogSeedSchema.parse(catalogSource);
  const defaults = makeSettings();
  const known = new Map(
    ALL.map((exercise) => {
      const fields = isOwn(exercise) ? ownRow(exercise) : inCatalog(catalog, exercise.key);
      const edited = exerciseAsEdited(fields, { ...NO_CATALOG_EDITS, ...exercise.later });
      return [
        exercise,
        { before: cardSettingsOf(fields, defaults), after: cardSettingsOf(edited, defaults) },
      ];
    }),
  );
  return (exercise) => {
    const settings = known.get(exercise);
    if (settings === undefined) throw new Error(`no exercise ${exercise.key} in the library`);
    return settings;
  };
};

/** The rows of a program, the first of its workouts next. */
const programOf = (
  { name, workouts }: PlannedProgram,
  other: Partial<Program>,
  newId: () => string,
) => {
  const program = makeProgram({ id: newId(), name, ...other });
  return {
    program,
    workouts: workouts.map((planned, position) => {
      const { id: programId } = program;
      const isNext = position === 0;
      const id = newId();
      const workout = makeProgramWorkout({ id, programId, name: planned.name, position, isNext });
      const exercises = planned.exercises.map(
        ([exercise, sets, isWithPrevious = false], place) => ({
          exercise,
          sets,
          row: makeProgramExercise({
            id: newId(),
            programWorkoutId: id,
            position: place,
            isWithPrevious,
            ...namedOf(exercise),
          }),
        }),
      );
      return { workout, exercises };
    }),
  };
};
type ProgramRows = ReturnType<typeof programOf>;

/** The sets it plans: without a weight and a distance, as a ready one has them (takenProgramOf). */
const plannedSets = ({ workouts }: ProgramRows, newId: () => string) =>
  workouts.flatMap(({ exercises }) =>
    exercises.flatMap(({ exercise, sets, row }) =>
      Array.from({ length: sets }, (_, position) =>
        makeProgramExerciseSet({
          id: newId(),
          programExerciseId: row.id,
          position,
          reps: exercise.reps ?? null,
          timeSec: exercise.timeSec?.[0] ?? null,
        }),
      ),
    ),
  );

const originsOf = ({ program, workouts }: ProgramRows): readonly Origin[] =>
  workouts.map(({ workout, exercises }) => ({
    startedFrom: {
      programWorkoutId: workout.id,
      programWorkoutName: workout.name,
      programName: program.name,
    },
    exercises: exercises.map(({ exercise, sets, row }) => ({
      exercise,
      sets,
      programExerciseId: row.id,
      isWithPrevious: row.isWithPrevious,
    })),
  }));

export type LongHistoryLibrary = {
  /** Everything the workouts name, and what the user has now beside them. */
  readonly rows: MemorySeed;
  /** The workouts of the program that is in the archive now, and those of the active one. */
  readonly first: readonly Origin[];
  readonly second: readonly Origin[];
};

export const makeLongHistoryLibrary = (): LongHistoryLibrary => {
  let next = FIRST_LIBRARY_ID;
  const newId = () => testUuid(next++);
  const second = programOf(SECOND_PROGRAM, { status: PROGRAM_STATUS.Active, position: 0 }, newId);
  const first = programOf(FIRST_PROGRAM, { status: PROGRAM_STATUS.Archived, position: 1 }, newId);
  const both = [second, first];
  const workouts = both.flatMap((program) => program.workouts);
  return {
    rows: {
      [TABLE_NAME.Exercises]: ALL.filter(isOwn).map(ownRow),
      [TABLE_NAME.ExerciseEdits]: ALL.flatMap(({ key, later }) =>
        later === undefined ? [] : makeExerciseEdits({ id: newId(), exerciseSlug: key, ...later }),
      ),
      [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise({ id: newId(), ...namedOf(ARCHIVED) })],
      [TABLE_NAME.Programs]: both.map(({ program }) => program),
      [TABLE_NAME.ProgramWorkouts]: workouts.map(({ workout }) => workout),
      [TABLE_NAME.ProgramExercises]: workouts.flatMap(({ exercises }) =>
        exercises.map(({ row }) => row),
      ),
      [TABLE_NAME.ProgramExerciseSets]: both.flatMap((program) => plannedSets(program, newId)),
    },
    first: originsOf(first),
    second: originsOf(second),
  };
};
