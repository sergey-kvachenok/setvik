import type { Program, ProgramWorkout } from '../model/program';

// The list of the programs, and the circle of the workouts of each: the rules that the commands and the screen ask alike (requirements 6.1).

/** The program «Сегодня» offers a workout of; null: there is none. */
export const activeProgramOf = (programs: readonly Program[]): Program | null =>
  programs.find(({ isActive }) => isActive) ?? null;

/**
 * The program that is active once the one of `id` is gone, of `programs` in their order: the first of the
 * others, when it was the active one. Null: it is the only program, so it does not go.
 */
export const activeWithout = (programs: readonly Program[], id: string): Program | null => {
  const others = programs.filter((program) => program.id !== id);
  return activeProgramOf(others) ?? others[0] ?? null;
};

/** «Следующая» of a program, of its workouts; null: they are of none. */
export const nextWorkoutOf = (workouts: readonly ProgramWorkout[]): ProgramWorkout | null =>
  workouts.find(({ isNext }) => isNext) ?? null;

/**
 * The workout behind the one of `id` in the circle of `workouts`, given in their order: after the last the first,
 * and the only one itself. Null: it is not among them.
 */
export const workoutAfter = (
  workouts: readonly ProgramWorkout[],
  id: string,
): ProgramWorkout | null => {
  const at = workouts.findIndex((workout) => workout.id === id);
  return at < 0 ? null : (workouts[(at + 1) % workouts.length] ?? null);
};
