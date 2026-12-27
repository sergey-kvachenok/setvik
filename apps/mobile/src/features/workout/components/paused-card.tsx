import { COMMAND_KIND } from '@tally/shared/commands';
import { MESSAGE_KEY, pausedSinceMessage } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { runningSecondsOf } from '@tally/shared/workout';
import { useContext } from 'react';

import { OneAtATimeContext, PrimaryButton, TileCard, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTimeOfDay } from '@/lib/i18n/use-time-of-day';
import { formatRunningTime } from '@/lib/number-entry/minutes-seconds';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { goToWorkout } from '../hooks/go-to-workout';
import type { ShownWorkout } from '../hooks/use-running-workout';
import { WorkoutEnd } from './workout-end';

type Props = { readonly workout: ShownWorkout };

/** «На паузе» on «Сегодня» (requirements 5.8), in place of the running card: its time stands at the last action. */
export const PausedCard = ({ workout }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const gesture = useGesture();
  const oneAtATime = useContext(OneAtATimeContext);
  const since =
    useAppStore((state) => selectRunningWorkout(state)?.lastActionAt) ?? workout.startedAt;
  const paused = t(MESSAGE_KEY.WorkoutPaused);
  const name = t(MESSAGE_KEY.WorkoutUntitled);
  const time = formatRunningTime(runningSecondsOf(workout, Date.parse(since)));
  const sinceText = format(pausedSinceMessage(useTimeOfDay(since)));
  const resume = () => {
    const isResumed = gesture({
      kind: COMMAND_KIND.ResumeWorkout,
      payload: ({ now }) => ({ id: workout.id, resumedAt: now }),
    });
    if (isResumed) goToWorkout();
  };
  return (
    <TileCard
      testID={WORKOUT_TEST_ID.Paused}
      accessibilityLabel={`${paused}. ${name}. ${time}, ${sinceText}`}
      actions={
        <>
          <PrimaryButton
            testID={WORKOUT_TEST_ID.Resume}
            label={t(MESSAGE_KEY.Continue)}
            onPress={() => {
              oneAtATime(resume);
            }}
          />
          <WorkoutEnd workoutId={workout.id} isBeside />
        </>
      }
    >
      <UiText size="caption" weight="bold" tone="textSecondary">
        {paused}
      </UiText>
      <UiText size="running" weight="heading">
        {name}
      </UiText>
      <UiText testID={WORKOUT_TEST_ID.Clock} weight="heading" tone="textSecondary">
        {time}
      </UiText>
      <UiText size="caption" tone="textSecondary">
        {sinceText}
      </UiText>
    </TileCard>
  );
};
