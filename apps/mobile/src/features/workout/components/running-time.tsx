import { MESSAGE_KEY, runningSetMessage } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import type { TimedRun } from '@tally/shared/workout';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { FittedNumber, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';

import { useNow } from '../hooks/use-now';
import { runView } from '../lib/run-view';

type Props = {
  readonly run: TimedRun;
  readonly number: number;
  /** How many sets the exercise has. */
  readonly count: number;
  /** Between the two. */
  readonly children?: ReactNode;
};

/** What a second changes in a set that runs: «Приготовьтесь» or «Подход 2 из 3», and the time. */
export const RunningTime = ({ run, number, count, children }: Props) => {
  useRenderProbe('RunningTime');
  const t = useMessages();
  const format = useFormatMessage();
  const { isPreparing, isOver, time } = runView(run, useNow(run.startsAt));
  const name = isPreparing
    ? t(MESSAGE_KEY.TimerGetReady)
    : format(runningSetMessage(number, count));
  const left = format({
    key: isOver ? MESSAGE_KEY.WorkoutRestPast : MESSAGE_KEY.WorkoutRestLeft,
    params: { time },
  });
  return (
    <>
      <UiText size="caption" weight="bold" tone="textSecondary">
        {name}
      </UiText>
      {children}
      {/* No live region: TalkBack reads the time when it is asked, not at each second. */}
      <View
        testID={WORKOUT_TEST_ID.RunningTime}
        accessible
        accessibilityLabel={isPreparing ? `${name}: ${time}` : left}
        style={{ alignSelf: 'stretch' }}
      >
        <FittedNumber
          text={isOver ? `+${time}` : time}
          tone={isOver ? 'warning' : 'text'}
          size="timer"
          weight="numbers"
        />
      </View>
    </>
  );
};
