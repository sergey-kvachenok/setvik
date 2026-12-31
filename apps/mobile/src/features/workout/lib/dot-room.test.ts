import { describe, expect, it } from 'vitest';

import { LAYOUT } from '@/lib/theme/tokens';

import { dotRoom } from './dot-room';

const DOTS = LAYOUT.workout.dots;

describe('the touch zones of the dots', () => {
  it('in one line go up over the name, half of the gap to each neighbour, and out at both ends', () => {
    const roomOf = (at: number) => dotRoom({ at, count: 3, width: 200 }, DOTS);
    expect(roomOf(0)).toEqual({ top: 29, right: 2.5, bottom: 6, left: 4 });
    expect(roomOf(1)).toEqual({ top: 29, right: 2.5, bottom: 6, left: 2.5 });
    expect(roomOf(2)).toEqual({ top: 29, right: 14, bottom: 6, left: 2.5 });
  });

  it('in more lines share the gap between two of them, so that no zone lies over a dot of another line', () => {
    // 65 has room for five with the gaps between them.
    const roomOf = (at: number) => dotRoom({ at, count: 12, width: 65 }, DOTS);
    expect(roomOf(1)).toMatchObject({ top: 29, bottom: 2.5 });
    expect(roomOf(5)).toEqual({ top: 2.5, right: 2.5, bottom: 2.5, left: 4 });
    // No dot is right under this one, but the last one of the line under it has the free end there.
    expect(roomOf(9)).toEqual({ top: 2.5, right: 2.5, bottom: 2.5, left: 2.5 });
    expect(roomOf(10)).toMatchObject({ top: 2.5, bottom: 6, left: 4 });
    expect(roomOf(11)).toMatchObject({ top: 2.5, bottom: 6, right: 14 });
  });
});
