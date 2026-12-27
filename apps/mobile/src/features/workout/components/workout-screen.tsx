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
import { useMessages } from '@/lib/i18n/use-messages';
import { useBackTo } from '@/lib/navigation/use-back-to';
import { useGuardOnReturn } from '@/lib/navigation/use-guard-on-return';
import { selectIsRead, selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { AddExerciseSheet } from './add-exercise-sheet';
import { ExerciseMenu } from './exercise-menu';
import { RestBar } from './rest-bar';
import { WorkoutClock } from './workout-clock';
import { WorkoutEnd } from './workout-end';
import { WorkoutFeed } from './workout-feed';
import { WorkoutOver } from './workout-over';

/** What is over the workout: «+ Упражнение», «⋯» of an exercise, or what may come instead of it. */
type OpenSheet =
  { readonly kind: 'add' } | { readonly kind: 'menu' | 'replace'; readonly cardId: string } | null;

const TODAY = APP_ROUTES.tab(TAB.Today);

/** The running workout over the whole screen (requirements 5.2); «Сегодня» once there is none. */
export const WorkoutScreen = () => {
  const t = useMessages();
  const { content } = useTheme().theme.layout;
  const goBack = useBackTo(TODAY);
  const workout = useAppStore(selectRunningWorkout);
  const isRead = useAppStore(selectIsRead);
  const oneAtATime = useOneAtATime();
  useGuardOnReturn(oneAtATime);
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const add = useCallback(() => {
    setSheet({ kind: 'add' });
  }, []);
  const openMenu = useCallback(
    (cardId: string) => {
      oneAtATime(() => {
        if (takeFocusedField()) setSheet({ kind: 'menu', cardId });
      });
    },
    [oneAtATime],
  );
  const openReplace = useCallback(
    (cardId: string) => {
      oneAtATime(() => {
        setSheet({ kind: 'replace', cardId });
      });
    },
    [oneAtATime],
  );
  const closeSheet = useCallback(() => {
    setSheet(null);
  }, []);
  // The line of a rest opens this screen before anything else is, the rows not read yet included.
  if (workout === null) return isRead ? <WorkoutOver onLeave={goBack} /> : null;
  return (
    <OneAtATimeContext value={oneAtATime}>
      <Screen
        testID={WORKOUT_TEST_ID.Screen}
        title={t(MESSAGE_KEY.WorkoutUntitled)}
        back={{ label: t(MESSAGE_KEY.Back), onPress: goBack }}
        aside={<WorkoutClock startedAt={workout.startedAt} place="header" />}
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
      {sheet === null ? null : sheet.kind === 'menu' ? (
        <ExerciseMenu cardId={sheet.cardId} onClose={closeSheet} onReplace={openReplace} />
      ) : (
        <AddExerciseSheet
          workoutId={workout.id}
          replacedId={sheet.kind === 'replace' ? sheet.cardId : null}
          onClose={closeSheet}
        />
      )}
    </OneAtATimeContext>
  );
};
