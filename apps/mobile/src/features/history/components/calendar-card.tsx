import { MESSAGE_KEY, monthMessage, workoutsInMonthMessage } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import { monthAfter, monthBefore, monthOf, type WorkoutSummary } from '@setvik/shared/workout';

import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';

import { CalendarDays } from './calendar-days';
import { HistoryCard } from './history-card';
import { NotRead } from './not-read';
import { TurnedName } from './turned-name';

type Props = {
  readonly month: string;
  readonly today: string;
  /** The day of the earliest workout: no month before it is shown. */
  readonly firstDay: string;
  readonly onMonth: (month: string) => void;
  /** The workouts of the month; null: they could not be read, which stands in the place of its days. */
  readonly workouts: readonly WorkoutSummary[] | null;
  readonly onDay: (day: string) => void;
};

/**
 * «Календарь» (requirements 7.1): a month, with the days there was a workout on; «‹ Декабрь ›» goes from the first month with a
 * workout to the one it is now.
 */
export const CalendarCard = ({ month, today, firstDay, onMonth, workouts, onDay }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  return (
    <HistoryCard
      title={t(MESSAGE_KEY.HistoryCalendar)}
      count={workouts === null ? null : format(workoutsInMonthMessage(workouts.length))}
      countTestID={HISTORY_TEST_ID.Count}
    >
      <TurnedName
        name={format(monthMessage(month, today))}
        testID={HISTORY_TEST_ID.Month}
        before={{
          testID: HISTORY_TEST_ID.MonthBefore,
          label: t(MESSAGE_KEY.HistoryMonthBefore),
          isLast: month <= monthOf(firstDay),
          onPress: () => {
            onMonth(monthBefore(month));
          },
        }}
        after={{
          testID: HISTORY_TEST_ID.MonthAfter,
          label: t(MESSAGE_KEY.HistoryMonthAfter),
          isLast: month >= monthOf(today),
          onPress: () => {
            onMonth(monthAfter(month));
          },
        }}
      />
      {workouts === null ? (
        <NotRead />
      ) : (
        <CalendarDays month={month} today={today} workouts={workouts} onDay={onDay} />
      )}
    </HistoryCard>
  );
};
