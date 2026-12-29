import { useEffect } from 'react';
import { TextInput } from 'react-native';

import { useOnLeave } from '@/lib/navigation/use-on-leave';
import { useTheme } from '@/lib/theme/use-theme';

import { GROWING_INPUT } from './growing-input';
import { inOneParagraph } from './in-one-paragraph';
import { useTypedOnce } from './use-typed-once';
import { useIsAppInFront } from './window-turn';

type Props = {
  readonly initial: string;
  /** What TalkBack says. */
  readonly label: string;
  readonly maxLength: number;
  /** The text once the field is left, by Enter too, called once; false when it is refused. */
  readonly onTyped: (text: string) => boolean;
  readonly testID: string;
};

/**
 * A title turned into a field in its place: it has the focus at once, all of it is chosen, and it lasts until it
 * is left. It is as high as its text, and Enter adds no line.
 */
export const TitleField = ({ initial, label, maxLength, onTyped, testID }: Props) => {
  const { theme } = useTheme();
  const { text, setText, take, input, onFocus, onBlur } = useTypedOnce(initial, onTyped);
  useOnLeave(take);
  // The sheet that opened it may be a window over the app still, and the keyboard would not come. Not `autoFocus`: a
  // sheet of the web preview gives the focus back to what had it, later than that.
  const isInFront = useIsAppInFront();
  useEffect(() => {
    if (isInFront) input.current?.focus();
  }, [input, isInFront]);
  const { size, line, tracking } = theme.type.title;
  return (
    <TextInput
      ref={input}
      testID={testID}
      accessibilityLabel={label}
      selectTextOnFocus
      multiline
      submitBehavior="blurAndSubmit"
      returnKeyType="done"
      value={text}
      onChangeText={(typed) => {
        setText(inOneParagraph(typed));
      }}
      onFocus={onFocus}
      onBlur={onBlur}
      maxLength={maxLength}
      style={[
        {
          padding: 0,
          borderWidth: 0,
          borderBottomWidth: theme.layout.border,
          borderColor: theme.colors.text,
          color: theme.colors.text,
          fontFamily: theme.fonts.heading,
          fontSize: size,
          lineHeight: size * line,
          letterSpacing: size * tracking,
          textAlignVertical: 'top',
          includeFontPadding: false,
          // The web preview's own focus ring.
          outlineStyle: 'solid',
          outlineWidth: 0,
        },
        GROWING_INPUT,
      ]}
    />
  );
};
