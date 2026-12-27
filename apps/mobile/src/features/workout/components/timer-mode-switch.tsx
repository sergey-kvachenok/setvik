import { MESSAGE_KEY } from '@tally/shared/i18n';
import { SET_TIMER_MODE, WORKOUT_TEST_ID, type WorkoutExercise } from '@tally/shared/model';

import { Switch } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useTimerMode } from '../hooks/use-timer-mode';

type Props = { readonly card: WorkoutExercise };

/** «По таймеру | До остановки» under the time of a set (requirements 5.4): of this workout only. */
export const TimerModeSwitch = ({ card }: Props) => {
  const t = useMessages();
  const choose = useTimerMode(card);
  const { layout, touch } = useTheme().theme;
  const { small } = layout.switch;
  // The zones of the − and + over it come into the gap.
  const top = layout.workout.timed.gap - (touch.actionDp - layout.stepper.button) / 2;
  return (
    <Switch
      testID={WORKOUT_TEST_ID.TimerMode}
      label={t(MESSAGE_KEY.SetTimer)}
      size="small"
      room={{ top, bottom: touch.minDp - small.height - top }}
      choices={[
        { value: SET_TIMER_MODE.Planned, label: t(MESSAGE_KEY.TimerPlanned) },
        { value: SET_TIMER_MODE.UntilStopped, label: t(MESSAGE_KEY.TimerUntilStopped) },
      ]}
      selected={card.timerMode}
      onChoose={choose}
    />
  );
};
