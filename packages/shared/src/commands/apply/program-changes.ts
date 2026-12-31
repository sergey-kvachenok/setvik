import { type Program, PROGRAM_STATUS, type ProgramWorkout } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { StoredProgramExercise } from '../payloads/program-exercises';
import { REFUSAL_REASON } from '../refusal';
import type { Found } from './apply-result';
import { programsListed } from './known-programs';
import { placeAtEnd } from './place-changes';
import { programExercisesDeleted, storedInPrograms } from './program-exercises';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, refuse } from './row-change-builders';

// How a whole program enters the list of the programs, and how it leaves it (requirements 6.1, 6.5).

type Named = Pick<Program, 'id' | 'name'>;

/**
 * One more program with these workouts, of `programs` in their order: the last one, active at once. The first of its
 * workouts is its next one, and none is done.
 */
export const programAdded = (
  programs: readonly Program[],
  { id, name }: Named,
  workouts: readonly Named[],
): Found<{ readonly changes: readonly RowChange[] }> => {
  if (programs.some((row) => row.id === id)) return refuse(REFUSAL_REASON.ProgramExists);
  const position = placeAtEnd(programs);
  const program = { id, name, position, status: PROGRAM_STATUS.Active };
  const changes = [
    ...programsListed(programs, id),
    insertRow(TABLE_NAME.Programs, program),
    ...workouts.map((workout, position) =>
      insertRow(TABLE_NAME.ProgramWorkouts, {
        id: workout.id,
        name: workout.name,
        programId: id,
        position,
        isNext: position === 0,
        isDoneInRound: false,
      }),
    ),
  ];
  return { ok: true, changes };
};

/** The program `id` with all that it has gone, and the one of `activeId` active; what went, as it was stored. */
export const programRemoved = (
  model: ReadModel,
  programs: readonly Program[],
  id: string,
  activeId: string | null,
): {
  readonly workouts: readonly ProgramWorkout[];
  readonly exercises: readonly StoredProgramExercise[];
  readonly changes: readonly RowChange[];
} => {
  const workouts = model.getProgramWorkouts(id);
  const exercises = storedInPrograms(
    model,
    model.getProgramExercises(workouts.map((row) => row.id)),
  );
  const others = programs.filter((row) => row.id !== id);
  const changes = [
    ...programExercisesDeleted(exercises),
    ...workouts.map((row) => deleteRow(TABLE_NAME.ProgramWorkouts, row.id)),
    deleteRow(TABLE_NAME.Programs, id),
    ...programsListed(others, activeId),
  ];
  return { workouts, exercises, changes };
};
