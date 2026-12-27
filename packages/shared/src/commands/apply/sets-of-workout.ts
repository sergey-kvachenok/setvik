import type { WorkoutSet } from '../../model/workout';
import type { ReadModel } from './read-model';

/** The sets of every card of a workout. */
export const setsOfWorkout = (model: ReadModel, workoutId: string): readonly WorkoutSet[] =>
  model.getWorkoutSets(model.getWorkoutExercises(workoutId).map(({ id }) => id));
