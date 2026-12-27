import { expect, it } from 'vitest';

import { roomInLines } from './room-in-lines';

const room = { top: 10, bottom: 8 };
const of = (...tops: readonly number[]) => tops.map((_, place) => roomInLines(tops, place, room));

it('in one line the zones meet beside each other', () => {
  expect(of(3, 3, 3)).toEqual([
    { ...room, right: 0 },
    { ...room, left: 0, right: 0 },
    { ...room, left: 0 },
  ]);
});

it('one under the other they meet there, and have their sides free', () => {
  expect(of(3, 38)).toEqual([
    { top: 10, bottom: 0 },
    { top: 0, bottom: 8 },
  ]);
  expect(of(3, 3, 38)).toEqual([
    { top: 10, bottom: 0, right: 0 },
    { top: 10, bottom: 0, left: 0 },
    { top: 0, bottom: 8 },
  ]);
});
