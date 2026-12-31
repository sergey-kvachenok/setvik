import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { APP_ROUTES, TODAY_TEST_ID } from '@setvik/shared/model';
import { router } from 'expo-router';
import { useContext } from 'react';

import { OneAtATimeContext, PrimaryButton } from '@/components/ui';
import { useStartWorkout } from '@/features/program';
import { goToWorkout } from '@/features/workout';
import { useMessages } from '@/lib/i18n/use-messages';
import { selectExerciseIds } from '@/lib/store/program-selectors';
import { useAppStore } from '@/lib/store/use-app-store';

/**
 * «Начать» of the workout of the card, or «Добавить упражнения» of one that has none: it opens that workout in the tab
 * «Программа», over the program. A second fast tap answers nothing.
 */
export const DayButton = ({ programWorkoutId }: { readonly programWorkoutId: string }) => {
  const t = useMessages();
  const oneAtATime = useContext(OneAtATimeContext);
  const isEmpty = useAppStore((state) => selectExerciseIds(state, programWorkoutId).length === 0);
  const start = useStartWorkout(programWorkoutId);
  return (
    <PrimaryButton
      testID={isEmpty ? TODAY_TEST_ID.AddExercises : TODAY_TEST_ID.Start}
      label={t(isEmpty ? MESSAGE_KEY.TodayAddExercises : MESSAGE_KEY.TodayStart)}
      onPress={() => {
        oneAtATime(() => {
          if (isEmpty)
            router.push(APP_ROUTES.programWorkout(programWorkoutId), { withAnchor: true });
          else if (start()) goToWorkout();
        });
      }}
    />
  );
};
