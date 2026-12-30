import { APP_ROUTES } from '@setvik/shared/model';
import { router } from 'expo-router';

import { AddExerciseSheet, type EntryPlace } from '@/features/exercise-list';

import { useCardKey } from '../hooks/use-card';
import { useEnterWorkout } from '../hooks/use-enter-workout';

type Props = {
  readonly workoutId: string;
  readonly entry: EntryPlace;
  readonly onClose: () => void;
};

/** The sheet of the library for a place of the running workout. */
export const AddCard = ({ workoutId, entry, onClose }: Props) => {
  const { add } = useEnterWorkout(workoutId, entry);
  const { replacedId, partnerId } = entry;
  return (
    <AddExerciseSheet
      entry={entry}
      exerciseKey={useCardKey(replacedId ?? partnerId ?? '')}
      onClose={onClose}
      onPick={add}
      onCreate={(name) => {
        router.push(APP_ROUTES.newWorkoutExercise({ workoutId, name, ...entry }));
      }}
    />
  );
};
