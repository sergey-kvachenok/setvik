import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { appliedInPast, pastWorkoutOf } from './past-of';
import { refuse } from './row-change-builders';
import { hasOwnExercises, workoutBack, workoutDeleted } from './whole-workout';

// «Удалить тренировку» of the history (requirements 7.1). Neither is an action of the workout that runs beside it
// (decisions/commands.md, "The last action is written in one place"), and neither moves the circle of a program.

/** The workout with its cards and their sets. One that runs is finished or cancelled instead. */
export const applyDeleteWorkout: Applier<typeof COMMAND_KIND.DeleteWorkout> = (model, command) => {
  const found = pastWorkoutOf(model, command.payload.id);
  return found.ok ? workoutDeleted(model, found.workout) : found;
};

/** Its «Отменить»: the same rows are in the history again, whether another workout runs or not. */
export const applyRestoreDeletedWorkout: Applier<typeof COMMAND_KIND.RestoreDeletedWorkout> = (
  model,
  command,
) => {
  const { cards, ...workout } = command.payload;
  if (model.getWorkout(workout.id) !== null) return refuse(REFUSAL_REASON.WorkoutExists);
  if (!hasOwnExercises(model, cards)) return refuse(REFUSAL_REASON.ExerciseNotFound);
  return appliedInPast(workoutBack(workout, cards));
};
