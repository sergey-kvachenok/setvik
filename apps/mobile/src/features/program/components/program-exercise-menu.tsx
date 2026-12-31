import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { APP_ROUTES } from '@setvik/shared/model';
import { router } from 'expo-router';

import { ExerciseMenuSheet, useExerciseName } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';
import { selectExerciseKey } from '@/lib/store/program-selectors';
import { useAppStore } from '@/lib/store/use-app-store';

import { useExerciseGestures } from '../hooks/use-exercise-gestures';
import { readSupersetOf } from '../lib/read-program-workout';

type Props = {
  readonly programWorkoutId: string;
  readonly id: string;
  readonly onClose: () => void;
  readonly onReplace: (id: string) => void;
  readonly onSuperset: (id: string) => void;
};

/** «⋯» of an exercise of a program workout (requirements 6.2); nothing once it was taken out of it. */
export const ProgramExerciseMenu = ({
  programWorkoutId,
  id,
  onClose,
  onReplace,
  onSuperset,
}: Props) => {
  const t = useMessages();
  const key = useAppStore((state) => selectExerciseKey(state, id));
  const name = useExerciseName(key);
  const isInSuperset = useAppStore((state) => readSupersetOf(state, id).length > 0);
  const { leave, remove } = useExerciseGestures(programWorkoutId);
  if (key === null) return null;
  return (
    <ExerciseMenuSheet
      name={name}
      isInSuperset={isInSuperset}
      hint={t(MESSAGE_KEY.ProgramEditInLibraryHint)}
      onClose={onClose}
      onSuperset={() => {
        onSuperset(id);
      }}
      onLeave={() => {
        leave(id);
      }}
      onReplace={() => {
        onReplace(id);
      }}
      onEditInLibrary={() => {
        router.push(APP_ROUTES.programExercise({ programWorkoutId, id: key }));
      }}
      onRemove={() => {
        remove(id);
      }}
    />
  );
};
