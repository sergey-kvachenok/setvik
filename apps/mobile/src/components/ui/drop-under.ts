import { framesInLines, type Measured } from './frames-in-lines';

/** What a release would do: put the elements in an order, or the lifted one onto another. */
export type Drop = {
  readonly order: readonly string[];
  /** The element it would be dropped onto; it stands where the order has it. */
  readonly onto: string | null;
};

/** How much of an element, around its middle, is a drop onto it; what is left at its edges is the order. */
const ONTO_SHARE = 0.5;

/**
 * What a finger at the height `y` means in a column where an element may be dropped onto another. Around the
 * middle of one it is that one, and past that zone the lifted element stands beyond it. It is asked of the places the elements
 * had when it was lifted, so it depends on the finger only: one that the finger comes to has not moved away
 * from under it yet, and nothing swaps back and forth under a finger that rests.
 */
export const dropUnder = (
  from: readonly string[],
  { id, y }: { readonly id: string; readonly y: number },
  measured: Measured,
): Drop => {
  const { frames } = framesInLines(from, measured);
  const own = from.indexOf(id);
  const zoneOf = (other: string) => {
    const { y: top, height } = frames.get(other) ?? { y: 0, height: 0 };
    const [middle, reach] = [top + height / 2, (height * ONTO_SHARE) / 2];
    return { top: middle - reach, bottom: middle + reach };
  };
  const onto = from.find((other) => {
    const { top, bottom } = zoneOf(other);
    return other !== id && y > top && y < bottom;
  });
  /** Whether an element stands before the lifted one now. */
  const isBefore = (other: string, at: number): boolean =>
    at < own ? y > zoneOf(other).top : y >= zoneOf(other).bottom;
  const others = from.flatMap((other, at) =>
    other === id ? [] : [{ id: other, isBefore: isBefore(other, at) }],
  );
  const idsOf = (before: boolean) =>
    others.filter(({ isBefore }) => isBefore === before).map((other) => other.id);
  return { order: [...idsOf(true), id, ...idsOf(false)], onto: onto ?? null };
};
