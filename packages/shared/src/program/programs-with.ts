import { inPlaceOrder } from '../exercise/place-order';
import type { Program, ProgramExercise, ProgramWorkout } from '../model/program';

/** A program an exercise stands in: its name, and those of its workouts with the exercise. */
export type ProgramWith = { readonly name: string; readonly workouts: readonly string[] };

/** The programs that `places` of one exercise are in, each once, all in their order (requirements 4.7). */
export const programsWith = (
  places: readonly Pick<ProgramExercise, 'programWorkoutId'>[],
  workouts: readonly ProgramWorkout[],
  programs: readonly Program[],
): readonly ProgramWith[] => {
  const ids = new Set(places.map(({ programWorkoutId }) => programWorkoutId));
  const inThem = workouts.filter(({ id }) => ids.has(id)).sort(inPlaceOrder);
  return [...programs].sort(inPlaceOrder).flatMap(({ id, name }) => {
    const names = inThem.filter(({ programId }) => programId === id).map((one) => one.name);
    return names.length === 0 ? [] : [{ name, workouts: names }];
  });
};
