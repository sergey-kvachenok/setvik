import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { APP_ROUTES, TAB, WORKOUT_TEST_ID } from '@setvik/shared/model';

import { FormScroll, LeaveScreen, OneAtATimeContext, Screen, useOneAtATime } from '@/components/ui';
import { useListSheets } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';
import { useBackTo } from '@/lib/navigation/use-back-to';
import { useGuardOnReturn } from '@/lib/navigation/use-guard-on-return';
import { selectIsRead } from '@/lib/store/selectors';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { usePausedSince } from '../hooks/use-paused-since';
import { readPartners } from '../hooks/use-partners';
import { useRunningWorkout } from '../hooks/use-running-workout';
import { useWorkoutName } from '../hooks/use-workout-name';
import { AddCard } from './add-card';
import { ExerciseMenu } from './exercise-menu';
import { RestBar } from './rest-bar';
import { SupersetWith } from './superset-with';
import { WorkoutClock } from './workout-clock';
import { WorkoutEnd } from './workout-end';
import { WorkoutFeed } from './workout-feed';

const TODAY = APP_ROUTES.tab(TAB.Today);
const hasPartners = (cardId: string): boolean =>
  readAppState((state) => readPartners(state, cardId)).length > 0;

/** The running workout over the whole screen (requirements 5.2); «Сегодня» once there is none or it is paused. */
export const WorkoutScreen = () => {
  const t = useMessages();
  const { content } = useTheme().theme.layout;
  const goBack = useBackTo(TODAY);
  const workout = useRunningWorkout();
  const name = useWorkoutName({ programWorkoutName: workout?.programWorkoutName ?? null });
  const isRead = useAppStore(selectIsRead);
  const isPaused = usePausedSince() !== null;
  const oneAtATime = useOneAtATime();
  useGuardOnReturn(oneAtATime);
  const { sheet, close, ...sheets } = useListSheets(oneAtATime, hasPartners);
  // The line of a rest opens this screen before anything else is, the rows not read yet included.
  if (workout === null) return isRead ? <LeaveScreen onLeave={goBack} /> : null;
  // Its card on «Сегодня» is all there is of a paused one, whether the pause came here or a link leads here.
  if (isPaused) return <LeaveScreen onLeave={goBack} />;
  return (
    <OneAtATimeContext value={oneAtATime}>
      <Screen
        testID={WORKOUT_TEST_ID.Screen}
        title={name}
        back={{ label: t(MESSAGE_KEY.Back), onPress: goBack }}
        aside={
          <WorkoutClock
            startedAt={workout.startedAt}
            pausedSec={workout.pausedSec}
            place="header"
          />
        }
      >
        <FormScroll
          contentContainerStyle={{
            paddingTop: content.top,
            paddingHorizontal: content.side,
            paddingBottom: content.bottom,
          }}
        >
          <WorkoutFeed workoutId={workout.id} onAdd={sheets.add} onMenu={sheets.openMenu} />
          <WorkoutEnd workoutId={workout.id} />
        </FormScroll>
        <RestBar workoutId={workout.id} />
      </Screen>
      {sheet?.kind === 'menu' ? (
        <ExerciseMenu
          cardId={sheet.id}
          onClose={close}
          onReplace={sheets.openReplace}
          onSuperset={sheets.openSuperset}
        />
      ) : null}
      {sheet?.kind === 'superset' ? (
        <SupersetWith
          workoutId={workout.id}
          cardId={sheet.id}
          onClose={close}
          onLibrary={sheets.openPartners}
        />
      ) : null}
      {sheet?.kind === 'library' ? (
        <AddCard workoutId={workout.id} entry={sheet.entry} onClose={close} />
      ) : null}
    </OneAtATimeContext>
  );
};
