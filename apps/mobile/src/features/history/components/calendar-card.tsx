import { MESSAGE_KEY, monthMessage, workoutsInMonthMessage } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import { monthAfter, monthBefore, monthOf, type WorkoutSummary } from '@setvik/shared/workout';
import { View } from 'react-native';

import { feedCardLook, ICON, IconButton, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { CalendarDays } from './calendar-days';
import { NotRead } from './not-read';

type MonthsProps = {
  readonly month: string;
  readonly today: string;
  /** The day of the earliest workout: no month before it is shown. */
  readonly firstDay: string;
  readonly onMonth: (month: string) => void;
};

/** «‹ Декабрь ›»: from the first month with a workout to the one it is now. */
const Months = ({ month, today, firstDay, onMonth }: MonthsProps) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { months } = useTheme().theme.layout.history;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: months.top,
        marginHorizontal: months.side,
        marginBottom: months.bottom,
      }}
    >
      <IconButton
        testID={HISTORY_TEST_ID.MonthBefore}
        icon={ICON.Back}
        label={t(MESSAGE_KEY.HistoryMonthBefore)}
        disabled={month <= monthOf(firstDay)}
        onPress={() => {
          onMonth(monthBefore(month));
        }}
      />
      <UiText
        testID={HISTORY_TEST_ID.Month}
        weight="heading"
        style={{ flexShrink: 1, textAlign: 'center' }}
      >
        {format(monthMessage(month, today))}
      </UiText>
      <IconButton
        testID={HISTORY_TEST_ID.MonthAfter}
        icon={ICON.Forward}
        label={t(MESSAGE_KEY.HistoryMonthAfter)}
        disabled={month >= monthOf(today)}
        onPress={() => {
          onMonth(monthAfter(month));
        }}
      />
    </View>
  );
};

type Props = MonthsProps & {
  /** The workouts of the month; null: they could not be read, which stands in the place of its days. */
  readonly workouts: readonly WorkoutSummary[] | null;
  readonly onDay: (day: string) => void;
};

/** «Календарь» (requirements 7.1): a month, with the days there was a workout on. */
export const CalendarCard = ({ workouts, onDay, ...months }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { theme } = useTheme();
  const { card } = theme.layout.history;
  return (
    <View style={[feedCardLook(theme), { padding: card.padding }]}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          columnGap: card.headGap,
          marginBottom: card.headBottom,
        }}
      >
        <UiText size="item" weight="bold" heading>
          {t(MESSAGE_KEY.HistoryCalendar)}
        </UiText>
        {workouts === null ? null : (
          <UiText
            testID={HISTORY_TEST_ID.Count}
            size="historyLine"
            weight="semiBold"
            tone="textSecondary"
          >
            {format(workoutsInMonthMessage(workouts.length))}
          </UiText>
        )}
      </View>
      <Months {...months} />
      {workouts === null ? (
        <NotRead />
      ) : (
        <CalendarDays month={months.month} today={months.today} workouts={workouts} onDay={onDay} />
      )}
    </View>
  );
};
