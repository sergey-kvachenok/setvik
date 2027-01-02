import { MESSAGE_KEY } from '@setvik/shared/i18n';
import {
  exerciseKeyOf,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
  type WorkoutSet,
} from '@setvik/shared/model';
import { hasMaximum } from '@setvik/shared/exercise';
import { isDone, setPlaceOf, unitsOfCard } from '@setvik/shared/workout';
import { type ComponentRef, type RefObject, useState } from 'react';
import { View } from 'react-native';

import { DragHandle } from '@/components/ui';
import { SetList, useSetLooks } from '@/features/exercise';
import { LetterBox } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';
import { readLastTime } from '@/lib/store/history-reader';
import { useAppStore } from '@/lib/store/use-app-store';
import { useShownHistory } from '@/lib/store/use-shown-history';
import { useTheme } from '@/lib/theme/use-theme';

import { useLooksOf } from '../hooks/use-looks-of';
import { useOpenPage } from '../hooks/use-open-page';
import { useStackGestures } from '../hooks/use-stack-gestures';
import { useTimesInProgram } from '../hooks/use-times-in-program';
import { selectIsLocked } from '../lib/read-workout';
import { AddSets } from './add-sets';
import type { Typing } from './current-set';
import { FoldButton } from './fold-button';
import { LastTime } from './last-time';
import { MaximumLine } from './maximum-line';
import { OpenCardTitle } from './open-card-title';
import { OpenPage } from './open-page';
import { StackedSets } from './stacked-sets';
import { WeightHint } from './weight-hint';

type Props = {
  /** Its place in the workout, for its testIDs. */
  readonly place: number;
  readonly name: string;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /**
   * One of a superset: its letter, and whether it is the open exercise. The others that are spread show their
   * sets as rows, and none of them open. Without it the exercise stands alone.
   */
  readonly member?: { readonly letter: string; readonly isOpen: boolean };
  /** The exercise whose timer runs; null: none does. */
  readonly timedId: string | null;
  readonly onOpenCard: (id: string) => void;
  readonly onMenu: (id: string) => void;
  /** Of the open set. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * An exercise with its sets (requirements 5.2): its open set as the top page of a stack, or spread out, a row
 * per set in the list the form of an exercise has. Once every set is done it is spread, until one of them is
 * opened.
 */
export const OpenCard = ({
  place,
  name,
  card,
  sets,
  member,
  timedId,
  onOpenCard,
  onMenu,
  frame,
}: Props) => {
  const t = useMessages();
  const { setList, workout } = useTheme().theme.layout;
  const { open, superset, dots, foot } = workout;
  const looks = useSetLooks(card, unitsOfCard(card));
  const looksOf = useLooksOf(card);
  // As the card opens, so that spreading its sets out reads nothing; it is known when the exercise just entered.
  const inProgram = useTimesInProgram(card);
  const last = useShownHistory(() => readLastTime(exerciseKeyOf(card) ?? '', card, inProgram));
  const isOpen = member?.isOpen ?? true;
  const { setId, isSpread } = useOpenPage(card.workoutId, card.id);
  const { spread, fold, openAt, add, warmUp } = useStackGestures(card);
  const isLocked = useAppStore((state) => selectIsLocked(state, card.id));
  const at = isOpen ? sets.findIndex(({ id }) => id === setId) : -1;
  const set = sets[at];
  // A number that is being typed counts before it is taken, here as in the open set, but in no set opened since.
  const [typed, setTyped] = useState<(Typing & { readonly setId: string }) | null>(null);
  const typing = typed !== null && typed.setId === set?.id ? typed : null;
  const setsAsTyped =
    typing === null
      ? sets
      : sets.map((one) => (one === set ? { ...one, [typing.field]: typing.value } : one));
  const page =
    set === undefined ? null : (
      <OpenPage
        card={card}
        sets={sets}
        set={set}
        looks={looksOf(set)}
        typing={typing}
        onTyping={(now) => {
          setTyped(now === null ? null : { ...now, setId: set.id });
        }}
        isInSuperset={member !== undefined}
        timedId={timedId}
        onOpenCard={onOpenCard}
        onOpenSet={openAt}
        frame={frame}
      />
    );
  // More than one exercise of a superset may be spread, and only one is open.
  const testIdOf = (part: string) => (isOpen ? part : EXERCISE_LIST_TEST_ID.within(place, part));
  const rows = testIdOf(WORKOUT_TEST_ID.Rows);
  const adding = isLocked ? null : (
    <AddSets
      testIdOf={testIdOf}
      card={card}
      sets={setsAsTyped}
      open={at}
      onAdd={add}
      onWarmUp={warmUp}
    />
  );
  const { top, right, bottom, left } =
    member === undefined ? { ...open, left: open.side, right: open.side } : superset.body;
  const isFanned = isSpread || !isOpen;
  const isFoldable = isFanned && (page !== null || !isOpen);
  const isInFoot = !isFanned && sets.length > 1;
  const maximum = hasMaximum(card) ? (
    <MaximumLine
      card={card}
      looks={looks}
      place={isInFoot ? 'foot' : 'line'}
      over={isInFoot ? foot.top : isLocked ? 0 : setList.add.bottom}
      under={isFoldable ? 0 : bottom}
      testID={testIdOf(WORKOUT_TEST_ID.Maximum)}
    />
  ) : null;
  return (
    <View
      style={{
        paddingTop: top,
        paddingRight: right,
        paddingBottom: bottom,
        paddingLeft: left,
        // Without it a phone draws the sheets under the ground of the card: there a view with a ground
        // does not keep the order of its children to itself. The web does, so only a phone shows it.
        isolation: 'isolate',
      }}
    >
      <OpenCardTitle
        lead={
          member === undefined ? (
            <DragHandle
              testID={EXERCISE_LIST_TEST_ID.handle(place)}
              label={t(MESSAGE_KEY.Drag)}
              // The first dot takes the rest of it.
              gap={open.title.gap - dots.zone.first}
            />
          ) : (
            <LetterBox letter={member.letter} />
          )
        }
        name={name}
        card={card}
        sets={sets}
        testIdOf={testIdOf}
        onOpenSet={openAt}
        onMenu={() => {
          onMenu(card.id);
        }}
      />
      {isFanned ? (
        <>
          {last === null ? null : (
            <LastTime
              card={card}
              last={last}
              looks={looks}
              testID={testIdOf(WORKOUT_TEST_ID.LastTime)}
            />
          )}
          <SetList
            testID={rows}
            sets={sets}
            looksOf={looksOf}
            open={at}
            isDone={isDone}
            placeOf={({ id }) => setPlaceOf(sets, id)}
            onOpen={openAt}
          >
            {page}
          </SetList>
          {adding}
          {maximum}
          {isFoldable ? <FoldButton testID={rows} roomUnder={bottom} onPress={fold} /> : null}
        </>
      ) : (
        <>
          <WeightHint card={card} sets={sets} last={last} />
          <StackedSets
            sets={sets}
            at={at}
            onSpread={spread}
            adding={adding}
            maximum={maximum}
            roomUnder={bottom}
          >
            {page}
          </StackedSets>
        </>
      )}
    </View>
  );
};
