import { lockedBySetMessage, lockedMessage, MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';

import { ICON } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';

import { useCardName } from '../hooks/use-card';
import { selectIsTimedInSuperset } from '../lib/read-workout';
import { OtherExerciseNote } from './other-exercise-note';

type Props = {
  /** The exercise whose timer runs. */
  readonly timedId: string;
  /** It is the timer of its set, not of its rest. */
  readonly isSet: boolean;
  readonly onOpen: (id: string) => void;
};

/** In place of «Готово»: the timer of another exercise runs, and the way to it (requirements 5.2). */
export const LockedNote = ({ timedId, isSet, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const name = useCardName(timedId);
  const isInSuperset = useAppStore(selectIsTimedInSuperset);
  return (
    <OtherExerciseNote
      testID={WORKOUT_TEST_ID.Locked}
      icon={ICON.Lock}
      text={format(isSet ? lockedBySetMessage(name) : lockedMessage(name, isInSuperset))}
      action={{
        testID: WORKOUT_TEST_ID.ToTimer,
        label: t(isSet ? MESSAGE_KEY.WorkoutToSet : MESSAGE_KEY.WorkoutToRest),
        onPress: () => {
          onOpen(timedId);
        },
      }}
      isInstead
    />
  );
};
