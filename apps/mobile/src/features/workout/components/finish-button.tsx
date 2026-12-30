import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';

import { OutlinedButton, PrimaryButton } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

type Props = {
  /** Of a paused workout: it is beside «Продолжить», the main action there. */
  readonly isPaused: boolean;
  readonly onPress: () => void;
};

/** «Завершить тренировку» under the exercises, and «Завершить» on the card of a paused workout. */
export const FinishButton = ({ isPaused, onPress }: Props) => {
  const t = useMessages();
  const testID = WORKOUT_TEST_ID.Finish;
  return isPaused ? (
    <OutlinedButton testID={testID} label={t(MESSAGE_KEY.Finish)} onPress={onPress} />
  ) : (
    <PrimaryButton testID={testID} label={t(MESSAGE_KEY.WorkoutFinish)} onPress={onPress} />
  );
};
