import { useState } from 'react';

import { selectRunningWorkout } from '@/lib/store/selectors';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';

import { useAnsweredEnd } from '../hooks/use-answered-end';
import { useWorkoutEnd } from '../hooks/use-workout-end';
import { selectCanFinish, selectTimeIfLeft } from '../lib/read-workout';
import { FinishSheet } from './finish-sheet';

type Props = {
  /** What the notification asked about, when its «Завершить» opened the screen. */
  readonly asked: string | undefined;
};

/**
 * «Завершить» of the notification (requirements 5.8), over «Сегодня»: the sheet of the finish, while the question
 * stands too, or without a set to record «Отменить тренировку» at once.
 */
export const AnsweredEnd = ({ asked }: Props) => {
  // Without a running workout nothing is asked, and neither of the two is called.
  const workoutId = useAppStore((state) => selectRunningWorkout(state)?.id ?? '');
  const { finish, cancel } = useWorkoutEnd(workoutId);
  const leftSec = useAppStore(selectTimeIfLeft);
  const [isAsking, setAsking] = useState(false);
  useAnsweredEnd(asked, () => {
    // The set that still runs is recorded too, and is enough.
    const canFinish = readAppState(
      (state) => selectCanFinish(state) || selectTimeIfLeft(state) !== null,
    );
    if (canFinish) setAsking(true);
    else cancel();
  });
  if (!isAsking) return null;
  return (
    <FinishSheet
      leftSec={leftSec}
      onCancel={() => {
        setAsking(false);
      }}
      onFinish={() => {
        setAsking(false);
        finish({ isLeft: true });
      }}
    />
  );
};
