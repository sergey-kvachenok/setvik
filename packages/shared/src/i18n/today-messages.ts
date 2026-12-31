import { ROUND_PLACE, type RoundPlace } from '../program/programs';
import { dayMessage } from './day-messages';
import type { MessageRef } from './format';
import { MESSAGE_KEY, type MessageKey } from './keys';

// What «Сегодня» says of the active program (requirements 5.1).

/** Whose workout it is, and whether the program planned it or the user chose it for today. */
export const todayProgramMessage = (name: string, isChosen: boolean): MessageRef => ({
  key: isChosen ? MESSAGE_KEY.TodayChosen : MESSAGE_KEY.TodayByPlan,
  params: { name },
});

/** «По плану «Ноги А»», while another workout is chosen, by the name of the next one. */
export const plannedDayMessage = (name: string): MessageRef => ({
  key: MESSAGE_KEY.TodayPlanned,
  params: { name },
});

/** What TalkBack says of «Вернуть» beside it. */
export const backToPlannedMessage = (name: string): MessageRef => ({
  key: MESSAGE_KEY.TodayBackToPlanned,
  params: { name },
});

/** «Начнём со значений прошлого раза, 1 дек», the day as of `today`. */
export const startsFromLastMessage = (localDay: string, today: string): MessageRef => ({
  key: MESSAGE_KEY.TodayStartsFromLast,
  params: { day: dayMessage(localDay, today) },
});

const ROUND_TEXT: Readonly<Record<RoundPlace, MessageKey>> = {
  [ROUND_PLACE.Done]: MESSAGE_KEY.RoundDone,
  [ROUND_PLACE.PassedOver]: MESSAGE_KEY.RoundPassedOver,
  [ROUND_PLACE.Next]: MESSAGE_KEY.RoundNext,
  [ROUND_PLACE.Ahead]: MESSAGE_KEY.RoundAhead,
};

/** What TalkBack says of a workout of the program, whose place in the round is a colour: «Ноги А, следующая». */
export const inRoundMessage = (name: string, place: RoundPlace): MessageRef => ({
  key: MESSAGE_KEY.TodayInRound,
  params: { name, place: { key: ROUND_TEXT[place] } },
});
