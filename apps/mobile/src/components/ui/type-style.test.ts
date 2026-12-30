import { expect, it } from 'vitest';

import { TYPE_SCALE } from '@/lib/theme/tokens';

import { letterRoom, typeStyle } from './type-style';

it('turns the parts of a step of the type scale into those of its size', () => {
  expect(typeStyle({ size: 20, line: 1.5, tracking: -0.01 })).toEqual({
    fontSize: 20,
    lineHeight: 30,
    letterSpacing: -0.2,
    includeFontPadding: false,
  });
});

/** What Android makes of a size with a font of 200% (FontScaleConverterFactory). */
const CURVE = [
  [18, 30],
  [20, 34],
  [24, 36],
  [30, 38],
  [100, 100],
] as const;
const enlarged = (size: number): number => {
  const at = Math.max(
    1,
    CURVE.findIndex(([from]) => size <= from),
  );
  const [[from, to], [nextFrom, nextTo]] = [CURVE[at - 1]!, CURVE[at]!];
  return to + ((size - from) * (nextTo - to)) / (nextFrom - from);
};
/** The line in which no «g», «у» or «Й» of a face is cut, as a share of its size: the most of our faces, Manrope. */
const WHOLE_LINE = 1.276;

it.each(['title', 'innerTitle', 'formName', 'sheetTitle', 'running', 'openCard'] as const)(
  'the letters of a title are whole with a font of 200%: %s',
  (step) => {
    const { fontSize, lineHeight } = typeStyle(TYPE_SCALE[step]);
    const out = (WHOLE_LINE * enlarged(fontSize) - enlarged(lineHeight)) / 2;
    const { paddingVertical, marginVertical } = letterRoom(TYPE_SCALE[step]);
    // A pixel is what the rounding of a line may take.
    expect(paddingVertical).toBeGreaterThan(out + 1);
    expect(paddingVertical + marginVertical).toBe(0);
  },
);
