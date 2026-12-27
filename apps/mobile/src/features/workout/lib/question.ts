import { formatMessage, isPausedMessage, MESSAGE_KEY, stillOnMessage } from '@tally/shared/i18n';
import { APP_ROUTES, TAB } from '@tally/shared/model';
import { SETS_SAID, writeAskedAbout } from '@tally/shared/workout';
import { createURL } from 'expo-linking';

import { timeOfDay } from '@/lib/i18n/time-of-day';
import { detectLocale } from '@/lib/i18n/use-messages';
import type { AppState } from '@/lib/store/app-state';
import { selectLocale } from '@/lib/store/selectors';
import type { WorkoutQuestion } from '@/lib/workout-question/workout-question';

import { readForgotten } from './read-workout';
import { workoutUrl } from './workout-url';

/** The name of the headless task that «Продолжить» of the notification runs. */
export const ANSWER_TASK = 'workout-question-answer';

/** The question the phone is told of the running workout (requirements 5.8), and the pause in its stead; null: none. */
export const readQuestion = (state: AppState): WorkoutQuestion | null => {
  const forgotten = readForgotten(state);
  if (state.runningWorkout === null || forgotten === null) return null;
  const { asksAt, pausesAt, standsAt, lastActionAt, sets } = forgotten;
  const locale = selectLocale(state) ?? detectLocale();
  const timeOf = (at: string) => timeOfDay(locale, at);
  const say = (message: Parameters<typeof formatMessage>[1]) => formatMessage(locale, message);
  const about = writeAskedAbout({ workoutId: state.runningWorkout.id, lastActionAt });
  // Without a done set there is nothing to finish, but for one that runs and is recorded then.
  const end = sets.kind === SETS_SAID.None ? MESSAGE_KEY.WorkoutCancel : MESSAGE_KEY.Finish;
  return {
    notices: [
      { at: Date.parse(asksAt), text: say(stillOnMessage(sets, timeOf)), url: workoutUrl() },
      {
        at: Date.parse(pausesAt),
        text: say(isPausedMessage(timeOf(standsAt))),
        url: createURL(APP_ROUTES.tab(TAB.Today)),
      },
    ],
    channelName: say({ key: MESSAGE_KEY.ForgottenChannel }),
    continueLabel: say({ key: MESSAGE_KEY.Continue }),
    task: ANSWER_TASK,
    about,
    endLabel: say({ key: end }),
    endUrl: createURL(APP_ROUTES.endForgotten(about)),
  };
};
