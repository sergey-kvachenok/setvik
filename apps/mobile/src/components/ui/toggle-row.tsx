import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { TapArea } from './tap-area';
import { UiText } from './ui-text';

type Props = {
  readonly label: string;
  readonly isOn: boolean;
  /** On when it is off, and off when it is on. */
  readonly onTurn: () => void;
  readonly testID: string;
};

/** A line that is on or off, by a tap anywhere on it. */
export const ToggleRow = ({ label, isOn, onTurn, testID }: Props) => {
  const { theme } = useTheme();
  const c = theme.colors;
  const { toggle, border } = theme.layout;
  const { bar, knob } = toggle;
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={label}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      onPress={onTurn}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: toggle.gap,
        minHeight: toggle.minHeight,
        paddingVertical: toggle.vertical,
      }}
    >
      <UiText size="body" weight="semiBold" style={{ flex: 1, minWidth: 0 }}>
        {label}
      </UiText>
      <View
        style={{
          ...bar,
          borderWidth: border,
          borderRadius: bar.height / 2,
          borderColor: isOn ? c.accent : c.line,
          backgroundColor: isOn ? c.accent : c.surfaceRaised,
        }}
      >
        <View
          style={{
            position: 'absolute',
            top: knob.top,
            left: isOn ? knob.on : knob.off,
            width: knob.side,
            height: knob.side,
            borderRadius: knob.side / 2,
            backgroundColor: isOn ? c.onAccentIcon : c.textSecondary,
          }}
        />
      </View>
    </TapArea>
  );
};
