import { PROGRAM_LEVEL, type ProgramLevel } from '../model/program-level';
import type { ReadyProgram } from '../model/ready-program';
import type { ProgramWith } from '../program/programs-with';
import type { MessageRef } from './format';
import { MESSAGE_KEY, type MessageKey } from './keys';
import { EXERCISES, PROGRAMS, SETS, TIMES, WILL_BE_DELETED, WORKOUTS } from './plural';

// What the tab «Программа» says of the programs (requirements 6.1), and the library of those with an exercise (4.7).

/** The name the app gives a new program: «Программа 3». */
export const programNumberMessage = (number: number): MessageRef => ({
  key: MESSAGE_KEY.ProgramNumber,
  params: { number },
});

/** The same of a new workout of a program: «Тренировка 5». */
export const programWorkoutNumberMessage = (number: number): MessageRef => ({
  key: MESSAGE_KEY.ProgramWorkoutNumber,
  params: { number },
});

/** «4 тренировки». */
export const workoutCountMessage = (count: number): MessageRef => ({
  key: MESSAGE_KEY.ProgramWorkoutCount,
  params: { count, workouts: { count, word: WORKOUTS } },
});

/** Under the name of the program: «4 тренировки по кругу · ещё 1 программа»; `others` are the other programs. */
export const programCircleMessage = (workouts: number, others: number): MessageRef => {
  const circle: MessageRef = {
    key: MESSAGE_KEY.ProgramCircle,
    params: { workouts: workoutCountMessage(workouts) },
  };
  if (others === 0) return circle;
  return {
    key: MESSAGE_KEY.ProgramCircleAndMore,
    params: { circle, count: others, programs: { count: others, word: PROGRAMS } },
  };
};

/** Under its name in «Мои программы»: «4 тренировки · активная». */
export const programRowMessage = (workouts: number, isActive: boolean): MessageRef => {
  const count = workoutCountMessage(workouts);
  return isActive ? { key: MESSAGE_KEY.ProgramRowActive, params: { workouts: count } } : count;
};

/** «Мой сплит» in quotes. */
export const programQuotedMessage = (program: string): MessageRef => ({
  key: MESSAGE_KEY.ProgramQuoted,
  params: { program },
});

/** Things in one line: «Жим ногами · Планка». */
export const listed = (these: readonly string[]): string => these.join(' · ');

const LEVEL_NAME: Readonly<Record<ProgramLevel, MessageKey>> = {
  [PROGRAM_LEVEL.Beginner]: MESSAGE_KEY.LevelBeginner,
  [PROGRAM_LEVEL.Intermediate]: MESSAGE_KEY.LevelIntermediate,
  [PROGRAM_LEVEL.Advanced]: MESSAGE_KEY.LevelAdvanced,
};
/** For whom a ready program is: «Новичок». */
export const levelMessage = (level: ProgramLevel): MessageRef => ({ key: LEVEL_NAME[level] });

/** How often a ready program is meant to be done: «3 раза в неделю», «2–3 раза в неделю». */
export const timesAWeekMessage = ({ min, max }: ReadyProgram['timesAWeek']): MessageRef => ({
  key: MESSAGE_KEY.TimesAWeek,
  params: {
    range: min === max ? max : `${String(min)}–${String(max)}`,
    times: { count: max, word: TIMES },
  },
});

/** What is in a workout: «5 упражнений: Приседания со штангой · Жим ногами · …»; without any, that it is empty. */
export const programWorkoutMessage = (names: readonly string[]): MessageRef => {
  const count = names.length;
  if (count === 0) return { key: MESSAGE_KEY.ProgramWorkoutEmpty };
  return {
    key: MESSAGE_KEY.ProgramWorkoutExercises,
    params: { count, exercises: { count, word: EXERCISES }, names: listed(names) },
  };
};

/** «14 подходов». */
export const setCountMessage = (count: number): MessageRef => ({
  key: MESSAGE_KEY.SetsCount,
  params: { count, sets: { count, word: SETS } },
});

/**
 * The sets that are planned of an exercise: how many, and what each of them is, as in «5 × 100×5»; sets that are not all
 * the same are only counted. Each of `sets` is written already.
 */
export const plannedSetsMessage = (sets: readonly string[]): MessageRef => {
  const count = sets.length;
  const [set = ''] = sets;
  return sets.every((one) => one === set)
    ? { key: MESSAGE_KEY.ProgramPlanSame, params: { count, set } }
    : setCountMessage(count);
};

/** The same and the rest after each: «5 × 100×5 · отдых 2:00»; `rest` is written already. */
export const programPlanMessage = (sets: readonly string[], rest: string): MessageRef => ({
  key: MESSAGE_KEY.ProgramPlan,
  params: { sets: plannedSetsMessage(sets), rest },
});

/** A line of the sheet: «4 тренировки программы удалятся». */
export const programDeleteMessage = (workouts: number): MessageRef => ({
  key: MESSAGE_KEY.ProgramDeleteWorkouts,
  params: {
    workouts: workoutCountMessage(workouts),
    willBeDeleted: { count: workouts, word: WILL_BE_DELETED },
  },
});

/**
 * A line of the sheet: which programs a deleted exercise leaves, each with its workouts (requirements 4.7); null: it is
 * in none.
 */
export const leavesProgramsMessage = (programs: readonly ProgramWith[]): MessageRef | null => {
  if (programs.length === 0) return null;
  const named = programs.map(({ name, workouts }) => ({
    key: MESSAGE_KEY.ProgramWithWorkouts,
    params: { program: name, workouts: workouts.join(', ') },
  }));
  const isOne = programs.length === 1;
  return {
    key: isOne ? MESSAGE_KEY.ExerciseDeleteProgram : MESSAGE_KEY.ExerciseDeletePrograms,
    params: { programs: named },
  };
};

/** What is said of an archived program, with the one that became active in its place; null: it was not the active one. */
export const programArchivedMessage = (name: string, active: string | null): MessageRef => {
  const archived = { key: MESSAGE_KEY.ToastArchived, params: { name } };
  return active === null
    ? archived
    : { key: MESSAGE_KEY.ToastProgramArchived, params: { archived, program: active } };
};

/** What is said of an archived exercise, with the programs it stays in; in no program, no word of them. */
export const exerciseArchivedMessage = (
  name: string,
  programs: readonly ProgramWith[],
): MessageRef => {
  const archived = { key: MESSAGE_KEY.ToastArchived, params: { name } };
  if (programs.length === 0) return archived;
  const named = programs.map((one) => programQuotedMessage(one.name));
  const isOne = programs.length === 1;
  return {
    key: isOne ? MESSAGE_KEY.ToastArchivedInProgram : MESSAGE_KEY.ToastArchivedInPrograms,
    params: { archived, programs: named },
  };
};
