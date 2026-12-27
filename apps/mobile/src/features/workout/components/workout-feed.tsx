import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { isSuperset } from '@tally/shared/workout';
import { type ComponentRef, useCallback, useMemo, useRef } from 'react';
import { View } from 'react-native';

import { AddButton, SortableColumn, takeFocusedField, UiText, useReveal } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useBlocks } from '../hooks/use-blocks';
import { useOpenCard } from '../hooks/use-open-card';
import { useOpenPage } from '../hooks/use-open-page';
import { useOrderCards } from '../hooks/use-order-cards';
import { useSupersetGestures } from '../hooks/use-superset-gestures';
import { useOpenedId } from '../hooks/workout-ui-store';
import { selectOpenCardId } from '../lib/read-workout';
import { DropTarget } from './drop-target';
import { WorkoutBlock } from './workout-block';

type Props = {
  readonly workoutId: string;
  readonly onAdd: () => void;
  /** «⋯» of the open exercise. */
  readonly onMenu: (cardId: string) => void;
};

/** The exercises of the workout and its supersets, one exercise open, and «+ Упражнение». */
export const WorkoutFeed = ({ workoutId, onAdd, onMenu }: Props) => {
  const t = useMessages();
  const { empty, add } = useTheme().theme.layout.workout;
  const openedId = useOpenedId();
  const blocks = useBlocks(workoutId);
  // A superset is one element of the list, by its first exercise.
  const ids = useMemo(() => blocks.map(([id = '']) => id), [blocks]);
  const blockOf = useCallback((id: string) => blocks[ids.indexOf(id)] ?? [id], [blocks, ids]);
  const openId = useAppStore((state) => selectOpenCardId(state, workoutId, openedId));
  const { setId, isSpread } = useOpenPage(workoutId, openId);
  const frame = useRef<ComponentRef<typeof View>>(null);
  // Spreading the sets out moves the open one too.
  useReveal(setId === null ? null : `${setId} ${String(isSpread)}`, frame);
  const open = useOpenCard(workoutId);
  const order = useOrderCards(workoutId);
  const reorder = useCallback(
    (firsts: readonly string[]) => {
      order(firsts.flatMap(blockOf));
    },
    [order, blockOf],
  );
  const renderBlock = useCallback(
    (id: string, isLifted: boolean) => (
      <WorkoutBlock
        ids={blockOf(id)}
        workoutId={workoutId}
        place={blocks.flat().indexOf(id)}
        openId={openId}
        isLifted={isLifted}
        onOpen={open}
        onMenu={onMenu}
        frame={frame}
      />
    ),
    [blockOf, workoutId, blocks, openId, open, onMenu],
  );
  // Two closed exercises that are neighbours have a line between them; the open one and a superset are cards.
  const isRow = useCallback(
    (id: string) => id !== openId && !isSuperset(blockOf(id)),
    [openId, blockOf],
  );
  const isLined = useCallback(
    (over: string, under: string) => isRow(over) && isRow(under),
    [isRow],
  );
  const { join } = useSupersetGestures(workoutId);
  // A superset is dragged only to another place: it joins nothing (requirements 5.6).
  const onto = {
    isFor: (id: string) => !isSuperset(blockOf(id)),
    onDrop: join,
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
          <UiText testID={WORKOUT_TEST_ID.Empty} tone="textSecondary">
            {t(MESSAGE_KEY.WorkoutAddFirst)}
          </UiText>
        </View>
      )}
      <SortableColumn
        ids={ids}
        renderItem={renderBlock}
        isLined={isLined}
        onReorder={reorder}
        onto={onto}
      />
      <View style={{ paddingTop: add.top, paddingBottom: add.bottom }}>
        <AddButton
          testID={WORKOUT_TEST_ID.Add}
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
