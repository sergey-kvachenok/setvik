import { APP_ROUTES, TAB } from '@setvik/shared/model';
import { router } from 'expo-router';

import { readPausedSince } from './use-paused-since';

/** Opens the running workout. */
export const goToWorkout = (): void => {
  router.push(APP_ROUTES.workout());
};

/** Where a workout that ended comes back by «Отменить»: on its screen, and a paused one on «Сегодня» (requirements 5.8). */
export const goToRestored = (): void => {
  if (readPausedSince() === null) goToWorkout();
  else router.dismissTo(APP_ROUTES.tab(TAB.Today));
};
