import { isRunning, WORKOUT_STATE, workoutSchema } from '../../model/workout';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { applied, refuse } from './row-change-builders';
import { hasOwnExercises, wholeWorkout, workoutBack } from './whole-workout';

// «Удалить тренировку» of the history (requirements 7.1). Neither is an action of the workout that runs beside it
// (decisions/commands.md, "The last action is written in one place"), and neither moves the circle of a program.

/** The workout with its cards and their sets. One that runs is finished or cancelled instead. */
export const applyDeleteWorkout: Applier<typeof COMMAND_KIND.DeleteWorkout> = (model, command) => {
  const { id } = command.payload;
  const workout = model.getWorkout(id);
  if (workout === null) return refuse(REFUSAL_REASON.WorkoutNotFound);
  if (isRunning(workout)) return refuse(REFUSAL_REASON.WorkoutRuns);
  const { gone, cards } = wholeWorkout(model, id);
  const inverse = {
    kind: COMMAND_KIND.RestoreDeletedWorkout,
    payload: { ...workoutSchema.parse(workout), state: WORKOUT_STATE.Finished, cards: [...cards] },
  };
  return { ...applied(gone, inverse), actionAt: null };
};

/** Its «Отменить»: the same rows are in the history again, whether another workout runs or not. */
export const applyRestoreDeletedWorkout: Applier<typeof COMMAND_KIND.RestoreDeletedWorkout> = (
  model,
  command,
) => {
  const { cards, ...workout } = command.payload;
  if (model.getWorkout(workout.id) !== null) return refuse(REFUSAL_REASON.WorkoutExists);
  if (!hasOwnExercises(model, cards)) return refuse(REFUSAL_REASON.ExerciseNotFound);
  return { ...applied(workoutBack(workout, cards)), actionAt: null };
};
