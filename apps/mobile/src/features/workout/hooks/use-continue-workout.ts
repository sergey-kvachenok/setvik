import { COMMAND_KIND } from '@setvik/shared/commands';

import { useGesture } from '@/lib/store/use-gesture';

import { goToWorkout } from './go-to-workout';

/**
 * «Продолжить» of «Сегодня», on either card: the workout goes on, which answers the question while it stands
 * (requirements 5.8) and changes nothing otherwise, and its screen opens.
 */
export const useContinueWorkout = (workoutId: string): (() => void) => {
  const gesture = useGesture();
  return () => {
    const goesOn = gesture({
      kind: COMMAND_KIND.ResumeWorkout,
      payload: ({ now }) => ({ id: workoutId, resumedAt: now }),
    });
    if (goesOn) goToWorkout();
  };
};
