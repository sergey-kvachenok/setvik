import { lockedBySetMessage, MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';

import { ICON } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';

import { useCardName } from '../hooks/use-card';
import { OtherExerciseNote } from './other-exercise-note';

type Props = {
  /** The exercise whose set runs. */
  readonly timedId: string;
  readonly onOpen: (id: string) => void;
};

/** In place of «Готово»: a set of another exercise runs, and the way to it (requirements 5.2). */
export const LockedNote = ({ timedId, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const name = useCardName(timedId);
  return (
    <OtherExerciseNote
      testID={WORKOUT_TEST_ID.Locked}
      icon={ICON.Lock}
      text={format(lockedBySetMessage(name))}
      actions={[
        {
          testID: WORKOUT_TEST_ID.ToTimer,
          label: t(MESSAGE_KEY.WorkoutToSet),
          onPress: () => {
            onOpen(timedId);
          },
        },
      ]}
      isInstead
    />
  );
};
