import { exerciseKeyOf } from '@setvik/shared/model';

import { type ListedPartner, SupersetSheet } from '@/features/exercise-list';
import { selectExerciseKey } from '@/lib/store/program-selectors';
import { useAppStore, useAppValue } from '@/lib/store/use-app-store';

import { useExerciseGestures } from '../hooks/use-exercise-gestures';
import { readJoinable } from '../lib/read-program-workout';

type Props = {
  readonly programWorkoutId: string;
  readonly id: string;
  readonly onClose: () => void;
  /** «+ Из библиотеки»: the sheet of the library comes in the place of this one. */
  readonly onLibrary: (id: string) => void;
};

/** «Суперсет с…» of an exercise of a program workout. */
export const ProgramSupersetWith = ({ programWorkoutId, id, onClose, onLibrary }: Props) => {
  const { join } = useExerciseGestures(programWorkoutId);
  const partners = useAppValue((state): readonly ListedPartner[] =>
    readJoinable(state, id).map(({ row, ...where }) => ({
      ...where,
      id: row.id,
      type: null,
      exerciseKey: exerciseKeyOf(row),
    })),
  );
  return (
    <SupersetSheet
      exerciseKey={useAppStore((state) => selectExerciseKey(state, id))}
      partners={partners}
      onClose={onClose}
      onJoin={(partnerId) => {
        join(id, partnerId);
      }}
      onLibrary={() => {
        onLibrary(id);
      }}
    />
  );
};
