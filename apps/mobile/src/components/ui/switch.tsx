import { useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import type { Choice } from './choice-chips';
import { useChoiceOpacity } from './read-only';
import { roomInLines } from './room-in-lines';
import { TapArea } from './tap-area';
import type { TouchRoom } from './touch-growth';
import { UiText } from './ui-text';

type Props<T extends string> = {
  /** What is chosen here, for TalkBack. */
  readonly label: string;
  readonly choices: readonly Choice<T>[];
  readonly selected: T;
  readonly onChoose: (value: T) => void;
  readonly size?: 'usual' | 'small';
  /** Across its container, the choices from its start; without it only as wide as they are. */
  readonly isWide?: boolean;
  /** Where another control is near (TapArea). */
  readonly room?: TouchRoom;
  readonly testID: string;
};

/** One of a few short names in one small bar; the chosen one is filled. */
export const Switch = <T extends string>({
  label,
  choices,
  selected,
  onChoose,
  size = 'usual',
  isWide = false,
  room = {},
  testID,
}: Props<T>) => {
  const { theme } = useTheme();
  const { switch: bar, border } = theme.layout;
  const option = size === 'small' ? bar.small : bar.option;
  const c = theme.colors;
  const opacityOf = useChoiceOpacity();
  /** Where each stands: until that is known, in one line. */
  const [tops, setTops] = useState<readonly number[]>(() => choices.map(() => 0));
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        // With a large system font its long names stand under each other.
        ...(size === 'small' && {
          flexWrap: 'wrap',
          justifyContent: isWide ? 'flex-start' : 'center',
          maxWidth: '100%',
        }),
        padding: bar.padding,
        borderWidth: border,
        borderColor: c.text,
        borderRadius: bar.radius,
      }}
    >
      {choices.map(({ value, label: name }, index) => {
        const isSelected = value === selected;
        return (
          <TapArea
            key={value}
            testID={`${testID}-${value}`}
            accessibilityLabel={`${label}: ${name}`}
            accessibilityState={{ selected: isSelected }}
            onPress={() => {
              onChoose(value);
            }}
            drawnHeight={option.height}
            onLayout={({ nativeEvent }) => {
              const { y } = nativeEvent.layout;
              setTops((known) =>
                known[index] === y ? known : known.map((top, place) => (place === index ? y : top)),
              );
            }}
            room={roomInLines(tops, index, room)}
            style={{
              minWidth: option.minWidth,
              alignItems: 'center',
              paddingHorizontal: option.side,
              borderRadius: option.radius,
              backgroundColor: isSelected ? c.accent : undefined,
              opacity: opacityOf(isSelected),
            }}
          >
            <UiText
              size={size === 'small' ? 'caption' : 'small'}
              weight="bold"
              tone={isSelected ? 'onAccent' : 'text'}
            >
              {name}
            </UiText>
          </TapArea>
        );
      })}
    </View>
  );
};
