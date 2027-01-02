import { MESSAGE_KEY } from '@setvik/shared/i18n';
import type { Workout } from '@setvik/shared/model';

import { useMessages } from './use-messages';

/** What a workout is called on a screen: by its own name, or «Тренировка». */
export const useWorkoutName = (): ((name: Workout['name']) => string) => {
  const t = useMessages();
  return (name) => name ?? t(MESSAGE_KEY.WorkoutUntitled);
};
