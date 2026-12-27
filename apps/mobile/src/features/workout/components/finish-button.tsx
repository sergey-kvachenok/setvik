import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';

import { OutlinedButton, PrimaryButton } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

type Props = {
  /** Beside «Продолжить» of a paused workout, the main action there. */
  readonly isBeside: boolean;
  readonly onPress: () => void;
};

/** «Завершить тренировку» under the exercises, and «Завершить» on the card of a paused workout. */
export const FinishButton = ({ isBeside, onPress }: Props) => {
  const t = useMessages();
  const testID = WORKOUT_TEST_ID.Finish;
  return isBeside ? (
    <OutlinedButton testID={testID} label={t(MESSAGE_KEY.Finish)} onPress={onPress} />
  ) : (
    <PrimaryButton testID={testID} label={t(MESSAGE_KEY.WorkoutFinish)} onPress={onPress} />
  );
};
