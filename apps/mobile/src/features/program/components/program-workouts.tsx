import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { APP_ROUTES, PROGRAM_TEST_ID } from '@setvik/shared/model';
import { router } from 'expo-router';
import { useCallback, useContext } from 'react';
import { View } from 'react-native';

import { AddButton, OneAtATimeContext, SortableColumn, takeFocusedField } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useOrderWorkouts } from '../hooks/use-order-workouts';
import { useProgramGestures } from '../hooks/use-program-gestures';
import { selectWorkoutIds } from '../lib/read-programs';
import { ProgramWorkoutCard } from './program-workout-card';

const neverLined = (): boolean => false;

/** The workouts of a program in their circle, each dragged by its ⠿ and opened by a tap, and «+ Тренировка» (requirements 6.1). */
export const ProgramWorkouts = ({ programId }: { readonly programId: string }) => {
  const t = useMessages();
  const { add } = useTheme().theme.layout.program;
  const ids = useAppStore((state) => selectWorkoutIds(state, programId));
  const order = useOrderWorkouts(programId);
  const { addWorkout } = useProgramGestures();
  const oneAtATime = useContext(OneAtATimeContext);
  const open = useCallback(
    (id: string) => {
      oneAtATime(() => {
        if (takeFocusedField()) router.push(APP_ROUTES.programWorkout(id));
      });
    },
    [oneAtATime],
  );
  const renderCard = useCallback(
    (id: string, isLifted: boolean) => (
      <ProgramWorkoutCard id={id} isLifted={isLifted} onOpen={open} />
    ),
    [open],
  );
  return (
    // The list is at the top of a view of its own (SortableColumn).
    <>
      <View>
        <SortableColumn ids={ids} renderItem={renderCard} isLined={neverLined} onReorder={order} />
      </View>
      <View style={{ paddingTop: add.top, paddingBottom: add.bottom }}>
        <AddButton
          testID={PROGRAM_TEST_ID.AddWorkout}
          place="card"
          label={t(MESSAGE_KEY.ProgramWorkoutAdd)}
          accessibilityLabel={t(MESSAGE_KEY.ProgramWorkoutAddTitle)}
          onPress={() => {
            oneAtATime(() => {
              if (!takeFocusedField()) return;
              const id = addWorkout(programId);
              // Its name is there to be typed at once.
              if (id !== null) router.push(APP_ROUTES.programWorkout(id, { isNew: true }));
            });
          }}
        />
      </View>
    </>
  );
};
