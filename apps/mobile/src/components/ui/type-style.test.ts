import { expect, it } from 'vitest';

import { typeStyle } from './type-style';

it('turns the parts of a step of the type scale into those of its size', () => {
  expect(typeStyle({ size: 20, line: 1.5, tracking: -0.01 })).toEqual({
    fontSize: 20,
    lineHeight: 30,
    letterSpacing: -0.2,
    includeFontPadding: false,
  });
});
