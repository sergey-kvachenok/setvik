import { finishDoneMessage, finishLeftMessage, MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';

import { ConfirmSheet, ICON } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';

import { readWorkoutProgress } from '../lib/read-workout';

type Props = {
  readonly onCancel: () => void;
  readonly onFinish: () => void;
};

/** What will happen to the workout, as it is now: a set may end by its timer under the sheet (requirements 5.5). */
export const FinishSheet = ({ onCancel, onFinish }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const done = useAppStore((state) => readWorkoutProgress(state).done);
  const count = useAppStore((state) => readWorkoutProgress(state).count);
  const left = finishLeftMessage({ done, count });
  return (
    <ConfirmSheet
      testID={WORKOUT_TEST_ID.FinishSheet}
      title={t(MESSAGE_KEY.WorkoutFinishTitle)}
      lines={[
        { icon: ICON.Check, text: format(finishDoneMessage({ done, count })) },
        ...(left === null ? [] : [{ icon: ICON.Close, text: format(left) }]),
        { icon: ICON.History, text: t(MESSAGE_KEY.WorkoutFinishHistory) },
      ]}
      cancelLabel={t(MESSAGE_KEY.Cancel)}
      onCancel={onCancel}
      action={{ label: t(MESSAGE_KEY.Finish), onPress: onFinish }}
    />
  );
};
