import { APP_ROUTES, TAB } from '@setvik/shared/model';
import { router } from 'expo-router';

import { readPausedSince } from './use-paused-since';

/** Opens the running workout. */
export const goToWorkout = (): void => {
  router.push(APP_ROUTES.workout());
};

/**
 * Where a workout that runs again is, by «Отменить» of its end or by «Продолжить тренировку» in the history: on its screen, and a
 * paused one on «Сегодня» (requirements 5.8). Either over «Сегодня», where ‹ leads, so that the tab it was brought back from is
 * left and nothing of it stands there or over the workout: not its screen in the history, nor the sheet of a day.
 */
export const goToRestored = (): void => {
  router.dismissTo(APP_ROUTES.tab(TAB.Today));
  if (readPausedSince() === null) goToWorkout();
};
