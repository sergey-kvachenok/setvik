import { View, type ViewStyle } from 'react-native';

import { Icon, type IconName, LabelBox, SmallAction, UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly testID: string;
  readonly icon: IconName;
  readonly text: string;
  /** The button, which opens the other exercise. */
  readonly action: {
    readonly testID: string;
    readonly label: string;
    readonly accessibilityLabel?: string;
    readonly onPress: () => void;
  };
  /** It stands in place of «Готово», not before it. */
  readonly isInstead?: boolean;
};

/** What the open exercise says of another one, and the way to that one (requirements 5.2). */
export const OtherExerciseNote = ({ testID, icon, text, action, isInstead = false }: Props) => {
  const { theme } = useTheme();
  const { colors, layout } = theme;
  const { note } = layout.workout;
  const { bottom, iconTop, labelLeast } = isInstead ? note.instead : note.before;
  const alignItems = isInstead ? 'flex-start' : 'center';
  const tone = isInstead ? 'text' : 'textSecondary';
  const box: ViewStyle = isInstead
    ? { backgroundColor: colors.surfaceRaised }
    : { borderWidth: layout.border, borderStyle: 'dashed', borderColor: colors.line };
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems,
        gap: note.gap,
        marginTop: note.top,
        marginBottom: bottom,
        paddingVertical: note.vertical,
        paddingHorizontal: note.side,
        borderRadius: note.radius,
        ...box,
      }}
    >
      <LabelBox least={labelLeast}>
        <View style={{ flexDirection: 'row', alignItems, gap: note.gap }}>
          {/* In a view of its own the text alone gives way. */}
          <View style={{ marginTop: iconTop }}>
            <Icon name={icon} color={colors[tone]} size="value" />
          </View>
          <UiText
            size="notice"
            weight="semiBold"
            tone={tone}
            style={{ flexShrink: 1, minWidth: 0 }}
          >
            {text}
          </UiText>
        </View>
      </LabelBox>
      <SmallAction {...action} />
    </View>
  );
};
