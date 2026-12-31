import { TABLE_NAME } from '../../model/row-change-tables';
import { REFUSAL_REASON } from '../refusal';
import { nextWorkoutOf, workoutAfter } from '../../program/programs';
import { restoreProgramWorkoutPayloadOf } from '../payloads/program-workouts';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import {
  knownProgram,
  openProgram,
  openProgramWorkout,
  programWorkoutsListed,
} from './known-programs';
import { partialOrder } from './partial-order';
import { movedToPlace, placeAtEnd, placeOfReturn, withRowsBack } from './place-changes';
import {
  programExercisesBack,
  programExercisesDeleted,
  storedInPrograms,
} from './program-exercises';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';

// The workouts of a program, gone through in a circle (requirements 6.1).

/** «+ Тренировка»: an empty one at the end; the next one stays what it was. It has no inverse. */
export const applyAddProgramWorkout: Applier<typeof COMMAND_KIND.AddProgramWorkout> = (
  model,
  command,
) => {
  const { id, programId } = command.payload;
  const found = openProgram(model, programId);
  if (!found.ok) return found;
  if (model.rows(TABLE_NAME.ProgramWorkouts, [id]).length > 0) {
    return refuse(REFUSAL_REASON.ProgramWorkoutExists);
  }
  const position = placeAtEnd(model.getProgramWorkouts(programId));
  return applied([
    insertRow(TABLE_NAME.ProgramWorkouts, {
      ...command.payload,
      position,
      isNext: false,
      isDoneInRound: false,
    }),
  ]);
};

/**
 * The workouts of a program in a new order, one command per completed drag. «Следующая» stays with its workout.
 * The requirements give it no «Отменить», so it has no inverse.
 */
export const applyOrderProgramWorkouts: Applier<typeof COMMAND_KIND.OrderProgramWorkouts> = (
  model,
  command,
) => {
  const { programId, order } = command.payload;
  const found = openProgram(model, programId);
  if (!found.ok) return found;
  const workouts = model.getProgramWorkouts(programId);
  const ordered = order.flatMap((id) => workouts.find((row) => row.id === id) ?? []);
  if (ordered.length < order.length) return refuse(REFUSAL_REASON.ProgramWorkoutNotFound);
  return (
    partialOrder(order, workouts.length) ??
    applied(movedToPlace(ordered).map((row) => upsertRow(TABLE_NAME.ProgramWorkouts, row)))
  );
};

/** The name typed in the heading. The requirements give it no «Отменить», so it has no inverse. */
export const applyRenameProgramWorkout: Applier<typeof COMMAND_KIND.RenameProgramWorkout> = (
  model,
  { payload: { id, name } },
) => {
  const found = openProgramWorkout(model, id);
  return found.ok
    ? applied([upsertRow(TABLE_NAME.ProgramWorkouts, { ...found.workout, name })])
    : found;
};

/** «Сделать следующей»; its «Отменить» makes the one that was next so again. */
export const applyMakeProgramWorkoutNext: Applier<typeof COMMAND_KIND.MakeProgramWorkoutNext> = (
  model,
  { payload: { id } },
) => {
  const found = openProgramWorkout(model, id);
  if (!found.ok) return found;
  const next = nextWorkoutOf(found.workouts);
  if (next === null || next.id === id) return refuse(REFUSAL_REASON.ProgramWorkoutNext);
  return applied(programWorkoutsListed(found.workouts, id), {
    kind: COMMAND_KIND.MakeProgramWorkoutNext,
    payload: { id: next.id },
  });
};

/**
 * «Удалить тренировку»: with its exercises. The one behind «Следующая» is next once that one goes. The only
 * workout of a program stays.
 */
export const applyDeleteProgramWorkout: Applier<typeof COMMAND_KIND.DeleteProgramWorkout> = (
  model,
  { payload: { id } },
) => {
  const found = openProgramWorkout(model, id);
  if (!found.ok) return found;
  const { workout, workouts } = found;
  if (workouts.length === 1) return refuse(REFUSAL_REASON.ProgramWorkoutOnly);
  const next = workout.isNext ? workoutAfter(workouts, id) : nextWorkoutOf(workouts);
  const exercises = storedInPrograms(model, model.getProgramExercises([id]));
  const others = workouts.filter((row) => row.id !== id);
  return applied(
    [
      ...programExercisesDeleted(exercises),
      deleteRow(TABLE_NAME.ProgramWorkouts, id),
      ...programWorkoutsListed(others, next?.id ?? null),
    ],
    {
      kind: COMMAND_KIND.RestoreProgramWorkout,
      payload: restoreProgramWorkoutPayloadOf(
        workout,
        exercises,
        workout.isNext ? (next?.id ?? null) : null,
      ),
    },
  );
};

/**
 * The «Отменить» of the delete: its rows as they were, at its place, and next again if it was, unless another one
 * was made next since: that choice is the later one.
 */
export const applyRestoreProgramWorkout: Applier<typeof COMMAND_KIND.RestoreProgramWorkout> = (
  model,
  { payload: { exercises, nextId, ...workout } },
) => {
  const program = knownProgram(model, workout.programId);
  if (!program.ok) return program;
  if (model.rows(TABLE_NAME.ProgramWorkouts, [workout.id]).length > 0) {
    return refuse(REFUSAL_REASON.ProgramWorkoutExists);
  }
  const workouts = model.getProgramWorkouts(workout.programId);
  const now = nextWorkoutOf(workouts)?.id ?? null;
  const isNext = workout.isNext && now === nextId;
  const back = { ...workout, isNext, position: placeOfReturn(workout, workouts) };
  return applied([
    ...programWorkoutsListed(withRowsBack(workouts, [back]), isNext ? workout.id : now),
    insertRow(TABLE_NAME.ProgramWorkouts, back),
    ...programExercisesBack(model, exercises),
  ]);
};
