import {
  isActiveProgram,
  isArchivedProgram,
  type Program,
  type ProgramWorkout,
} from '../model/program';

// The list of the programs, and the circle of the workouts of each: the rules that the commands and the screen ask alike (requirements 6.1).

/** The program «Сегодня» offers a workout of; null: there is none. */
export const activeProgramOf = (programs: readonly Program[]): Program | null =>
  programs.find(isActiveProgram) ?? null;

/** The programs that the user sees and chooses from (requirements 6.1), as they stand in `programs`. */
export const programsOutsideArchive = (programs: readonly Program[]): readonly Program[] =>
  programs.filter((program) => !isArchivedProgram(program));

/**
 * The program that is active once the one of `id` is gone or in the archive, of `programs` in their order: when it was the
 * active one, the one of `beforeId`, which was active before it, or else the first of the others. One of the archive never
 * is. Null: there is no other outside it.
 */
export const activeWithout = (
  programs: readonly Program[],
  id: string,
  beforeId: string | null = null,
): Program | null => {
  const others = programsOutsideArchive(programs).filter((program) => program.id !== id);
  const before = others.find((program) => program.id === beforeId);
  return activeProgramOf(others) ?? before ?? others[0] ?? null;
};

/**
 * What `program` leaves when it goes from the list, to the archive or for good: the one that is `active` then, and the one
 * that takes its place as the active one, null when it was not active and the active one stays. Null: it is the only one
 * outside the archive, and does not go.
 */
export const activeOnceGone = (
  programs: readonly Program[],
  program: Program,
): { readonly active: Program; readonly inItsPlace: Program | null } | null => {
  const active = activeWithout(programs, program.id);
  return active === null ? null : { active, inItsPlace: isActiveProgram(program) ? active : null };
};

/** «Следующая» of a program, of its workouts; null: they are of none. */
export const nextWorkoutOf = (workouts: readonly ProgramWorkout[]): ProgramWorkout | null =>
  workouts.find(({ isNext }) => isNext) ?? null;

/** Which of the workouts of a program were done in the round that goes on. */
export const doneInRound = (workouts: readonly ProgramWorkout[]): readonly string[] =>
  workouts.flatMap(({ id, isDoneInRound }) => (isDoneInRound ? [id] : []));

/** What a workout of a program is in the round that goes on (requirements 5.1). */
export const ROUND_PLACE = {
  Done: 'done',
  /** It stands before «Следующая», and was not done. */
  PassedOver: 'passed_over',
  Next: 'next',
  Ahead: 'ahead',
} as const;
export type RoundPlace = (typeof ROUND_PLACE)[keyof typeof ROUND_PLACE];

/** What each of the workouts of a program, in their order, is in the round. */
export const roundPlacesOf = (workouts: readonly ProgramWorkout[]): readonly RoundPlace[] => {
  const next = workouts.findIndex(({ isNext }) => isNext);
  return workouts.map(({ isDoneInRound }, at) => {
    if (isDoneInRound) return ROUND_PLACE.Done;
    if (at === next) return ROUND_PLACE.Next;
    return at < next ? ROUND_PLACE.PassedOver : ROUND_PLACE.Ahead;
  });
};

/**
 * The circle of `workouts`, given in their order, once the one of `doneId` is done: the one behind it is next, whatever
 * was, and it is done in the round. The round is over when that comes to the first one, and the new one starts with
 * none done. Null: it is not among them.
 */
export const circleOnceDone = (
  workouts: readonly ProgramWorkout[],
  doneId: string,
): { readonly nextId: string; readonly doneIds: readonly string[] } | null => {
  const next = workoutAfter(workouts, doneId);
  if (next === null) return null;
  const isNewRound = next.id === workouts[0]?.id;
  return { nextId: next.id, doneIds: isNewRound ? [] : [...doneInRound(workouts), doneId] };
};

/**
 * The circle once the workout of `id`, which was done last, runs again: it is «Следующая» again and not done. Null: nothing
 * moves, for «Следующая» is no more where that one brought it (circleOnceDone), or it is not among `workouts`.
 */
export const circleOnceReopened = (
  workouts: readonly ProgramWorkout[],
  id: string,
): { readonly nextId: string; readonly doneIds: readonly string[] } | null => {
  const behind = workoutAfter(workouts, id);
  return behind === null || behind.id !== nextWorkoutOf(workouts)?.id
    ? null
    : { nextId: id, doneIds: doneInRound(workouts).filter((doneId) => doneId !== id) };
};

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
