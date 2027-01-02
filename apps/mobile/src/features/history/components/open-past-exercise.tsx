import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import { isNumberKept, setPlaceOf } from '@setvik/shared/workout';
import type { ComponentRef, ReactElement, RefObject } from 'react';
import { View } from 'react-native';

import { feedCardLook, foldIconOf, IconButton, PART_TEST_ID } from '@/components/ui';
import { AddSetButton, OpenSet, SetList, useLooksOf, useSetTitle } from '@/features/exercise';
import { CardTop } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import type { PastGestures } from '../hooks/use-past-gestures';

const SETS = HISTORY_TEST_ID.Sets;

type Props = {
  readonly sign: ReactElement;
  readonly name: string;
  readonly card: WorkoutExercise;
  /** The done ones; that they are is said of none, for only these are shown. */
  readonly sets: readonly WorkoutSet[];
  /** The open one; null: none is. */
  readonly setId: string | null;
  /** Whether one more may be added. */
  readonly hasRoom: boolean;
  readonly gestures: PastGestures;
  /** What the screen brings into view when another set is opened. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
  readonly testID: string;
};

/** An exercise of a past workout with its sets in the one editor of sets (requirements 4.6, 7.1), as its card records them. */
export const OpenPastExercise = ({
  sign,
  name,
  card,
  sets,
  setId,
  hasRoom,
  gestures,
  frame,
  testID,
}: Props) => {
  const t = useMessages();
  const { theme } = useTheme();
  const { top, side, bottom } = theme.layout.workout.open;
  const looksOf = useLooksOf(card);
  const titleOf = useSetTitle();
  const at = sets.findIndex(({ id }) => id === setId);
  const set = sets[at];
  const place = set && setPlaceOf(sets, set.id);
  return (
    <View
      testID={testID}
      style={[
        feedCardLook(theme),
        { paddingTop: top, paddingHorizontal: side, paddingBottom: bottom },
      ]}
    >
      <CardTop
        lead={sign}
        name={name}
        end={
          <IconButton
            testID={PART_TEST_ID.toggle(SETS)}
            icon={foldIconOf(true)}
            label={t(MESSAGE_KEY.Fold)}
            isOpen
            onPress={gestures.fold}
          />
        }
      />
      <SetList
        testID={SETS}
        sets={sets}
        looksOf={looksOf}
        open={at}
        placeOf={({ id }) => setPlaceOf(sets, id)}
        onOpen={(index) => {
          gestures.openSet(card.id, sets[index]?.id ?? null);
        }}
      >
        {set && place ? (
          <View ref={frame} collapsable={false}>
            <OpenSet
              testID={PART_TEST_ID.open(SETS)}
              set={set}
              title={titleOf(place, false)}
              looks={looksOf(set)}
              onChange={({ field }, value) => gestures.change(set.id, field, value)}
              isRequired={(field) => isNumberKept(card, set, field)}
              onRemove={() => {
                gestures.remove(card.id, sets, set.id);
              }}
            />
          </View>
        ) : null}
      </SetList>
      <AddSetButton
        testID={SETS}
        hasRoom={hasRoom}
        isUnderOpen={at === sets.length - 1}
        onPress={() => {
          gestures.add(card.id);
        }}
      />
    </View>
  );
};
