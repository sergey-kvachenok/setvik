import { MESSAGE_KEY, weightMessage } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import type { PastTime } from '@setvik/shared/workout';
import { View } from 'react-native';

import { Icon, ICON, IconButton, LabelBox, SmallAction, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useWeightHint } from '../hooks/use-weight-hint';

type Props = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  readonly last: PastTime | null;
};

/** «В прошлый раз все повторы сделаны», with «Взять 105 кг» and «✕» (requirements 5.2); nothing while none is offered. */
export const WeightHint = (props: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { colors, layout } = useTheme().theme;
  const { weight, take, hide } = useWeightHint(props);
  if (weight === null) return null;
  const { hint } = layout.workout;
  // What is under it begins with a space of its own, which is a part of this one.
  const bottom = hint.bottom - layout.setList.open.vertical;
  // The touch zones of the two buttons meet in the middle of the gap.
  const near = hint.gap / 2;
  return (
    <View
      testID={WORKOUT_TEST_ID.WeightHint}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: hint.gap,
        marginTop: hint.top,
        marginHorizontal: -hint.outside,
        marginBottom: bottom,
        paddingVertical: hint.vertical,
        paddingRight: hint.right,
        paddingLeft: hint.left,
        borderRadius: hint.radius,
        backgroundColor: colors.accentSecondary,
      }}
    >
      <LabelBox least={hint.labelLeast}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: hint.gap }}>
          {/* In a view of its own the text alone gives way. */}
          <View>
            <Icon name={ICON.Trend} color={colors.onAccentSecondary} size="value" />
          </View>
          <UiText
            size="caption"
            weight="semiBold"
            tone="onAccentSecondary"
            style={{ flexShrink: 1 }}
          >
            {t(MESSAGE_KEY.WeightHint)}
          </UiText>
        </View>
      </LabelBox>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: hint.gap, maxWidth: '100%' }}>
        <View style={{ flexShrink: 1 }}>
          <SmallAction
            testID={WORKOUT_TEST_ID.TakeWeight}
            label={format({
              key: MESSAGE_KEY.WeightHintTake,
              params: { weight: weightMessage(weight, props.card.weightUnit) },
            })}
            look="beside"
            room={{ right: near }}
            onPress={take}
          />
        </View>
        <IconButton
          testID={WORKOUT_TEST_ID.HideWeightHint}
          icon={ICON.Close}
          label={t(MESSAGE_KEY.WeightHintHide)}
          size="inNote"
          tone="onAccentSecondary"
          room={{ left: near }}
          onPress={hide}
        />
      </View>
    </View>
  );
};
