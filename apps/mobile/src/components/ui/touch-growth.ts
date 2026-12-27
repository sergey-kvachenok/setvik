/**
 * What the sides of a touch zone may take where another control is near; a side that is not named takes at
 * most its half.
 */
export type TouchRoom = {
  readonly top?: number;
  readonly right?: number;
  readonly bottom?: number;
  readonly left?: number;
};

/** The height a control is drawn with, and the least one of its touch zone. */
type Heights = { readonly drawn: number; readonly zone: number };

/**
 * How far a touch zone grows around a control that is drawn lower than it. Over and under it each side takes
 * a half; what one side has no room for goes to the other, if that one is said to have room for it.
 */
export const touchGrowth = (
  { drawn, zone }: Heights,
  room: TouchRoom = {},
): Required<TouchRoom> => {
  const missing = Math.max(0, zone - drawn);
  const half = missing / 2;
  const { top = half, right = half, bottom = half, left = half } = room;
  return {
    top: Math.min(top, missing - Math.min(half, bottom)),
    right: Math.min(half, right),
    bottom: Math.min(bottom, missing - Math.min(half, top)),
    left: Math.min(half, left),
  };
};
