import { lockedMessage, MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';

import { ICON } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';

import { useCardName } from '../hooks/use-card';
import { OtherExerciseNote } from './other-exercise-note';

type Props = { readonly restingId: string; readonly onOpen: (id: string) => void };

/** In place of «Готово»: the rest of another exercise runs, and the way to it (requirements 5.2). */
export const LockedNote = ({ restingId, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const name = useCardName(restingId);
  return (
    <OtherExerciseNote
      testID={WORKOUT_TEST_ID.Locked}
      icon={ICON.Lock}
      text={format(lockedMessage(name))}
      action={{
        testID: WORKOUT_TEST_ID.ToRest,
        label: t(MESSAGE_KEY.WorkoutToRest),
        onPress: () => {
          onOpen(restingId);
        },
      }}
      isInstead
    />
  );
};
