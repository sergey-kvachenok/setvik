import { COMMAND_KIND } from '@tally/shared/commands';
import { MESSAGE_KEY } from '@tally/shared/i18n';

import { showDone } from '@/lib/store/show-message';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { goToRestored } from './go-to-workout';
import { forgetWorkoutUi } from './workout-ui-store';

/** The two ways a workout ends (requirements 5.2, 5.5), and what comes before the first. Its screen leaves by itself once it runs no more. */
export const useWorkoutEnd = (workoutId: string) => {
  const gesture = useGesture();
  /** «Завершить тренировку?» opens: nothing begins by itself any more until the next «Старт». */
  const stopChain = (): boolean => {
    const timer = readAppState(({ currentTimer }) => currentTimer);
    return (
      timer?.goesOn !== true ||
      gesture({ kind: COMMAND_KIND.StopTimerChain, payload: { setId: timer.setId } })
    );
  };
  /** `isLeft`: the user had left it, so it ended before (requirements 5.8). */
  const finish = ({ isLeft }: { readonly isLeft: boolean }) => {
    const isFinished = gesture({
      kind: COMMAND_KIND.FinishWorkout,
      payload: ({ now }) => ({ id: workoutId, finishedAt: now, isLeft }),
    });
    if (!isFinished) return;
    forgetWorkoutUi();
    showDone({ key: MESSAGE_KEY.ToastWorkoutSaved });
  };
  const cancel = () => {
    const isCancelled = gesture(
      { kind: COMMAND_KIND.CancelWorkout, payload: { id: workoutId } },
      { onUndone: goToRestored },
    );
    if (isCancelled) forgetWorkoutUi();
  };
  return { stopChain, finish, cancel };
};
