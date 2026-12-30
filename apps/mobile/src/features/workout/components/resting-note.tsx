import { lockedMessage, MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutExercise } from '@setvik/shared/model';

import { ICON } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';

import { useCardName } from '../hooks/use-card';
import { useRestGestures } from '../hooks/use-rest-gestures';
import { selectIsTimedInSuperset } from '../lib/read-workout';
import { OtherExerciseNote } from './other-exercise-note';

type Props = {
  /** The exercise that waits. */
  readonly card: Pick<WorkoutExercise, 'id' | 'workoutId'>;
  /** The one that rests, and the set its rest follows. */
  readonly restingId: string;
  readonly setId: string;
  readonly onOpen: (id: string) => void;
};

/** In place of «Готово»: another exercise rests; the user leaves that rest for this one, or goes to it (requirements 5.2). */
export const RestingNote = ({ card, restingId, setId, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const name = useCardName(restingId);
  const isAfterRound = useAppStore(selectIsTimedInSuperset);
  const { leaveFor } = useRestGestures(setId);
  return (
    <OtherExerciseNote
      testID={WORKOUT_TEST_ID.Locked}
      icon={ICON.Lock}
      text={format(lockedMessage(name, isAfterRound))}
      actions={[
        {
          testID: WORKOUT_TEST_ID.TakeExercise,
          label: t(MESSAGE_KEY.WorkoutToThisExercise),
          onPress: () => {
            leaveFor(card);
          },
        },
        {
          testID: WORKOUT_TEST_ID.ToTimer,
          label: t(MESSAGE_KEY.WorkoutToRest),
          onPress: () => {
            onOpen(restingId);
          },
        },
      ]}
      isInstead
    />
  );
};
