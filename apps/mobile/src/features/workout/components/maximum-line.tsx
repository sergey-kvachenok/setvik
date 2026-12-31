import { maximumShown } from '@setvik/shared/exercise';
import { howMaximumMessage, MESSAGE_KEY, weightMessage } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutExercise } from '@setvik/shared/model';
import { memo, useContext, useState } from 'react';
import { View } from 'react-native';

import {
  InfoButton,
  OneAtATimeContext,
  PART_TEST_ID,
  takeFocusedField,
  UiText,
} from '@/components/ui';
import type { SetFieldLook } from '@/features/exercise';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useStrongest } from '../hooks/use-strongest';
import { MaximumSheet } from './maximum-sheet';

type Props = {
  readonly card: WorkoutExercise;
  readonly looks: readonly SetFieldLook[];
  /** In the foot of the stack, beside the arrow, or in a line of its own. */
  readonly place: 'foot' | 'line';
  /** What is free of other controls over it and under it, for the touch zone of ⓘ. */
  readonly over: number;
  readonly under: number;
  readonly testID: string;
};

/**
 * «Расч. максимум 118 кг ⓘ» (requirements 5.2): the best estimated maximum of the exercise over all time, today too, in the
 * units of the card; ⓘ says how it is calculated. Nothing until the exercise was done once. It follows the sets by itself, so
 * another number draws only this line.
 */
export const MaximumLine = memo(function MaximumLine({
  card,
  looks,
  place,
  over,
  under,
  testID,
}: Props) {
  useRenderProbe('MaximumLine');
  const t = useMessages();
  const format = useFormatMessage();
  const { theme } = useTheme();
  const oneAtATime = useContext(OneAtATimeContext);
  const [isExplained, setExplained] = useState(false);
  const strongest = useStrongest(card);
  const today = useAppStore((state) => selectRunningWorkout(state)?.localDay);
  const shown = strongest && maximumShown(strongest.set, card.weightUnit);
  if (strongest === null || shown === null || today === undefined) return null;
  const { foot, maximum } = theme.layout.workout;
  const weight = format(weightMessage(shown.maximum, card.weightUnit));
  // The sign is as high as the text; in the foot, which is higher, it has the half of what is left on either side.
  const inFoot = (foot.minHeight - theme.layout.icon.size.end) / 2;
  // In a line of its own the larger of the two spaces over it counts, not both.
  const top = Math.max(0, maximum.top - over);
  const own = place === 'line' ? { top, bottom: maximum.bottom } : { top: inFoot, bottom: inFoot };
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
        place === 'line' && {
          marginTop: top,
          marginBottom: maximum.bottom,
          paddingHorizontal: maximum.side,
        },
      ]}
    >
      <UiText
        testID={testID}
        size="caption"
        weight="semiBold"
        tone="textSecondary"
        said={`${t(MESSAGE_KEY.MaximumFull)} ${weight}`}
        style={{ flexShrink: 1 }}
      >
        {`${t(MESSAGE_KEY.MaximumShort)} `}
        <UiText size="caption" weight="bold">
          {weight}
        </UiText>
      </UiText>
      <InfoButton
        testID={PART_TEST_ID.action(testID)}
        label={format(howMaximumMessage())}
        room={{ top: over + own.top, bottom: under + own.bottom }}
        onPress={() => {
          oneAtATime(() => {
            if (takeFocusedField()) setExplained(true);
          });
        }}
      />
      {isExplained ? (
        <MaximumSheet
          testID={WORKOUT_TEST_ID.MaximumSheet}
          set={strongest.set}
          localDay={strongest.localDay}
          today={today}
          shown={shown}
          unit={card.weightUnit}
          looks={looks}
          onClose={() => {
            setExplained(false);
          }}
        />
      ) : null}
    </View>
  );
});
