import { isSuperset } from '@setvik/shared/workout';
import { useCallback } from 'react';

import { type BlockIds, ExerciseFeed, RowFrame } from '@/features/exercise-list';
import { useAppValue } from '@/lib/store/use-app-store';

import { useExerciseGestures } from '../hooks/use-exercise-gestures';
import { readExerciseBlocks } from '../lib/read-program-workout';
import { ExerciseLine } from './exercise-line';
import { ProgramSuperset } from './program-superset';

type Props = {
  readonly programWorkoutId: string;
  readonly onAdd: () => void;
  /** A tap on an exercise. */
  readonly onOpen: (id: string) => void;
  readonly onMenu: (id: string) => void;
};

/** The exercises of a program workout and its supersets (requirements 6.2). */
export const ProgramFeed = ({ programWorkoutId, onAdd, onOpen, onMenu }: Props) => {
  const blocks = useAppValue((state): readonly BlockIds[] =>
    readExerciseBlocks(state, programWorkoutId).map((block) => block.map(({ id }) => id)),
  );
  const { order, join } = useExerciseGestures(programWorkoutId);
  const renderBlock = useCallback(
    (ids: BlockIds, place: number, isLifted: boolean) => {
      const [id = ''] = ids;
      const props = { place, isLifted };
      const taps = { onOpen, onMenu };
      return isSuperset(ids) ? (
        <ProgramSuperset ids={ids} {...taps} {...props} />
      ) : (
        <RowFrame {...props}>
          <ExerciseLine id={id} place={place} letter={null} {...taps} />
        </RowFrame>
      );
    },
    [onOpen, onMenu],
  );
  return (
    <ExerciseFeed
      blocks={blocks}
      cardId={null}
      renderBlock={renderBlock}
      onOrder={order}
      onJoin={join}
      onAdd={onAdd}
    />
  );
};
