import { TABLE_NAME } from '../../model/row-change-tables';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { knownProgram } from './known-programs';
import { partialOrder } from './partial-order';
import { movedToPlace, placeAtEnd } from './place-changes';
import { applied, insertRow, refuse, upsertRow } from './row-change-builders';

// The workouts of a program, gone through in a circle (requirements 6.1).

/** «+ Тренировка»: an empty one at the end; the next one stays what it was. It has no inverse. */
export const applyAddProgramWorkout: Applier<typeof COMMAND_KIND.AddProgramWorkout> = (
  model,
  command,
) => {
  const { id, programId } = command.payload;
  const found = knownProgram(model, programId);
  if (!found.ok) return found;
  if (model.rows(TABLE_NAME.ProgramWorkouts, [id]).length > 0) {
    return refuse(REFUSAL_REASON.ProgramWorkoutExists);
  }
  const position = placeAtEnd(model.getProgramWorkouts(programId));
  return applied([
    insertRow(TABLE_NAME.ProgramWorkouts, { ...command.payload, position, isNext: false }),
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
  const found = knownProgram(model, programId);
  if (!found.ok) return found;
  const workouts = model.getProgramWorkouts(programId);
  const ordered = order.flatMap((id) => workouts.find((row) => row.id === id) ?? []);
  if (ordered.length < order.length) return refuse(REFUSAL_REASON.ProgramWorkoutNotFound);
  return (
    partialOrder(order, workouts.length) ??
    applied(movedToPlace(ordered).map((row) => upsertRow(TABLE_NAME.ProgramWorkouts, row)))
  );
};
