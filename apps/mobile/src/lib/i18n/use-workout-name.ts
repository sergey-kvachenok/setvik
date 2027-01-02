import { MESSAGE_KEY } from '@setvik/shared/i18n';
import type { Workout } from '@setvik/shared/model';

import { useMessages } from './use-messages';

/** What a workout is called on a screen: as the workout of a program it was started from was, or «Тренировка». */
export const useWorkoutName = (): ((
  programWorkoutName: Workout['programWorkoutName'],
) => string) => {
  const t = useMessages();
  return (programWorkoutName) => programWorkoutName ?? t(MESSAGE_KEY.WorkoutUntitled);
};
