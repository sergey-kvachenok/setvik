import { MESSAGE_KEY } from '@tally/shared/i18n';
import { APP_ROUTES, TAB, WORKOUT_TEST_ID } from '@tally/shared/model';
import { useCallback, useState } from 'react';

import {
  FormScroll,
  OneAtATimeContext,
  Screen,
  takeFocusedField,
  useOneAtATime,
} from '@/components/ui';
import { AT_THE_END, type EntryPlace, inSupersetWith, insteadOf } from '@/features/exercise-list';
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
import { WorkoutOver } from './workout-over';

/** What is over the workout: «⋯» of an exercise, «Суперсет с…» of it, or the library for one of its places. */
type OpenSheet =
  | { readonly kind: 'menu' | 'superset'; readonly cardId: string }
  | { readonly kind: 'library'; readonly entry: EntryPlace }
  | null;

const TODAY = APP_ROUTES.tab(TAB.Today);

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
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const add = useCallback(() => {
    setSheet({ kind: 'library', entry: AT_THE_END });
  }, []);
  const openMenu = useCallback(
    (cardId: string) => {
      oneAtATime(() => {
        if (takeFocusedField()) setSheet({ kind: 'menu', cardId });
      });
    },
    [oneAtATime],
  );
  const openLibrary = useCallback(
    (entry: EntryPlace) => {
      oneAtATime(() => {
        setSheet({ kind: 'library', entry });
      });
    },
    [oneAtATime],
  );
  const openSuperset = useCallback(
    (cardId: string) => {
      oneAtATime(() => {
        // With nothing else in the workout to join, only the library has something (requirements 5.6).
        const isAlone = readAppState((state) => readPartners(state, cardId)).length === 0;
        if (isAlone) setSheet({ kind: 'library', entry: inSupersetWith(cardId) });
        else setSheet({ kind: 'superset', cardId });
      });
    },
    [oneAtATime],
  );
  const closeSheet = useCallback(() => {
    setSheet(null);
  }, []);
  // The line of a rest opens this screen before anything else is, the rows not read yet included.
  if (workout === null) return isRead ? <WorkoutOver onLeave={goBack} /> : null;
  // Its card on «Сегодня» is all there is of a paused one, whether the pause came here or a link leads here.
  if (isPaused) return <WorkoutOver onLeave={goBack} />;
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
          <WorkoutFeed workoutId={workout.id} onAdd={add} onMenu={openMenu} />
          <WorkoutEnd workoutId={workout.id} />
        </FormScroll>
        <RestBar workoutId={workout.id} />
      </Screen>
      {sheet?.kind === 'menu' ? (
        <ExerciseMenu
          cardId={sheet.cardId}
          onClose={closeSheet}
          onReplace={(cardId) => {
            openLibrary(insteadOf(cardId));
          }}
          onSuperset={openSuperset}
        />
      ) : null}
      {sheet?.kind === 'superset' ? (
        <SupersetWith
          workoutId={workout.id}
          cardId={sheet.cardId}
          onClose={closeSheet}
          onLibrary={(cardId) => {
            openLibrary(inSupersetWith(cardId));
          }}
        />
      ) : null}
      {sheet?.kind === 'library' ? (
        <AddCard workoutId={workout.id} entry={sheet.entry} onClose={closeSheet} />
      ) : null}
    </OneAtATimeContext>
  );
};
