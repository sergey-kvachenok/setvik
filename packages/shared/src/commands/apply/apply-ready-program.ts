import { NO_PROGRAM_DIFFERENCES } from '../../model/program';
import { activeProgramOf, activeWithout } from '../../program/programs';
import type { PayloadOf } from '../command';
import type { StoredProgramExercise } from '../payloads/program-exercises';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier, Found } from './apply-result';
import { isForm } from './is-form';
import { knownProgram, programsInOrder } from './known-programs';
import { libraryFieldsOf } from './library-exercise-of';
import { programAdded, programRemoved } from './program-changes';
import { programExercisesInserted } from './program-exercises';
import type { ReadModel } from './read-model';
import { applied, refuse } from './row-change-builders';
import { placed } from './set-changes';

type Workouts = PayloadOf<typeof COMMAND_KIND.TakeReadyProgram>['workouts'];

/** Their exercises as the rows of a program. The library is read once for all; one of the archive comes too. */
const exercisesTaken = (
  model: ReadModel,
  workouts: Workouts,
): Found<{ readonly rows: readonly StoredProgramExercise[] }> => {
  const named = workouts.flatMap(({ id: programWorkoutId, exercises }) =>
    exercises.map((exercise, position) => ({
      ...exercise,
      exerciseId: null,
      programWorkoutId,
      position,
    })),
  );
  const library = libraryFieldsOf(model, named);
  if (!library.ok) return library;
  const areForms = named.every((one) => {
    const fields = library.fieldsOf(one);
    return fields !== null && isForm(fields, one);
  });
  if (!areForms) return refuse(REFUSAL_REASON.InvalidPayload);
  const rows = named.map((one) => ({
    ...one,
    isWithPrevious: false,
    ...NO_PROGRAM_DIFFERENCES,
    sets: [...placed(one.sets)],
  }));
  return { ok: true, rows };
};

/**
 * A ready program becomes one of the user's (requirements 6.5): the last of the list, active at once, with all of its
 * workouts and their exercises. What it is taken from: takenProgramOf (program/ready-program.ts).
 */
export const applyTakeReadyProgram: Applier<typeof COMMAND_KIND.TakeReadyProgram> = (
  model,
  { payload },
) => {
  const programs = programsInOrder(model);
  const added = programAdded(programs, payload, payload.workouts);
  if (!added.ok) return added;
  const taken = exercisesTaken(model, payload.workouts);
  if (!taken.ok) return taken;
  return applied([...added.changes, ...programExercisesInserted(taken.rows)], {
    kind: COMMAND_KIND.UndoTakeReadyProgram,
    payload: { id: payload.id, activeId: activeProgramOf(programs)?.id ?? null },
  });
};

/**
 * The «Отменить» of that: the program goes with all that it has by then, the only one too, and the one that was active
 * is so again, unless another one was made active since. Refused when all that would be left is in the archive: none
 * would be active.
 */
export const applyUndoTakeReadyProgram: Applier<typeof COMMAND_KIND.UndoTakeReadyProgram> = (
  model,
  { payload: { id, activeId } },
) => {
  const found = knownProgram(model, id);
  if (!found.ok) return found;
  const { programs } = found;
  const active = activeWithout(programs, id, activeId);
  if (active === null && programs.length > 1) return refuse(REFUSAL_REASON.ProgramOnly);
  return applied(programRemoved(model, programs, id, active?.id ?? null).changes);
};
