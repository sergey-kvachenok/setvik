import type { TextStyleToken } from '@/lib/theme/tokens';

/** How text of a step of the type scale is set, one that is typed too; its face and its colour are apart. */
export const typeStyle = ({ size, line, tracking }: TextStyleToken) => ({
  fontSize: size,
  lineHeight: size * line,
  letterSpacing: size * tracking,
  includeFontPadding: false,
});
