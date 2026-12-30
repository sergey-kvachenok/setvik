import { COMMAND_KIND } from '@setvik/shared/commands';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { TAB, tabScreenTestId, WORKOUT_TEST_ID } from '@setvik/shared/model';
import { ScrollView, View } from 'react-native';

import { ICON, OneAtATimeContext, OutlinedButton, Screen, useOneAtATime } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { TAB_TITLE } from '@/lib/navigation/tab-titles';
import { useGesture } from '@/lib/store/use-gesture';
import { useTheme } from '@/lib/theme/use-theme';

import { goToWorkout } from '../hooks/go-to-workout';
import { usePausedSince } from '../hooks/use-paused-since';
import { useRunningWorkout } from '../hooks/use-running-workout';
import { AnsweredEnd } from './answered-end';
import { PausedCard } from './paused-card';
import { RunningCard } from './running-card';

type Props = {
  /** What the notification asked about, and the end it offered, when that opened the screen (requirements 5.8). */
  readonly asked?: string | undefined;
  readonly end?: string | undefined;
};

/** «Сегодня» without a program (requirements 5.1): the running workout, which may be paused, or a way to begin an empty one. */
export const TodayScreen = ({ asked, end }: Props) => {
  const t = useMessages();
  const { content, today } = useTheme().theme.layout;
  const workout = useRunningWorkout();
  const pausedSince = usePausedSince();
  const gesture = useGesture();
  // A second fast tap would begin another workout, or open the same screen twice.
  const oneAtATime = useOneAtATime();
  const start = () => {
    const isStarted = gesture({
      kind: COMMAND_KIND.StartWorkout,
      payload: (at) => ({ id: at.newId(), startedAt: at.now, localDay: at.today() }),
    });
    if (isStarted) goToWorkout();
  };
  return (
    <Screen testID={tabScreenTestId(TAB.Today)} title={t(TAB_TITLE[TAB.Today])}>
      <OneAtATimeContext value={oneAtATime}>
        <ScrollView contentContainerStyle={{ paddingBottom: content.bottom }}>
          <View
            style={{ gap: today.gap, paddingTop: content.top, paddingHorizontal: content.side }}
          >
            {workout === null ? (
              <OutlinedButton
                testID={WORKOUT_TEST_ID.Start}
                icon={ICON.Plus}
                label={t(MESSAGE_KEY.WorkoutEmpty)}
                onPress={() => {
                  oneAtATime(start);
                }}
              />
            ) : pausedSince !== null ? (
              <PausedCard workout={workout} since={pausedSince} />
            ) : (
              <RunningCard workout={workout} />
            )}
          </View>
        </ScrollView>
        <AnsweredEnd asked={asked} end={end} />
      </OneAtATimeContext>
    </Screen>
  );
};
