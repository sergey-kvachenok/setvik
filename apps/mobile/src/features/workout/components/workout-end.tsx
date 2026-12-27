import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { useContext, useState } from 'react';
import { View } from 'react-native';

import { OneAtATimeContext, OutlinedButton, takeFocusedField } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useWorkoutEnd } from '../hooks/use-workout-end';
import { selectCanFinish } from '../lib/read-workout';
import { FinishButton } from './finish-button';
import { FinishSheet } from './finish-sheet';

type Props = {
  readonly workoutId: string;
  /** Beside «Продолжить» on the card of a paused workout, not under the exercises. */
  readonly isBeside?: boolean;
};

/** «Завершить тренировку» once a set is done, and until then «Отменить тренировку» (requirements 5.2). */
export const WorkoutEnd = ({ workoutId, isBeside = false }: Props) => {
  const t = useMessages();
  const { end } = useTheme().theme.layout.workout;
  const { stopChain, finish, cancel } = useWorkoutEnd(workoutId);
  const canFinish = useAppStore(selectCanFinish);
  const oneAtATime = useContext(OneAtATimeContext);
  const [isAsking, setAsking] = useState(false);
  return (
    <View style={{ paddingTop: isBeside ? 0 : end.top }}>
      {canFinish ? (
        <FinishButton
          isBeside={isBeside}
          onPress={() => {
            oneAtATime(() => {
              // The number being typed may be of a done set, and what is refused is there to correct.
              if (takeFocusedField() && stopChain()) setAsking(true);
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
          onCancel={() => {
            oneAtATime(() => {
              setAsking(false);
            });
          }}
          onFinish={() => {
            oneAtATime(() => {
              setAsking(false);
              finish();
            });
          }}
        />
      ) : null}
    </View>
  );
};
