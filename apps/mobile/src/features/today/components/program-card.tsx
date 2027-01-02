import { todayProgramMessage } from '@setvik/shared/i18n';
import { type Program, TODAY_TEST_ID } from '@setvik/shared/model';
import { View } from 'react-native';

import { SteadyPlace, tileLook, UiText } from '@/components/ui';
import { readWorkouts } from '@/features/program';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { readLastDays } from '@/lib/store/history-reader';
import { useAppRows } from '@/lib/store/use-app-store';
import { useShownHistory } from '@/lib/store/use-shown-history';
import { useTheme } from '@/lib/theme/use-theme';

import { useShownDay } from '../hooks/use-shown-day';
import { DayButton } from './day-button';
import { DayExercises } from './day-exercises';
import { DayHint } from './day-hint';
import { RoundStrip } from './round-strip';

/** Whether the workout of the card is the one the program says, or another one was chosen. */
const LABEL = { ByPlan: 'by-plan', Chosen: 'chosen' } as const;

/**
 * The workout of the active program for today (requirements 5.1): the next one, or another one chosen in the strip. All
 * of its workouts are drawn, each in the place of the highest one, so the card is as high whichever is seen and «Начать»
 * stays where it is. The days they were last done are one read for all of them.
 */
export const ProgramCard = ({ program }: { readonly program: Program }) => {
  const format = useFormatMessage();
  const { theme } = useTheme();
  const workouts = useAppRows((state) => readWorkouts(state, program.id));
  const day = useShownDay(workouts);
  const lastDays = useShownHistory(() => readLastDays(workouts.map(({ id }) => id)));
  if (day === null) return null;
  const { next, shown, choose, today } = day;
  const isChosen = shown.id !== next.id;
  const back = () => {
    choose(next.id);
  };
  return (
    <View testID={TODAY_TEST_ID.Program} style={tileLook(theme)}>
      <SteadyPlace
        shown={isChosen ? LABEL.Chosen : LABEL.ByPlan}
        variants={[false, true].map((isOfChosen) => ({
          key: isOfChosen ? LABEL.Chosen : LABEL.ByPlan,
          node: (
            <UiText
              {...(isOfChosen === isChosen && { testID: TODAY_TEST_ID.Label })}
              size="caption"
              weight="bold"
              tone="textSecondary"
            >
              {format(todayProgramMessage(program.name, isOfChosen))}
            </UiText>
          ),
        }))}
      />
      <SteadyPlace
        shown={shown.id}
        variants={workouts.map(({ id, name }) => ({
          key: id,
          node: (
            <UiText
              {...(id === shown.id && { testID: TODAY_TEST_ID.Name })}
              size="running"
              weight="heading"
            >
              {name}
            </UiText>
          ),
        }))}
      />
      <RoundStrip workouts={workouts} shownId={shown.id} onChoose={choose} />
      {/* With one workout there is no other to choose. */}
      {workouts.length > 1 ? (
        <DayHint planned={next.name} isChosen={isChosen} onBack={back} />
      ) : null}
      <SteadyPlace
        shown={shown.id}
        variants={workouts.map(({ id }) => ({
          key: id,
          node: (
            <DayExercises
              programWorkoutId={id}
              lastDay={lastDays?.get(id)}
              today={today}
              isShown={id === shown.id}
            />
          ),
        }))}
      />
      <DayButton programWorkoutId={shown.id} />
    </View>
  );
};
