import { begunMessage, MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';

import { ICON } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppRows } from '@/lib/store/use-app-store';

import { useCardName } from '../hooks/use-card';
import { progressOf, readSets } from '../lib/read-workout';
import { OtherExerciseNote } from './other-exercise-note';

type Props = { readonly id: string; readonly onOpen: (id: string) => void };

/** Before «Готово»: another exercise is begun and not finished, and the way to it (requirements 5.2). */
export const BegunReminder = ({ id, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const name = useCardName(id);
  const sets = useAppRows((state) => readSets(state, id));
  const open = t(MESSAGE_KEY.Open);
  return (
    <OtherExerciseNote
      testID={WORKOUT_TEST_ID.Begun}
      icon={ICON.History}
      text={format(begunMessage(name, progressOf(sets)))}
      actions={[
        {
          testID: WORKOUT_TEST_ID.OpenBegun,
          label: open,
          accessibilityLabel: `${open}: ${name}`,
          onPress: () => {
            onOpen(id);
          },
        },
      ]}
    />
  );
};
