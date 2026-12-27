import { requireNativeModule } from 'expo';

import type { WorkoutQuestionModule } from './workout-question';

/** Every Android build has it: one without it does not start. */
export const workoutQuestion: WorkoutQuestionModule | null =
  requireNativeModule<WorkoutQuestionModule>('WorkoutQuestion');
