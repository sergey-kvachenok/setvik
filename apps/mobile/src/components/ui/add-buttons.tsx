import { useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { Icon } from './icon';
import { ICON } from './icon-shapes';
import { inactiveLabel } from './inactive-label';
import { nameLeast } from './name-least';
import { TapArea } from './tap-area';
import { UiText } from './ui-text';

export type AddAction = {
  readonly label: string;
  /** What TalkBack says, when it is more than the label. */
  readonly accessibilityLabel?: string;
  readonly onPress: () => void;
  /** Why it is inactive, said under it; null while it is not. */
  readonly reason?: string | null;
  readonly testID: string;
};

/** Under a list across the screen, or inside a card. */
export type AddPlace = 'list' | 'card';

type FaceProps = Required<Omit<AddAction, 'accessibilityLabel'>> &
  Pick<AddAction, 'accessibilityLabel'> & { readonly place: AddPlace };

const Face = ({ label, accessibilityLabel = label, onPress, reason, place, testID }: FaceProps) => {
  const { theme } = useTheme();
  const { addButton, border } = theme.layout;
  const { minHeight, gap, side, padding } = addButton[place];
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={
        reason === null ? accessibilityLabel : inactiveLabel(accessibilityLabel, reason)
      }
      onPress={onPress}
      disabled={reason !== null}
      pressedStyle={{ backgroundColor: theme.colors.surface }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap,
        minHeight,
        paddingHorizontal: side,
        paddingVertical: padding,
        borderWidth: border,
        borderStyle: 'dashed',
        borderColor: theme.colors.text,
        borderRadius: place === 'list' ? theme.radii.button : theme.radii.control,
        opacity: reason === null ? 1 : theme.opacity.inactive,
      }}
    >
      <Icon name={ICON.Plus} color={theme.colors.text} />
      <UiText
        size={place === 'list' ? 'outlined' : 'body'}
        weight="bold"
        style={{ flexShrink: 1, textAlign: 'center' }}
      >
        {label}
      </UiText>
    </TapArea>
  );
};

type Props = { readonly place: AddPlace; readonly actions: readonly AddAction[] };

/**
 * Dashed buttons that add more of what is over them, equal ones beside each other while the words of all of them fit so,
 * otherwise one under another. Why some are inactive is said under all of them.
 */
export const AddButtons = ({ place, actions }: Props) => {
  const { fontScale } = useWindowDimensions();
  const { addButton } = useTheme().theme.layout;
  const { gap, around, word, reasonTop } = addButton.beside;
  const isAlone = actions.length === 1;
  const least =
    around +
    Math.max(...actions.map(({ label }) => nameLeast(label, word))) * Math.max(fontScale, 1);
  return (
    <View>
      <View style={isAlone ? null : { flexDirection: 'row', flexWrap: 'wrap', gap }}>
        {actions.map(({ reason = null, ...action }) => (
          <View
            key={action.testID}
            style={isAlone ? null : { flexGrow: 1, flexBasis: least, maxWidth: '100%' }}
          >
            <Face place={place} reason={reason} {...action} />
          </View>
        ))}
      </View>
      {actions
        .flatMap(({ reason, testID }) => (reason ? [{ reason, testID }] : []))
        .map(({ reason, testID }, index) => (
          <UiText
            key={testID}
            size="caption"
            tone="textSecondary"
            style={{ marginTop: isAlone || index > 0 ? addButton.reasonTop : reasonTop }}
          >
            {reason}
          </UiText>
        ))}
    </View>
  );
};
