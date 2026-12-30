import {
  formatMessage,
  isPausedMessage,
  MESSAGE_KEY,
  setsSaidMessage,
  stillOnMessage,
} from '@setvik/shared/i18n';
import { APP_ROUTES, TAB } from '@setvik/shared/model';
import { FORGOTTEN_END, writeAskedAbout } from '@setvik/shared/workout';
import { createURL } from 'expo-linking';

import { timeOfDay } from '@/lib/i18n/time-of-day';
import { localeOf } from '@/lib/i18n/use-messages';
import type { AppState } from '@/lib/store/app-state';
import type { WorkoutQuestion } from '@/lib/workout-question/workout-question';

import { readForgotten } from './read-workout';
import { workoutUrl } from './workout-url';

/** The name of the headless task that «Продолжить» of the notification runs. */
export const ANSWER_TASK = 'workout-question-answer';

const END_LABEL = {
  [FORGOTTEN_END.Finish]: MESSAGE_KEY.Finish,
  [FORGOTTEN_END.Cancel]: MESSAGE_KEY.WorkoutCancel,
} as const;

/** The question the phone is told of the running workout (requirements 5.8), and the pause in its stead; null: none. */
export const readQuestion = (state: AppState): WorkoutQuestion | null => {
  const forgotten = readForgotten(state);
  if (state.runningWorkout === null || forgotten === null) return null;
  const { programWorkoutName: name } = state.runningWorkout;
  const { asksAt, pausesAt, standsAt, lastActionAt, sets, end } = forgotten;
  const locale = localeOf(state);
  const timeOf = (at: string) => timeOfDay(locale, at);
  const say = (message: Parameters<typeof formatMessage>[1]) => formatMessage(locale, message);
  const about = writeAskedAbout({ workoutId: state.runningWorkout.id, lastActionAt });
  return {
    notices: [
      {
        at: Date.parse(asksAt),
        title: say(stillOnMessage(name)),
        text: say(setsSaidMessage(sets, timeOf)),
        url: workoutUrl(),
      },
      {
        at: Date.parse(pausesAt),
        title: say(isPausedMessage(name, timeOf(standsAt))),
        text: null,
        url: createURL(APP_ROUTES.tab(TAB.Today)),
      },
    ],
    channelName: say({ key: MESSAGE_KEY.ForgottenChannel }),
    continueLabel: say({ key: MESSAGE_KEY.Continue }),
    task: ANSWER_TASK,
    about,
    endLabel: say({ key: END_LABEL[end] }),
    endUrl: createURL(APP_ROUTES.endForgotten({ asked: about, end })),
  };
};
