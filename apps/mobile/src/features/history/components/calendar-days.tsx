import { MESSAGE_KEY, WEEKDAYS } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import { mondayOf, weeksOf, workoutsOfDay, type WorkoutSummary } from '@setvik/shared/workout';
import { StyleSheet, View } from 'react-native';

import { UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { CalendarDay } from './calendar-day';

const Weekdays = () => {
  const t = useMessages();
  const { layout, maxFontScale } = useTheme().theme;
  const { week, most, gap } = layout.history.days;
  return (
    <View
      // Each day that has come says its date (CalendarDay).
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[styles.line, { gap }]}
    >
      <View style={{ width: week }} />
      {WEEKDAYS.map((key) => (
        <View key={key} style={{ flexShrink: 1, flexBasis: most, alignItems: 'center' }}>
          <UiText
            size="calendar"
            weight="bold"
            tone="textSecondary"
            lines={1}
            maxFontScale={maxFontScale.weekName}
          >
            {t(key)}
          </UiText>
        </View>
      ))}
    </View>
  );
};

type Props = {
  readonly month: string;
  readonly today: string;
  /** The workouts of the month. */
  readonly workouts: readonly WorkoutSummary[];
  readonly onDay: (day: string) => void;
};

/** The days of a month, a line for each week of it; the one that runs now is named. */
export const CalendarDays = ({ month, today, workouts, onDay }: Props) => {
  const t = useMessages();
  const { layout, maxFontScale } = useTheme().theme;
  const { week: nameWidth, gap } = layout.history.days;
  const thisMonday = mondayOf(today);
  return (
    <View style={{ gap }}>
      <Weekdays />
      {weeksOf(month).map(({ monday, days }) => (
        <View key={monday} style={[styles.line, { gap }]}>
          <View style={{ width: nameWidth }}>
            {monday === thisMonday ? (
              <UiText
                testID={HISTORY_TEST_ID.ThisWeek}
                size="calendar"
                weight="bold"
                maxFontScale={maxFontScale.weekName}
              >
                {t(MESSAGE_KEY.HistoryThisWeek)}
              </UiText>
            ) : null}
          </View>
          {days.map((day, at) => (
            <CalendarDay
              key={day ?? `empty-${String(at)}`}
              day={day}
              today={today}
              workouts={day === null ? [] : workoutsOfDay(workouts, day)}
              onPress={onDay}
            />
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
