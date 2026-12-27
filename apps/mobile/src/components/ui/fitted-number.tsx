import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { OneLine } from './one-line';
import { UiText } from './ui-text';
import { useFittedSize } from './use-fitted-size';

type Props = {
  readonly text: string;
  readonly tone: 'text' | 'textSecondary' | 'warning';
  /** The size it has when it fits. */
  readonly size?: 'setNumber' | 'timer';
  readonly weight?: 'heading' | 'numbers';
};

/** A number in its place: one wider than the place is drawn smaller, so that it is seen whole. */
export const FittedNumber = ({
  text,
  tone,
  size: full = 'setNumber',
  weight = 'heading',
}: Props) => {
  const { theme } = useTheme();
  const { size, place, line, onLayout, onLineLayout } = useFittedSize(text, theme.type[full].size);
  return (
    <View ref={place} onLayout={onLayout} style={styles.place}>
      <OneLine ref={line} onLayout={onLineLayout}>
        <UiText size={full} weight={weight} tone={tone} style={{ fontSize: size }}>
          {text}
        </UiText>
      </OneLine>
    </View>
  );
};

const styles = StyleSheet.create({
  place: { alignSelf: 'stretch', alignItems: 'center', overflow: 'hidden' },
});
