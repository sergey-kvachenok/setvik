import { APP_ROUTES, TAB } from '@tally/shared/model';
import { router } from 'expo-router';

import { readIsPaused } from './use-is-paused';

/** Opens the running workout. */
export const goToWorkout = (): void => {
  router.push(APP_ROUTES.workout());
};

/** Where a cancelled workout comes back: on its screen, and a paused one on «Сегодня» (requirements 5.8). */
export const goToRestored = (): void => {
  if (readIsPaused()) router.dismissTo(APP_ROUTES.tab(TAB.Today));
  else goToWorkout();
};
