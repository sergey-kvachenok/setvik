import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { useContext, useState } from 'react';
import { View } from 'react-native';

import { OneAtATimeContext, OutlinedButton, takeFocusedField } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useWorkoutEnd } from '../hooks/use-workout-end';
import { selectCanFinish, selectTimeIfLeft } from '../lib/read-workout';
import { FinishButton } from './finish-button';
import { FinishSheet } from './finish-sheet';

type Props = {
  readonly workoutId: string;
  /** On the card of a paused workout, beside «Продолжить», and not under the exercises. */
  readonly isPaused?: boolean;
};

/** «Завершить тренировку» once a set is done, and until then «Отменить тренировку» (requirements 5.2). */
export const WorkoutEnd = ({ workoutId, isPaused = false }: Props) => {
  const t = useMessages();
  const { end } = useTheme().theme.layout.workout;
  const { stopChain, finish, cancel } = useWorkoutEnd(workoutId);
  // Of a paused workout the set that still runs is recorded too (requirements 5.8), and is enough.
  const leftSec = useAppStore((state) => (isPaused ? selectTimeIfLeft(state) : null));
  const canFinish = useAppStore(selectCanFinish) || leftSec !== null;
  const oneAtATime = useContext(OneAtATimeContext);
  const [isAsking, setAsking] = useState(false);
  return (
    <View style={{ paddingTop: isPaused ? 0 : end.top }}>
      {canFinish ? (
        <FinishButton
          isPaused={isPaused}
          onPress={() => {
            oneAtATime(() => {
              // The number being typed may be of a done set, and what is refused is there to correct. In a pause
              // nothing begins by itself, and nothing may be written.
              if (takeFocusedField() && (isPaused || stopChain())) setAsking(true);
            });
          }}
        />
      ) : (
        <OutlinedButton
          testID={WORKOUT_TEST_ID.Cancel}
          label={t(MESSAGE_KEY.WorkoutCancel)}
          onPress={() => {
            oneAtATime(() => {
              if (takeFocusedField()) cancel();
            });
          }}
        />
      )}
      {isAsking ? (
        // Its «Завершить» comes under the finger that opened it: a second fast tap answers nothing.
        <FinishSheet
          leftSec={leftSec}
          onCancel={() => {
            oneAtATime(() => {
              setAsking(false);
            });
          }}
          onFinish={() => {
            oneAtATime(() => {
              setAsking(false);
              finish({ isLeft: isPaused });
            });
          }}
        />
      ) : null}
    </View>
  );
};
