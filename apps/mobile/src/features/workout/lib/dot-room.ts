import type { TouchRoom } from '@/components/ui';
import { cellsInLine } from '@/components/ui/cells-in-line';
import type { Theme } from '@/lib/theme/tokens';

type Dot = {
  /** Its place among the dots, and how many there are. */
  readonly at: number;
  readonly count: number;
  /** The width of their line; null: not known yet. */
  readonly width: number | null;
};

/**
 * How far the touch zone of a dot goes on each side: over the first line up over the name, which takes no tap; between two
 * dots each takes its half of the gap, so no two zones overlap, whatever the number of lines is.
 */
export const dotRoom = (
  { at, count, width }: Dot,
  { size, gap, zone }: Theme['layout']['workout']['dots'],
): Required<TouchRoom> => {
  const inLine = width === null ? count : cellsInLine({ width, gap, least: size, most: count });
  const half = gap / 2;
  const column = at % inLine;
  const isInLastLine = at - column + inLine >= count;
  const isLast = at === count - 1 || column === inLine - 1;
  // Past the last one of a line there is only the free end of the line.
  const free = width === null ? half : width - (column + 1) * (size + gap) + gap;
  return {
    top: at < inLine ? zone.top : half,
    right: isLast ? Math.max(half, Math.min(zone.last, free)) : half,
    bottom: isInLastLine ? zone.bottom : half,
    left: column === 0 ? zone.first : half,
  };
};
