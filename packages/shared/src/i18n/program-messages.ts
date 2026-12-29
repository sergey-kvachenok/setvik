import type { MessageRef } from './format';
import { MESSAGE_KEY } from './keys';
import { PROGRAMS, WILL_BE_DELETED, WORKOUTS } from './plural';

// What the tab «Программа» says of the programs (requirements 6.1).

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
const workoutCountMessage = (count: number): MessageRef => ({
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

/** A line of the sheet: «4 тренировки программы удалятся». */
export const programDeleteMessage = (workouts: number): MessageRef => ({
  key: MESSAGE_KEY.ProgramDeleteWorkouts,
  params: {
    workouts: workoutCountMessage(workouts),
    willBeDeleted: { count: workouts, word: WILL_BE_DELETED },
  },
});
