import { View } from 'react-native';

import { UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

/** The letter of an exercise in its superset; what TalkBack says is beside it. */
export const LetterBox = ({ letter }: { readonly letter: string }) => {
  const { theme } = useTheme();
  const { side, radius } = theme.layout.workout.superset.letter;
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: side,
        height: side,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius,
        backgroundColor: theme.colors.accent,
      }}
    >
      <UiText
        size="supersetLetter"
        weight="heading"
        tone="onAccent"
        lines={1}
        maxFontScale={theme.maxFontScale.picture}
      >
        {letter}
      </UiText>
    </View>
  );
};
