import { APP_ROUTES } from '@setvik/shared/model';
import { router } from 'expo-router';

import { AddExerciseSheet, type EntryPlace } from '@/features/exercise-list';
import { selectExerciseKey } from '@/lib/store/program-selectors';
import { useAppStore } from '@/lib/store/use-app-store';

import { useEnterProgram } from '../hooks/use-enter-program';

type Props = {
  readonly programWorkoutId: string;
  readonly entry: EntryPlace;
  readonly onClose: () => void;
};

/** The sheet of the library for a place of a program workout. */
export const AddProgramExercise = ({ programWorkoutId, entry, onClose }: Props) => {
  const { add } = useEnterProgram(programWorkoutId, entry);
  const other = entry.replacedId ?? entry.partnerId ?? '';
  const exerciseKey = useAppStore((state) => selectExerciseKey(state, other));
  return (
    <AddExerciseSheet
      entry={entry}
      exerciseKey={exerciseKey}
      onClose={onClose}
      onPick={add}
      onCreate={(name) => {
        router.push(APP_ROUTES.newProgramExercise({ programWorkoutId, name, ...entry }));
      }}
    />
  );
};
