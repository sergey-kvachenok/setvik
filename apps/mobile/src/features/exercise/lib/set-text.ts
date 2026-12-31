import { type Locale, SIDE_FIELDS } from '@setvik/shared/model';

import { NO_NUMBER } from '@/components/ui';

import type { SetFieldLook, ShownNumbers } from './set-fields';

/** Between the sets of a line. */
export const SET_SEPARATOR = ' · ';

const [LEFT, RIGHT] = SIDE_FIELDS;

/** The two numbers of a set in one text, the left first. */
export type SidesText = (left: string, right: string) => string;
export const sidesInLine: SidesText = (left, right) => `${left}/${right}`;

/**
 * The repetitions as the set itself has them: a past one keeps its own, whatever its exercise has now. With the sides
 * apart «10/8», or «10» when they are equal (requirements «5.2б»).
 */
const repsText = (
  set: ShownNumbers,
  write: (value?: number | null) => string,
  sides: SidesText,
): string => {
  if (set.reps !== null) return write(set.reps);
  const [left, right] = [write(set[LEFT]), write(set[RIGHT])];
  return left === right ? left : sides(left, right);
};

/** The numbers of a set in one text: «80×8», «—×8», «20×10/8». `sides`: how two different ones are written. */
export const setText = (
  looks: readonly SetFieldLook[],
  set: ShownNumbers,
  locale: Locale,
  sides: SidesText = sidesInLine,
): string =>
  looks
    // It is written with the left one.
    .filter(({ field }) => field !== RIGHT)
    .map(({ field, rules }) => {
      const write = (value: number | null = null): string =>
        value === null ? NO_NUMBER : rules.kind.format(locale, value);
      return field === 'reps' || field === LEFT ? repsText(set, write, sides) : write(set[field]);
    })
    .join('×');

/** Several sets in one line, «—» for one that was not done: «100×5 · — · 90×8». */
export const setsText = (
  looks: readonly SetFieldLook[],
  sets: readonly (ShownNumbers | null)[],
  locale: Locale,
  sides?: SidesText,
): string =>
  sets
    .map((set) => (set === null ? NO_NUMBER : setText(looks, set, locale, sides)))
    .join(SET_SEPARATOR);
