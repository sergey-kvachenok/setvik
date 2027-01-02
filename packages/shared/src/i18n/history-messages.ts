import { dayMessage } from './day-messages';
import type { MessageRef } from './format';
import { MESSAGE_KEY } from './keys';
import { programQuotedMessage, workoutCountMessage } from './program-messages';

// What «История» says of the workouts that are over (requirements 7.1).

/** Over the calendar: «19 тренировок за месяц». */
export const workoutsInMonthMessage = (count: number): MessageRef => ({
  key: MESSAGE_KEY.HistoryInMonth,
  params: { workouts: workoutCountMessage(count) },
});

/** What TalkBack says of a day of the calendar: «4 янв», and of today «сегодня, 5 янв». */
export const calendarDayMessage = (localDay: string, today: string): MessageRef => {
  const day = dayMessage(localDay, today);
  return localDay === today ? { key: MESSAGE_KEY.HistoryToday, params: { day } } : day;
};

/** «51 мин». */
export const minutesMessage = (minutes: number): MessageRef => ({
  key: MESSAGE_KEY.HistoryMinutes,
  params: { minutes },
});

/** «программа «Мой сплит»». */
export const ofProgramMessage = (program: string): MessageRef => ({
  key: MESSAGE_KEY.HistoryOfProgram,
  params: { program: programQuotedMessage(program) },
});

/** What was left of an exercise: «не сделано: 3»; null: nothing. */
export const notDoneMessage = (count: number): MessageRef | null =>
  count === 0 ? null : { key: MESSAGE_KEY.HistoryNotDone, params: { count } };
