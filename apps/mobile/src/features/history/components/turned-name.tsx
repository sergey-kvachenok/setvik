import { View } from 'react-native';

import { ICON, IconButton, UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

type Way = {
  readonly testID: string;
  readonly label: string;
  /** It leads no further. */
  readonly isLast: boolean;
  readonly onPress: () => void;
};

type Props = {
  readonly name: string;
  readonly testID: string;
  readonly before: Way;
  readonly after: Way;
};

/** «‹ Декабрь ›»: what is shown, between the ways to the one before it and the one after it. */
export const TurnedName = ({ name, testID, before, after }: Props) => {
  const { turned } = useTheme().theme.layout.history;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: turned.top,
        marginHorizontal: turned.side,
        marginBottom: turned.bottom,
      }}
    >
      <Arrow icon={ICON.Back} way={before} />
      <UiText testID={testID} weight="heading" style={{ flexShrink: 1, textAlign: 'center' }}>
        {name}
      </UiText>
      <Arrow icon={ICON.Forward} way={after} />
    </View>
  );
};

type ArrowProps = { readonly icon: typeof ICON.Back | typeof ICON.Forward; readonly way: Way };

const Arrow = ({ icon, way: { testID, label, isLast, onPress } }: ArrowProps) => (
  <IconButton testID={testID} icon={icon} label={label} disabled={isLast} onPress={onPress} />
);
