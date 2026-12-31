import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { APP_ROUTES, PROGRAM_TEST_ID, type ProgramWorkout, TAB } from '@setvik/shared/model';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import {
  FormScroll,
  LeaveScreen,
  OneAtATimeContext,
  Screen,
  takeFocusedField,
  UiText,
  useOneAtATime,
} from '@/components/ui';
import { useListSheets } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';
import { useBackTo } from '@/lib/navigation/use-back-to';
import { useGuardOnReturn } from '@/lib/navigation/use-guard-on-return';
import { selectIsRead } from '@/lib/store/selectors';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { readJoinable, selectOpenWorkout } from '../lib/read-program-workout';
import { selectWorkoutIds } from '../lib/read-programs';
import { AddProgramExercise } from './add-program-exercise';
import { ProgramExerciseMenu } from './program-exercise-menu';
import { ProgramFeed } from './program-feed';
import { ProgramSupersetWith } from './program-superset-with';
import { ProgramWorkoutMenu } from './program-workout-menu';
import { ProgramWorkoutTitle } from './program-workout-title';
import { StartButton } from './start-button';

const PROGRAM = APP_ROUTES.tab(TAB.Program);
const hasPartners = (id: string): boolean =>
  readAppState((state) => readJoinable(state, id)).length > 0;

type OpenedProps = {
  readonly workout: ProgramWorkout;
  readonly isNew: boolean;
  readonly onBack: () => void;
};

const OpenedWorkout = ({ workout, isNew, onBack }: OpenedProps) => {
  const t = useMessages();
  const { content, program } = useTheme().theme.layout;
  const { id } = workout;
  const oneAtATime = useOneAtATime();
  useGuardOnReturn(oneAtATime);
  const { sheet, close, ...sheets } = useListSheets(oneAtATime, hasPartners);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const openExercise = useCallback(
    (exerciseId: string) => {
      oneAtATime(() => {
        if (takeFocusedField()) router.push(APP_ROUTES.programExerciseSettings(exerciseId));
      });
    },
    [oneAtATime],
  );
  const isOnly = useAppStore((state) => selectWorkoutIds(state, workout.programId).length === 1);
  const menu = {
    label: t(MESSAGE_KEY.MenuOpen),
    onPress: () => {
      oneAtATime(() => {
        if (takeFocusedField()) setMenuOpen(true);
      });
    },
  };
  return (
    <OneAtATimeContext value={oneAtATime}>
      <Screen
        testID={PROGRAM_TEST_ID.WorkoutScreen}
        title={<ProgramWorkoutTitle workout={workout} isNew={isNew} />}
        back={{ label: t(MESSAGE_KEY.Back), onPress: onBack }}
        // The only workout is the next one too: nothing can be done with it, so there is no «⋯».
        {...(isOnly && workout.isNext ? {} : { menu })}
      >
        <FormScroll
          contentContainerStyle={{
            paddingTop: content.top,
            paddingHorizontal: content.side,
            paddingBottom: content.bottom,
          }}
        >
          <ProgramFeed
            programWorkoutId={id}
            onAdd={sheets.add}
            onOpen={openExercise}
            onMenu={sheets.openMenu}
          />
          <UiText
            size="caption"
            tone="textSecondary"
            style={{ paddingHorizontal: program.start.side }}
          >
            {t(MESSAGE_KEY.ProgramWorkoutHint)}
          </UiText>
          <StartButton programWorkoutId={id} />
        </FormScroll>
      </Screen>
      {isMenuOpen ? (
        <ProgramWorkoutMenu
          workout={workout}
          isOnly={isOnly}
          onClose={() => {
            setMenuOpen(false);
          }}
        />
      ) : null}
      {sheet?.kind === 'menu' ? (
        <ProgramExerciseMenu
          programWorkoutId={id}
          id={sheet.id}
          onClose={close}
          onReplace={sheets.openReplace}
          onSuperset={sheets.openSuperset}
        />
      ) : null}
      {sheet?.kind === 'superset' ? (
        <ProgramSupersetWith
          programWorkoutId={id}
          id={sheet.id}
          onClose={close}
          onLibrary={sheets.openPartners}
        />
      ) : null}
      {sheet?.kind === 'library' ? (
        <AddProgramExercise programWorkoutId={id} entry={sheet.entry} onClose={close} />
      ) : null}
    </OneAtATimeContext>
  );
};

type Props = {
  readonly id: string;
  /** It was just added, by «+ Тренировка». */
  readonly isNew: boolean;
};

/**
 * A workout of a program (requirements 6.2), over «Программа»; back there once it is deleted, its program is in the
 * archive, or it was never there.
 */
export const ProgramWorkoutScreen = ({ id, isNew }: Props) => {
  const goBack = useBackTo(PROGRAM);
  const isRead = useAppStore(selectIsRead);
  const workout = useAppStore((state) => selectOpenWorkout(state, id));
  if (workout === undefined) return isRead ? <LeaveScreen onLeave={goBack} /> : null;
  return <OpenedWorkout workout={workout} isNew={isNew} onBack={goBack} />;
};
