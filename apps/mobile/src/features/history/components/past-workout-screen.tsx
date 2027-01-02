import {
  dayAndWeekdayMessage,
  listed,
  MESSAGE_KEY,
  minutesMessage,
  ofProgramMessage,
} from '@setvik/shared/i18n';
import { APP_ROUTES, HISTORY_TEST_ID, TAB, type Workout } from '@setvik/shared/model';
import { durationMinutesOf } from '@setvik/shared/workout';
import { type ComponentRef, useRef } from 'react';
import type { View } from 'react-native';

import {
  FormScroll,
  ICON,
  LeaveScreen,
  OneAtATimeContext,
  OutlinedButton,
  Screen,
  UiText,
  useOneAtATime,
  useReveal,
} from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useToday } from '@/lib/i18n/use-today';
import { useWorkoutName } from '@/lib/i18n/use-workout-name';
import { useBackTo } from '@/lib/navigation/use-back-to';
import type { PastWorkout } from '@/lib/store/past-workouts';
import { useTheme } from '@/lib/theme/use-theme';

import { usePastGestures } from '../hooks/use-past-gestures';
import { usePastWorkout } from '../hooks/use-past-workout';
import { NotRead } from './not-read';
import { PastExercise } from './past-exercise';

const HISTORY = APP_ROUTES.tab(TAB.Progress);

/** «7 дек, пн · 51 мин · программа «Мой сплит»», without minutes when they are not known; and what a tap does here. */
const When = ({ workout }: { readonly workout: Workout }) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { today } = useToday();
  const { side } = useTheme().theme.layout.history.when;
  const minutes = durationMinutesOf(workout);
  const { programName } = workout;
  const when = listed([
    format(dayAndWeekdayMessage(workout.localDay, today)),
    ...(minutes === null ? [] : [format(minutesMessage(minutes))]),
    ...(programName === null ? [] : [format(ofProgramMessage(programName))]),
  ]);
  return (
    <UiText
      testID={HISTORY_TEST_ID.When}
      size="caption"
      tone="textSecondary"
      style={{ paddingHorizontal: side }}
    >
      {`${when}. ${t(MESSAGE_KEY.HistoryCorrect)}`}
    </UiText>
  );
};

type OpenedProps = PastWorkout & {
  /** It is deleted, and the screen is leaving. */
  readonly isGone: boolean;
};

const Opened = ({ workout, cards, isGone }: OpenedProps) => {
  const t = useMessages();
  const gestures = usePastGestures(workout.id, isGone);
  const frame = useRef<ComponentRef<typeof View>>(null);
  useReveal(gestures.open?.setId ?? null, frame);
  return (
    <>
      <When workout={workout} />
      {cards.map(({ card, sets }, place) => (
        <PastExercise
          key={card.id}
          place={place}
          card={card}
          sets={sets}
          gestures={gestures}
          frame={frame}
        />
      ))}
      <OutlinedButton
        testID={HISTORY_TEST_ID.Delete}
        icon={ICON.Trash}
        tone="warning"
        label={t(MESSAGE_KEY.ProgramWorkoutDelete)}
        onPress={gestures.removeWorkout}
      />
    </>
  );
};

/**
 * A workout of the history as it was recorded, to be corrected (requirements 7.1), over «История»; back there once it is
 * deleted, or when there is no such workout.
 */
export const PastWorkoutScreen = ({ id }: { readonly id: string }) => {
  const t = useMessages();
  const nameOf = useWorkoutName();
  const { content, history } = useTheme().theme.layout;
  const goBack = useBackTo(HISTORY);
  const oneAtATime = useOneAtATime();
  const { past, isGone } = usePastWorkout(id);
  if (isGone && past === null) return <LeaveScreen onLeave={goBack} />;
  return (
    <OneAtATimeContext value={oneAtATime}>
      <Screen
        testID={HISTORY_TEST_ID.PastScreen}
        title={nameOf(past?.workout.programWorkoutName ?? null)}
        back={{ label: t(MESSAGE_KEY.Back), onPress: goBack }}
      >
        <FormScroll
          contentContainerStyle={{
            gap: history.gap,
            paddingTop: content.top,
            paddingHorizontal: content.side,
            paddingBottom: content.bottom,
          }}
        >
          {past === null ? <NotRead /> : <Opened {...past} isGone={isGone} />}
        </FormScroll>
        {isGone ? <LeaveScreen onLeave={goBack} isInside /> : null}
      </Screen>
    </OneAtATimeContext>
  );
};
