import type { TapAreaProps } from './tap-area';

type Room = NonNullable<TapAreaProps['room']>;

/**
 * The room for the zone of one of several controls that touch each other, in one line or, when they do not fit,
 * in more: zones meet at the border of two neighbours, beside each other or one under the other. `tops`: where
 * each of them is, by its place; `room`: around all of them together.
 */
export const roomInLines = (tops: readonly number[], place: number, room: Room): Room => {
  const top = tops[place];
  if (top === undefined) return room;
  return {
    ...room,
    ...(tops[place - 1] === top && { left: 0 }),
    ...(tops[place + 1] === top && { right: 0 }),
    ...(tops.some((one) => one < top) && { top: 0 }),
    ...(tops.some((one) => one > top) && { bottom: 0 }),
  };
};
