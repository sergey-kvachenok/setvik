import { type MessageKey, setsDoneMessage } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@tally/shared/model';
import { isCardDone, unitsOfCard } from '@tally/shared/workout';
import { View } from 'react-native';

import { LabelBox, TapArea, UiText } from '@/components/ui';
import { useSetLooks } from '@/features/exercise';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useSetsSaid } from '../hooks/use-sets-said';
import { progressOf } from '../lib/read-workout';
import { FoldArrow } from './fold-arrow';
import { LetterBox } from './letter-box';
import { SetDots } from './set-dots';
import { SetsInLine } from './sets-in-line';

type Props = {
  /** Its place in the workout, for its testIDs. */
  readonly place: number;
  readonly letter: string;
  readonly name: string;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** Its superset is open: the line has its sets too, and a tap spreads them out. */
  readonly isSpreadable: boolean;
  /** What TalkBack says of its timer; null: none runs. */
  readonly timerKey: MessageKey | null;
  readonly onPress: () => void;
};

/** An exercise of a superset as one row: its letter, its name and how far it is; grey once it is finished. */
export const MemberLine = ({
  place,
  letter,
  name,
  card,
  sets,
  isSpreadable,
  timerKey,
  onPress,
}: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const saidOf = useSetsSaid();
  const { line } = useTheme().theme.layout.workout.superset;
  const looks = useSetLooks(card, unitsOfCard(card));
  const said = [
    `${letter}. ${name}`,
    format(setsDoneMessage(progressOf(sets))),
    ...(timerKey === null ? [] : [t(timerKey)]),
  ].join(', ');
  return (
    <TapArea
      testID={WORKOUT_TEST_ID.card(place)}
      accessibilityLabel={isSpreadable ? `${said}. ${saidOf(sets, looks)}` : said}
      {...(isSpreadable && { accessibilityState: { expanded: false } })}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: line.gap,
        minHeight: line.minHeight,
        paddingVertical: line.vertical,
        paddingRight: line.right,
        paddingLeft: line.left,
      }}
    >
      <LetterBox letter={letter} />
      {/* With a large font the dots go under what they stand beside. */}
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: line.gap,
        }}
      >
        <LabelBox least={line.nameLeast}>
          <UiText size="item" weight="bold" tone={isCardDone(sets) ? 'textSecondary' : 'text'}>
            {name}
          </UiText>
          {isSpreadable ? (
            <View style={{ flexDirection: 'row' }}>
              <SetsInLine sets={sets} looks={looks} />
            </View>
          ) : null}
        </LabelBox>
        <SetDots sets={sets} />
      </View>
      {isSpreadable ? <FoldArrow isOpen={false} tone="text" /> : null}
    </TapArea>
  );
};
