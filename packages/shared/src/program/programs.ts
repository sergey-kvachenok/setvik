import type { Program } from '../model/program';

// The list of the programs: the rules that the commands and the screen ask alike (requirements 6.1).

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
