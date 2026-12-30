import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import { isSuperset } from '@setvik/shared/workout';
import { type ReactNode, useCallback, useMemo } from 'react';
import { View } from 'react-native';

import { AddButton, SortableColumn, takeFocusedField, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import type { BlockIds } from '../lib/block-ids';
import { DropTarget } from './drop-target';

type Props = {
  /** The exercises in their order, those of a superset together; the same lists until that changes. */
  readonly blocks: readonly BlockIds[];
  /** An exercise that is drawn as a card, though it stands alone; null: there is none. */
  readonly cardId: string | null;
  /** What stands in the list as one; `place` is of its first exercise. The same function until it draws another thing. */
  readonly renderBlock: (ids: BlockIds, place: number, isLifted: boolean) => ReactNode;
  /** A drag that ended over another order, and what was dragged: a superset by its first exercise. */
  readonly onOrder: (order: readonly string[], draggedId: string) => void;
  /** An exercise dragged onto another one. */
  readonly onJoin: (id: string, withId: string) => void;
  readonly onAdd: () => void;
};

/** The exercises and the supersets of a list, each dragged by its ⠿, and «+ Упражнение» (requirements 5.2, 5.6, 6.2). */
export const ExerciseFeed = ({ blocks, cardId, renderBlock, onOrder, onJoin, onAdd }: Props) => {
  const t = useMessages();
  const { empty, add } = useTheme().theme.layout.workout;
  // A superset is one element of the list, by its first exercise.
  const ids = useMemo(() => blocks.map(([id = '']) => id), [blocks]);
  const blockOf = useCallback((id: string) => blocks[ids.indexOf(id)] ?? [id], [blocks, ids]);
  const reorder = useCallback(
    (firsts: readonly string[], draggedId: string) => {
      onOrder(firsts.flatMap(blockOf), draggedId);
    },
    [onOrder, blockOf],
  );
  const renderItem = useCallback(
    (id: string, isLifted: boolean) =>
      renderBlock(blockOf(id), blocks.flat().indexOf(id), isLifted),
    [renderBlock, blockOf, blocks],
  );
  // Two exercises that are rows and neighbours have a line between them.
  const isRow = useCallback(
    (id: string) => id !== cardId && !isSuperset(blockOf(id)),
    [cardId, blockOf],
  );
  const isLined = useCallback(
    (over: string, under: string) => isRow(over) && isRow(under),
    [isRow],
  );
  // A superset is dragged only to another place: it joins nothing (requirements 5.6).
  const onto = {
    isFor: (id: string) => !isSuperset(blockOf(id)),
    onDrop: onJoin,
    renderTarget: (id: string) => <DropTarget isCard={!isRow(id)} />,
  };
  return (
    <View>
      {ids.length > 0 ? null : (
        <View
          style={{
            paddingTop: empty.top,
            paddingHorizontal: empty.side,
            paddingBottom: empty.bottom,
          }}
        >
          <UiText testID={EXERCISE_LIST_TEST_ID.Empty} tone="textSecondary">
            {t(MESSAGE_KEY.WorkoutAddFirst)}
          </UiText>
        </View>
      )}
      <SortableColumn
        ids={ids}
        renderItem={renderItem}
        isLined={isLined}
        onReorder={reorder}
        onto={onto}
      />
      <View style={{ paddingTop: add.top, paddingBottom: add.bottom }}>
        <AddButton
          testID={EXERCISE_LIST_TEST_ID.Add}
          place="card"
          label={t(MESSAGE_KEY.WorkoutAdd)}
          accessibilityLabel={t(MESSAGE_KEY.WorkoutAddTitle)}
          onPress={() => {
            if (takeFocusedField()) onAdd();
          }}
        />
      </View>
    </View>
  );
};
