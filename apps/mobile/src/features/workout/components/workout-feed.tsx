import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { type ComponentRef, useCallback, useRef } from 'react';
import { View } from 'react-native';

import { AddButton, SortableColumn, takeFocusedField, UiText, useReveal } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useOpenCard } from '../hooks/use-open-card';
import { useOpenPage } from '../hooks/use-open-page';
import { useOrderCards } from '../hooks/use-order-cards';
import { useOpenedId } from '../hooks/workout-ui-store';
import { selectCardIds, selectOpenCardId } from '../lib/read-workout';
import { WorkoutCard } from './workout-card';

type Props = {
  readonly workoutId: string;
  readonly onAdd: () => void;
  /** «⋯» of the open exercise. */
  readonly onMenu: (cardId: string) => void;
};

/** The exercises of the workout, one of them open, and «+ Упражнение». */
export const WorkoutFeed = ({ workoutId, onAdd, onMenu }: Props) => {
  const t = useMessages();
  const { empty, add } = useTheme().theme.layout.workout;
  const openedId = useOpenedId();
  const ids = useAppStore((state) => selectCardIds(state, workoutId));
  const openId = useAppStore((state) => selectOpenCardId(state, workoutId, openedId));
  const { setId, isSpread } = useOpenPage(workoutId, openId);
  const frame = useRef<ComponentRef<typeof View>>(null);
  // Spreading the sets out moves the open one too.
  useReveal(setId === null ? null : `${setId} ${String(isSpread)}`, frame);
  const open = useOpenCard(workoutId);
  const order = useOrderCards(workoutId);
  const renderCard = useCallback(
    (id: string, isLifted: boolean) => (
      <WorkoutCard
        id={id}
        place={ids.indexOf(id)}
        isOpen={id === openId}
        isLifted={isLifted}
        onOpen={open}
        onMenu={onMenu}
        frame={frame}
      />
    ),
    [ids, openId, open, onMenu],
  );
  // Two closed ones that are neighbours have a line between them, and the open one is a card.
  const isLined = useCallback(
    (over: string, under: string) => over !== openId && under !== openId,
    [openId],
  );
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
      <SortableColumn ids={ids} renderItem={renderCard} isLined={isLined} onReorder={order} />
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
