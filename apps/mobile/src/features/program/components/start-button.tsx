import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { APP_ROUTES, PROGRAM_TEST_ID } from '@setvik/shared/model';
import { router } from 'expo-router';
import { useContext } from 'react';
import { View } from 'react-native';

import {
  inactiveLabel,
  OneAtATimeContext,
  PrimaryButton,
  takeFocusedField,
  UiText,
} from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { selectExerciseIds } from '@/lib/store/program-selectors';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useStartWorkout } from '../hooks/use-start-workout';

/**
 * «Начать эту тренировку», whichever one is next (requirements 6.2). It is not there while a workout runs, and says what
 * is missing in one without exercises.
 */
export const StartButton = ({ programWorkoutId }: { readonly programWorkoutId: string }) => {
  const t = useMessages();
  const { start: layout } = useTheme().theme.layout.program;
  const isAnyRunning = useAppStore((state) => selectRunningWorkout(state) !== null);
  const isEmpty = useAppStore((state) => selectExerciseIds(state, programWorkoutId).length === 0);
  const start = useStartWorkout(programWorkoutId);
  const oneAtATime = useContext(OneAtATimeContext);
  if (isAnyRunning) return null;
  const label = t(MESSAGE_KEY.ProgramWorkoutStart);
  const reason = t(MESSAGE_KEY.ProgramWorkoutStartEmpty);
  return (
    <View style={{ gap: layout.reasonGap, paddingTop: layout.top }}>
      <PrimaryButton
        testID={PROGRAM_TEST_ID.Start}
        label={label}
        accessibilityLabel={isEmpty ? inactiveLabel(label, reason) : label}
        isInactive={isEmpty}
        onPress={() => {
          oneAtATime(() => {
            if (takeFocusedField() && start()) router.push(APP_ROUTES.workout());
          });
        }}
      />
      {isEmpty ? (
        <UiText size="caption" tone="textSecondary" style={{ paddingHorizontal: layout.side }}>
          {reason}
        </UiText>
      ) : null}
    </View>
  );
};
