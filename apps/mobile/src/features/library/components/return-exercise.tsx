import { LIBRARY_TEST_ID } from '@setvik/shared/model';

import { ReturnButton } from '@/components/return-button';
import { newUuid } from '@/lib/store/new-uuid';
import { readNamedExercise } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { returnExercise } from '../lib/return-commands';

type Props = { readonly id: string; readonly name: string };

/** «Вернуть» at the end of a row of an exercise that is in the archive by itself. */
export const ReturnExercise = ({ id, name }: Props) => {
  const gesture = useGesture();
  return (
    <ReturnButton
      testID={LIBRARY_TEST_ID.returnExercise(id)}
      name={name}
      onPress={() => {
        const exercise = readAppState((state) => readNamedExercise(state, id));
        gesture(returnExercise(exercise, newUuid()));
      }}
    />
  );
};
