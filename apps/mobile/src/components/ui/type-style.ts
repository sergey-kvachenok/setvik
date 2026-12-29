import type { TextStyleToken } from '@/lib/theme/tokens';

/** How text of a step of the type scale is set, one that is typed too; its face and its colour are apart. */
export const typeStyle = ({ size, line, tracking }: TextStyleToken) => ({
  fontSize: size,
  lineHeight: size * line,
  letterSpacing: size * tracking,
  includeFontPadding: false,
});

/** A share of the size: more than any face of the themes goes out of a line by the font sizes of Android. */
const LETTER_ROOM = 0.25;

/**
 * Room for the letters that go out of the tight line of a title; it moves nothing around the text. Android enlarges
 * large sizes less than small ones (by 2 a size of 18 grows to 30, one of 30 to 38), and the height of a line is the
 * larger of the two, so with a font of 200% a line of 1.1 comes to 1.02 of its size, and the text ends where it does.
 */
export const letterRoom = ({ size }: TextStyleToken) => ({
  paddingVertical: size * LETTER_ROOM,
  marginVertical: -size * LETTER_ROOM,
});
