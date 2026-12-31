import type { ProgramWorkout } from '@setvik/shared/model';
import { nextWorkoutOf } from '@setvik/shared/program';
import { useCallback, useState } from 'react';

import { useToday } from '@/lib/i18n/use-today';

type ShownDay = {
  /** «Следующая» of the program. */
  readonly next: ProgramWorkout;
  /** The workout of the card: the one that was chosen, or that one. */
  readonly shown: ProgramWorkout;
  /** One stable function. */
  readonly choose: (id: string) => void;
  /** The day it is, for all that the card says of days. */
  readonly today: string;
};

/**
 * Which of the workouts of a program «Сегодня» offers (requirements 5.1). Another one than the next is chosen in memory
 * only: the card that asks is of one program and is gone while a workout runs, so the choice goes with it, and here
 * when the day has changed, when the workout is gone, and when it is the next one itself. Null: the program has none.
 */
export const useShownDay = (workouts: readonly ProgramWorkout[]): ShownDay | null => {
  const { today, readAgain } = useToday();
  const [chosen, setChosen] = useState<{ readonly id: string; readonly day: string } | null>(null);
  // The day of the tap: midnight may have passed since the last render.
  const choose = useCallback(
    (id: string) => {
      setChosen({ id, day: readAgain() });
    },
    [readAgain],
  );
  const next = nextWorkoutOf(workouts);
  const other =
    chosen?.day === today && chosen.id !== next?.id
      ? workouts.find(({ id }) => id === chosen.id)
      : undefined;
  // It does not come back with the workout it was of.
  if (chosen !== null && other === undefined) setChosen(null);
  if (next === null) return null;
  return { next, shown: other ?? next, choose, today };
};
