import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { Icon } from './icon';
import { ICON } from './icon-shapes';
import { inactiveLabel } from './inactive-label';
import { TapArea } from './tap-area';
import { UiText } from './ui-text';

type Props = {
  readonly name: string;
  /** What it holds, under the name. */
  readonly detail: string;
  /** What TalkBack reads in its place. */
  readonly detailSaid?: string;
  readonly isChosen: boolean;
  /** Why it cannot be chosen now, for TalkBack; the screen says it too: null when `detail` does. */
  readonly inactive?: { readonly reason: string | null } | undefined;
  readonly onPress: () => void;
  readonly testID: string;
};

/** One of a few choices, each a row across its container; the chosen one is marked. */
export const ChoiceRow = ({
  name,
  detail,
  detailSaid = detail,
  isChosen,
  inactive,
  onPress,
  testID,
}: Props) => {
  const { theme } = useTheme();
  const { choiceRow, border } = theme.layout;
  const c = theme.colors;
  const label = inactiveLabel(name, detailSaid);
  const reason = inactive?.reason ?? null;
  // What it holds is read while it waits: only its name is faint.
  const opacity = inactive === undefined ? 1 : theme.opacity.inactive;
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={reason === null ? label : inactiveLabel(label, reason)}
      accessibilityState={{ selected: isChosen }}
      disabled={inactive !== undefined}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: choiceRow.gap,
        minHeight: choiceRow.minHeight,
        paddingVertical: choiceRow.vertical,
        paddingHorizontal: choiceRow.side,
        borderWidth: border,
        borderColor: isChosen ? c.text : c.line,
        borderRadius: theme.radii.button,
        backgroundColor: isChosen ? c.surface : undefined,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: choiceRow.inner }}>
        <UiText weight="bold" style={{ opacity }}>
          {name}
        </UiText>
        <UiText size="caption" tone="textSecondary">
          {detail}
        </UiText>
      </View>
      {isChosen ? (
        <View style={{ opacity }}>
          <Icon name={ICON.Check} color={c.text} />
        </View>
      ) : null}
    </TapArea>
  );
};
