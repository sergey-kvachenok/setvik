import { dayMessage, listed, MESSAGE_KEY } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import type { WorkoutSummary } from '@setvik/shared/workout';
import { View } from 'react-native';

import { SheetToast } from '@/components/sheet-toast';
import { ListRow, Sheet, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useWallTime } from '@/lib/i18n/use-wall-time';
import { useWorkoutName } from '@/lib/i18n/use-workout-name';
import { useTheme } from '@/lib/theme/use-theme';

import { useWorkoutLine } from '../hooks/use-workout-line';

type RowProps = {
  readonly workout: WorkoutSummary;
  readonly isLast: boolean;
  readonly onOpen: (id: string) => void;
};

/** «18:20 · Верх А», and under it what the workout was. */
const WorkoutOfDay = ({ workout, isLast, onOpen }: RowProps) => {
  const { id, name, startedAt } = workout;
  const { time } = useWallTime(startedAt);
  const title = listed([time, useWorkoutName()(name)]);
  const line = useWorkoutLine(workout);
  return (
    <ListRow
      testID={HISTORY_TEST_ID.ofDay(id)}
      title={title}
      note={line}
      isLast={isLast}
      accessibilityLabel={`${title}. ${line}`}
      onPress={() => {
        onOpen(id);
      }}
    />
  );
};

type Props = {
  readonly day: string;
  readonly today: string;
  /** The earliest first. */
  readonly workouts: readonly WorkoutSummary[];
  readonly onOpen: (id: string) => void;
  readonly onClose: () => void;
};

/** The workouts of a day that has several, to choose from (requirements 7.1). */
export const DaySheet = ({ day, today, workouts, onOpen, onClose }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { sheetTitleBottom } = useTheme().theme.layout.history;
  return (
    <Sheet
      testID={HISTORY_TEST_ID.DaySheet}
      closeLabel={t(MESSAGE_KEY.Close)}
      onClose={onClose}
      // It is open again after one of them was deleted.
      over={<SheetToast />}
    >
      <View style={{ paddingBottom: sheetTitleBottom }}>
        <UiText size="sheetTitle" weight="heading" heading>
          {format(dayMessage(day, today))}
        </UiText>
      </View>
      {workouts.map((workout, at) => (
        <WorkoutOfDay
          key={workout.id}
          workout={workout}
          isLast={at === workouts.length - 1}
          onOpen={onOpen}
        />
      ))}
    </Sheet>
  );
};
