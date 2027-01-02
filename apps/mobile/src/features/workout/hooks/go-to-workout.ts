import { APP_ROUTES, TAB } from '@setvik/shared/model';
import { router } from 'expo-router';

import { closePast } from './past-in-front';
import { readPausedSince } from './use-paused-since';

/** Opens the running workout. */
export const goToWorkout = (): void => {
  router.push(APP_ROUTES.workout());
};

/**
 * Where a workout that runs again is, by «Отменить» of its end or by «Продолжить тренировку» in the history: on its screen, in
 * place of its screen in the history, and a paused one on «Сегодня» (requirements 5.8).
 */
export const goToRestored = (id: string): void => {
  closePast(id);
  if (readPausedSince() === null) goToWorkout();
  else router.dismissTo(APP_ROUTES.tab(TAB.Today));
};
