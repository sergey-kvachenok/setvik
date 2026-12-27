import { hasTime, isOnlySet } from '@tally/shared/exercise';
import { MESSAGE_KEY } from '@tally/shared/i18n';
import {
  exerciseKeyOf,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
  type WorkoutSet,
} from '@tally/shared/model';
import { isDone, isSetHeldUp, isSetLocked, unitsOfCard } from '@tally/shared/workout';
import type { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';

import { DragHandle, ICON, IconButton, UiText } from '@/components/ui';
import { AddSetButton, SetList, useSetLooks } from '@/features/exercise';
import { useMessages } from '@/lib/i18n/use-messages';
import { readLastTime } from '@/lib/store/history-reader';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useOpenPage } from '../hooks/use-open-page';
import { useStackGestures } from '../hooks/use-stack-gestures';
import { selectIsLocked, selectRunningSet } from '../lib/read-workout';
import { CurrentSet } from './current-set';
import { FoldButton } from './fold-button';
import { LastTime } from './last-time';
import { LockedNote } from './locked-note';
import { LockedSetNote } from './locked-set-note';
import { SetDots } from './set-dots';
import { StackedSets } from './stacked-sets';
import { TimedSet } from './timed-set';

type Props = {
  /** Its place in the workout, for the testID of its handle. */
  readonly place: number;
  readonly name: string;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** The exercise whose timer runs; null: none does. */
  readonly timedId: string | null;
  readonly onOpenCard: (id: string) => void;
  readonly onMenu: (id: string) => void;
  /** Of the open set. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * The open exercise (requirements 5.2): its open set as the top page of a stack, or spread out, a row per
 * set in the list the form of an exercise has. Once every set is done it is spread, until one of them is
 * opened.
 */
export const OpenCard = ({
  place,
  name,
  card,
  sets,
  timedId,
  onOpenCard,
  onMenu,
  frame,
}: Props) => {
  const t = useMessages();
  const { title, top, side, bottom } = useTheme().theme.layout.workout.open;
  const looks = useSetLooks(card, unitsOfCard(card));
  // As the card opens, so that spreading its sets out reads nothing; it is known when the exercise just entered.
  const last = readLastTime(exerciseKeyOf(card) ?? '', card);
  const { setId, isSpread } = useOpenPage(card.workoutId, card.id);
  const { spread, fold, openAt, add } = useStackGestures(card);
  const running = useAppStore(selectRunningSet);
  const isLocked = useAppStore((state) => selectIsLocked(state, card.id));
  const at = sets.findIndex(({ id }) => id === setId);
  const set = sets[at];
  const runningAt = sets.findIndex(({ id }) => id === running?.id);
  const isReadOnly = isLocked || (set !== undefined && isSetLocked(set, running));
  // One of the same superset may be prepared while another one runs, and done once that is over.
  const isWaiting =
    isReadOnly || (set !== undefined && !isDone(set) && isSetHeldUp(set.id, running?.id ?? null));
  const waitingNote =
    !isWaiting || timedId === null ? null : timedId !== card.id ? (
      <LockedNote timedId={timedId} isSet={running !== undefined} onOpen={onOpenCard} />
    ) : (
      <LockedSetNote
        number={runningAt + 1}
        onOpen={() => {
          openAt(runningAt);
        }}
      />
    );
  const page =
    set === undefined ? null : hasTime(card) && !isDone(set) && waitingNote === null ? (
      <TimedSet
        key={set.id}
        card={card}
        set={set}
        index={at}
        count={sets.length}
        looks={looks}
        frame={frame}
      />
    ) : (
      // Another set is another gesture: nothing typed or held goes over to it.
      <CurrentSet
        key={set.id}
        card={card}
        set={set}
        index={at}
        looks={looks}
        isOnly={isOnlySet(sets)}
        waitingNote={waitingNote}
        isReadOnly={isReadOnly}
        onOpenCard={onOpenCard}
        frame={frame}
      />
    );
  return (
    <View
      style={{
        paddingTop: top,
        paddingHorizontal: side,
        paddingBottom: bottom,
        // Without it a phone draws the sheets under the ground of the card: there a view with a ground
        // does not keep the order of its children to itself. The web does, so only a phone shows it.
        isolation: 'isolate',
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: title.gap,
          minHeight: title.top + title.minHeight + title.bottom,
          paddingTop: title.top,
          paddingBottom: title.bottom,
          paddingLeft: title.left,
        }}
      >
        <DragHandle testID={WORKOUT_TEST_ID.handle(place)} label={t(MESSAGE_KEY.Drag)} />
        {/* No touch is the name's: the zone of the handle goes over its beginning. */}
        <View pointerEvents="none" style={{ flex: 1, minWidth: 0 }}>
          <UiText size="openCard" weight="heading" heading>
            {name}
          </UiText>
        </View>
        <SetDots sets={sets} />
        <IconButton
          testID={WORKOUT_TEST_ID.Menu}
          icon={ICON.More}
          label={t(MESSAGE_KEY.MenuOpen)}
          onPress={() => {
            onMenu(card.id);
          }}
        />
      </View>
      {isSpread ? (
        <>
          {last === null ? null : <LastTime card={card} last={last} looks={looks} />}
          <SetList
            testID={WORKOUT_TEST_ID.Rows}
            sets={sets}
            looks={looks}
            open={at}
            isDone={isDone}
            onOpen={openAt}
          >
            {page}
          </SetList>
          {isLocked ? null : (
            <AddSetButton testID={WORKOUT_TEST_ID.Rows} sets={sets} open={at} onPress={add} />
          )}
          {page === null ? null : <FoldButton onPress={fold} />}
        </>
      ) : (
        <StackedSets sets={sets} at={at} looks={looks} onSpread={spread}>
          {page}
        </StackedSets>
      )}
    </View>
  );
};
