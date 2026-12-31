import type { ReactNode } from 'react';
import { type StyleProp, Text, type TextStyle } from 'react-native';

import type { Palette, Theme } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/use-theme';

import { letterRoom, typeStyle } from './type-style';

type TextSize = keyof Theme['type'];
type TextWeight = keyof Theme['fonts'];
type TextTone = keyof Pick<
  Palette,
  | 'text'
  | 'textSecondary'
  | 'onAccent'
  | 'onAccentSecondary'
  | 'warning'
  | 'onWarning'
  | 'onToast'
  | 'toastAction'
>;

type Props = {
  readonly children: ReactNode;
  readonly size?: TextSize;
  readonly weight?: TextWeight;
  readonly tone?: TextTone;
  /** Read as a heading by TalkBack. */
  readonly heading?: boolean;
  readonly lines?: number;
  readonly maxFontScale?: number;
  /** What TalkBack reads in its place. */
  readonly said?: string | undefined;
  readonly testID?: string;
  readonly style?: StyleProp<TextStyle>;
};

/** Every text of the app: a size from the type scale, a font weight, a palette tone. */
export const UiText = ({
  children,
  size = 'body',
  weight = 'regular',
  tone = 'text',
  heading = false,
  lines,
  maxFontScale,
  said,
  testID,
  style,
}: Props) => {
  const { theme } = useTheme();
  return (
    <Text
      testID={testID}
      {...(heading ? { accessibilityRole: 'header' } : {})}
      {...(lines === undefined ? {} : { numberOfLines: lines })}
      {...(said === undefined ? {} : { accessibilityLabel: said })}
      {...(maxFontScale === undefined ? {} : { maxFontSizeMultiplier: maxFontScale })}
      style={[
        {
          color: theme.colors[tone],
          fontFamily: theme.fonts[weight],
          ...typeStyle(theme.type[size]),
        },
        AS_DRAWN.has(weight) ? null : TABULAR,
        weight === 'heading' ? letterRoom(theme.type[size]) : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
};

/** The faces of titles and of large numbers keep the digits they were drawn with (the prototype). */
const AS_DRAWN: ReadonlySet<TextWeight> = new Set(['heading', 'numbers']);

/** Digits of one width, so a changing number does not move what is beside it. */
const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] };
