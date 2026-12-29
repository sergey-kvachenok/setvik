import { isSuperset } from '@tally/shared/workout';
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
  readonly onMenu: (id: string) => void;
};

/** The exercises of a program workout and its supersets, with nothing to do in them (requirements 6.2). */
export const ProgramFeed = ({ programWorkoutId, onAdd, onMenu }: Props) => {
  const blocks = useAppValue((state): readonly BlockIds[] =>
    readExerciseBlocks(state, programWorkoutId).map((block) => block.map(({ id }) => id)),
  );
  const { order, join } = useExerciseGestures(programWorkoutId);
  const renderBlock = useCallback(
    (ids: BlockIds, place: number, isLifted: boolean) => {
      const [id = ''] = ids;
      const props = { place, isLifted };
      return isSuperset(ids) ? (
        <ProgramSuperset ids={ids} onMenu={onMenu} {...props} />
      ) : (
        <RowFrame {...props}>
          <ExerciseLine id={id} place={place} letter={null} onMenu={onMenu} />
        </RowFrame>
      );
    },
    [onMenu],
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
