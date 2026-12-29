import { TextInput } from 'react-native';

import { useOnLeave } from '@/lib/navigation/use-on-leave';
import { useTheme } from '@/lib/theme/use-theme';

import { GROWING_INPUT } from './growing-input';
import { inOneParagraph } from './in-one-paragraph';
import { typeStyle } from './type-style';
import { useFocusAtOnce } from './use-focus-at-once';
import { useTypedOnce } from './use-typed-once';

type Props = {
  readonly initial: string;
  /** What TalkBack says. */
  readonly label: string;
  readonly maxLength: number;
  /** The text once the field is left, by Enter too, called once; false when it is refused. */
  readonly onTyped: (text: string) => boolean;
  /** Of a screen opened from another one it is smaller. */
  readonly size?: 'title' | 'innerTitle';
  readonly testID: string;
};

/**
 * A title turned into a field in its place: it has the focus at once, all of it is chosen, and it lasts until it
 * is left. It is as high as its text, and Enter adds no line.
 */
export const TitleField = ({
  initial,
  label,
  maxLength,
  onTyped,
  size = 'title',
  testID,
}: Props) => {
  const { theme } = useTheme();
  const { text, setText, take, input, onFocus, onBlur } = useTypedOnce(initial, onTyped);
  useOnLeave(take);
  const startsFocused = useFocusAtOnce(input);
  return (
    <TextInput
      ref={input}
      testID={testID}
      accessibilityLabel={label}
      autoFocus={startsFocused}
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
          ...typeStyle(theme.type[size]),
          textAlignVertical: 'top',
          // The web preview's own focus ring.
          outlineStyle: 'solid',
          outlineWidth: 0,
        },
        GROWING_INPUT,
      ]}
    />
  );
};
