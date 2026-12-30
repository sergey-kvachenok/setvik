import { MESSAGE_KEY, setLockedMessage } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';

import { ICON } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';

import { OtherExerciseNote } from './other-exercise-note';

type Props = {
  /** Of the set that runs, from 1. */
  readonly number: number;
  readonly onOpen: () => void;
};

/** In place of «Готово»: another set of the same exercise runs, and the way to it (requirements 5.2). */
export const LockedSetNote = ({ number, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  return (
    <OtherExerciseNote
      testID={WORKOUT_TEST_ID.Locked}
      icon={ICON.Lock}
      text={format(setLockedMessage(number))}
      actions={[
        {
          testID: WORKOUT_TEST_ID.ToTimer,
          label: t(MESSAGE_KEY.WorkoutToSet),
          onPress: onOpen,
        },
      ]}
      isInstead
    />
  );
};
