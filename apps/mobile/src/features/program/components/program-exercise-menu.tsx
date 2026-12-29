import { MESSAGE_KEY } from '@tally/shared/i18n';
import { APP_ROUTES } from '@tally/shared/model';
import { router } from 'expo-router';
import { useContext } from 'react';

import { OneAtATimeContext } from '@/components/ui';
import { ExerciseMenuSheet, useExerciseName } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';

import { useExerciseGestures } from '../hooks/use-exercise-gestures';
import { readSupersetOf, selectExerciseKey } from '../lib/read-program-workout';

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
  // The sheet goes away under the finger, before what it does: a second fast tap is not for the screen.
  const oneAtATime = useContext(OneAtATimeContext);
  const closing = (act: () => void) => () => {
    oneAtATime(() => {
      onClose();
      act();
    });
  };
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
      onLeave={closing(() => {
        leave(id);
      })}
      onReplace={() => {
        onReplace(id);
      }}
      onEditInLibrary={closing(() => {
        router.push(APP_ROUTES.programExercise({ programWorkoutId, id: key }));
      })}
      onRemove={closing(() => {
        remove(id);
      })}
    />
  );
};
