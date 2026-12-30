import { COMMAND_KIND, type ImplementedKind } from '@setvik/shared/commands';

import type { DispatchInput } from '@/lib/store/dispatch-types';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { goToRestored } from './go-to-workout';
import { forgetWorkoutUi, readWorkoutUi, restoreWorkoutUi } from './workout-ui-store';

/** The two ways a workout ends (requirements 5.2, 5.5), each with «Отменить», and what comes before the first. Its screen leaves by itself once it runs no more. */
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
  /** Either end; its «Отменить» brings back what was open too. */
  const end = <K extends ImplementedKind>(input: DispatchInput<K>) => {
    const ui = readWorkoutUi();
    const onUndone = () => {
      restoreWorkoutUi(ui);
      goToRestored();
    };
    if (gesture(input, { onUndone })) forgetWorkoutUi();
  };
  /** `isLeft`: the user had left it, so it ended before (requirements 5.8). */
  const finish = ({ isLeft }: { readonly isLeft: boolean }) => {
    end({
      kind: COMMAND_KIND.FinishWorkout,
      payload: ({ now }) => ({ id: workoutId, finishedAt: now, isLeft }),
    });
  };
  const cancel = () => {
    end({ kind: COMMAND_KIND.CancelWorkout, payload: { id: workoutId } });
  };
  return { stopChain, finish, cancel };
};
