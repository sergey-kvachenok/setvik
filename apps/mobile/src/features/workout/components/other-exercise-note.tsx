import { View, type ViewStyle } from 'react-native';

import { Icon, type IconName, LabelBox, SmallAction, UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

type Action = {
  readonly testID: string;
  readonly label: string;
  readonly accessibilityLabel?: string;
  readonly onPress: () => void;
};

type Props = {
  readonly testID: string;
  readonly icon: IconName;
  readonly text: string;
  /** What can be done about it: one button stands beside the text, more of them stand under it. */
  readonly actions: readonly [Action, ...Action[]];
  /** It stands in place of «Готово», not before it. */
  readonly isInstead?: boolean;
};

/** Buttons side by side, or one under another where they have no room. */
const ActionsUnder = ({ actions }: Pick<Props, 'actions'>) => {
  const { layout, touch } = useTheme().theme;
  const { gap, actionsTop } = layout.workout.note;
  // Their touch zones meet in the middle of the gap, whichever way they stand, and grow away from each other instead.
  const [near, away] = [gap / 2, touch.minDp];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap, marginTop: actionsTop }}>
      {actions.map((action, at) => (
        <SmallAction
          key={action.testID}
          {...action}
          room={{
            top: at === 0 ? away : near,
            left: at === 0 ? away : near,
            bottom: at === actions.length - 1 ? away : near,
            right: at === actions.length - 1 ? away : near,
          }}
        />
      ))}
    </View>
  );
};

/** What the open exercise says of another one, and what can be done about it (requirements 5.2). */
export const OtherExerciseNote = ({ testID, icon, text, actions, isInstead = false }: Props) => {
  const { theme } = useTheme();
  const { colors, layout } = theme;
  const { note } = layout.workout;
  const { bottom, iconTop, labelLeast } = isInstead ? note.instead : note.before;
  const alignItems = isInstead ? 'flex-start' : 'center';
  const tone = isInstead ? 'text' : 'textSecondary';
  const box: ViewStyle = isInstead
    ? { backgroundColor: colors.surfaceRaised }
    : { borderWidth: layout.border, borderStyle: 'dashed', borderColor: colors.line };
  const [first, ...others] = actions;
  const isBeside = others.length === 0;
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
          <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
            <UiText size="notice" weight="semiBold" tone={tone}>
              {text}
            </UiText>
            {isBeside ? null : <ActionsUnder actions={actions} />}
          </View>
        </View>
      </LabelBox>
      {isBeside ? <SmallAction {...first} /> : null}
    </View>
  );
};
