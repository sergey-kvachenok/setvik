import { FORGOTTEN_END } from '@setvik/shared/workout';
import { useState } from 'react';

import { selectRunningWorkout } from '@/lib/store/selectors';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';

import { useAnsweredEnd } from '../hooks/use-answered-end';
import { useWorkoutEnd } from '../hooks/use-workout-end';
import { selectCanFinishLeft, selectTimeIfLeft } from '../lib/read-workout';
import { FinishSheet } from './finish-sheet';

type Props = {
  /** What the notification asked about, and the end it offered, when that opened the screen. */
  readonly asked: string | undefined;
  readonly end: string | undefined;
};

/**
 * The end the notification offered (requirements 5.8), over «Сегодня»: «Завершить» opens the sheet of the finish, while
 * the question stands too, and «Отменить тренировку» cancels at once. It was offered before the last set was over by its
 * timer: with nothing to finish after all, «Завершить» shows only the card, and what was not offered is not done.
 */
export const AnsweredEnd = ({ asked, end }: Props) => {
  // Without a running workout nothing is asked, and neither of the two is called.
  const workoutId = useAppStore((state) => selectRunningWorkout(state)?.id ?? '');
  const { finish, cancel } = useWorkoutEnd(workoutId);
  const leftSec = useAppStore(selectTimeIfLeft);
  const [isAsking, setAsking] = useState(false);
  useAnsweredEnd(asked, () => {
    if (end === FORGOTTEN_END.Cancel) cancel();
    else if (readAppState(selectCanFinishLeft)) setAsking(true);
  });
  if (!isAsking) return null;
  return (
    <FinishSheet
      leftSec={leftSec}
      onCancel={() => {
        setAsking(false);
      }}
      onFinish={(writesLineup) => {
        finish({ isLeft: true, writesLineup });
      }}
    />
  );
};
