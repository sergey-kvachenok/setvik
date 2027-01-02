import { dayAndWeekdayMessage, dayOfMonth, listed, weekdayMessage } from '@setvik/shared/i18n';
import { exerciseKeyOf, HISTORY_TEST_ID } from '@setvik/shared/model';
import type { WorkoutSummary } from '@setvik/shared/workout';
import { memo } from 'react';
import { View } from 'react-native';

import { Icon, ICON, TapArea, UiText } from '@/components/ui';
import { useExerciseNames } from '@/features/exercise-list';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useWorkoutName } from '@/lib/i18n/use-workout-name';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { useTheme } from '@/lib/theme/use-theme';

import { useWorkoutLine } from '../hooks/use-workout-line';
import { cardLook } from '../lib/card-look';

const DayOfRow = ({ localDay }: { readonly localDay: string }) => {
  const format = useFormatMessage();
  const { row } = useTheme().theme.layout.history;
  return (
    <View style={{ minWidth: row.day, flexShrink: 0, alignItems: 'center' }}>
      <UiText size="historyDay" weight="numbers">
        {String(dayOfMonth(localDay))}
      </UiText>
      <UiText size="calendar" weight="bold" tone="textSecondary">
        {format(weekdayMessage(localDay))}
      </UiText>
    </View>
  );
};

type Props = {
  readonly workout: WorkoutSummary;
  readonly today: string;
  /** A stable function. */
  readonly onOpen: (id: string) => void;
};

/** A workout of the list (requirements 7.1): its day, its name, what it was and its exercises. */
export const HistoryRow = memo(({ workout, today, onOpen }: Props) => {
  const { id, localDay, name, exercises } = workout;
  useRenderProbe('HistoryRow');
  const { theme } = useTheme();
  const format = useFormatMessage();
  const { gap, row } = theme.layout.history;
  const title = useWorkoutName()(name);
  const line = useWorkoutLine(workout);
  const names = listed(useExerciseNames(() => exercises.map(exerciseKeyOf)));
  return (
    <TapArea
      testID={HISTORY_TEST_ID.workout(id)}
      accessibilityLabel={`${format(dayAndWeekdayMessage(localDay, today))}. ${title}. ${line}. ${names}`}
      onPress={() => {
        onOpen(id);
      }}
      pressedStyle={{ backgroundColor: theme.colors.surface }}
      style={[
        cardLook(theme),
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: row.gap,
          marginTop: gap,
          paddingVertical: row.vertical,
          paddingRight: row.right,
          paddingLeft: row.left,
        },
      ]}
    >
      <DayOfRow localDay={localDay} />
      <View style={{ flex: 1, minWidth: 0, gap: row.textGap }}>
        <UiText size="item" weight="bold">
          {title}
        </UiText>
        <UiText size="historyLine" weight="semiBold" tone="textSecondary">
          {line}
        </UiText>
        <UiText size="historyLine" tone="textSecondary">
          {names}
        </UiText>
      </View>
      <Icon name={ICON.Forward} color={theme.colors.textSecondary} size="end" />
    </TapArea>
  );
});
HistoryRow.displayName = 'HistoryRow';
