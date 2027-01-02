import type { Point, Size } from './frames-in-lines';

// Where the points of a graph stand, in a place of any size: the earliest at the left edge and the latest at the right one.

/** What stands at a point. */
export type GraphValue = {
  /** When it was, in any unit; no two have the same. */
  readonly at: number;
  readonly value: number;
};

/** Kept over the greatest value and under the least one, as a share of what is between them. */
const AROUND = 0.15;
/** From a line of the grid to the next one, as a share of the whole height. */
export const GRID_STEP = 0.35;
/** The height of each line of the grid as a share of the whole, from the top: one in the middle and one on each side of it. */
const GRID = [0.5 - GRID_STEP, 0.5, 0.5 + GRID_STEP] as const;

export type GridLine = { readonly share: number; readonly value: number };

/**
 * The values between the top and the bottom. `unit` is the least difference that is written: the lines of the grid are never
 * nearer to each other, so that no two of them are written alike.
 */
const scaleOf = (points: readonly GraphValue[], unit: number) => {
  const values = points.map(({ value }) => value);
  const least = Math.min(...values);
  const greatest = Math.max(...values);
  const middle = (least + greatest) / 2;
  const whole = Math.max((greatest - least) * (1 + 2 * AROUND), unit / GRID_STEP);
  return {
    shareOf: (value: number): number => 0.5 - (value - middle) / whole,
    grid: GRID.map((share): GridLine => ({ share, value: middle + (0.5 - share) * whole })),
    greatestAt: values.indexOf(greatest),
  };
};

export type GraphPlaces = {
  /** Of every point, in their order. */
  readonly places: readonly Point[];
  readonly grid: readonly GridLine[];
  /** Which point is the greatest; of equal ones the first. */
  readonly greatestAt: number;
};

/** Of two points or more, the earliest first. */
export const graphPlaces = (
  points: readonly GraphValue[],
  size: Size,
  unit: number,
): GraphPlaces => {
  const { shareOf, grid, greatestAt } = scaleOf(points, unit);
  const from = points.at(0)?.at ?? 0;
  const whole = (points.at(-1)?.at ?? 0) - from;
  const places = points.map(({ at, value }) => ({
    x: ((at - from) / whole) * size.width,
    y: shareOf(value) * size.height,
  }));
  return { places, grid, greatestAt };
};

/** Which of them is the nearest to a finger along the line. */
export const nearestPlace = (places: readonly Point[], x: number): number => {
  let nearest = 0;
  let least = Infinity;
  places.forEach((place, index) => {
    const away = Math.abs(place.x - x);
    if (away < least) [nearest, least] = [index, away];
  });
  return nearest;
};
