import { NO_NUMBER } from '@/components/ui';
import { useExerciseField } from '@/features/library';

/** The name the library has now for an exercise by its key there; null: there is no such exercise. */
export const useExerciseName = (key: string | null): string =>
  useExerciseField(key ?? '', 'name') ?? NO_NUMBER;
