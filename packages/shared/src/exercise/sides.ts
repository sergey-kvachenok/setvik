import type { GivenValues, SideReps } from '../model/exercise';
import { areSidesApart, type CardRecording } from './exercise-type';

// The repetitions of a set of a workout: one number for both sides, or one for each (requirements «5.2б»).

type Reps = Pick<GivenValues, 'reps' | keyof SideReps>;

/**
 * With how many repetitions a set counts: its one number, or that of the weaker side; null while one of them is empty.
 * Whoever calculates with the repetitions of a set of a workout asks it here.
 */
export const countedReps = ({ reps, repsLeft = null, repsRight = null }: Reps): number | null =>
  reps ?? (repsLeft === null || repsRight === null ? null : Math.min(repsLeft, repsRight));

/** Whether the two sides did not do the same: then the weaker one counts. */
export const areSidesUneven = ({ repsLeft = null, repsRight = null }: Partial<SideReps>): boolean =>
  repsLeft !== repsRight;

/** The set as a plan or a comparison takes it: with the one number it counts with. */
export const withCountedReps = <S extends Reps>(set: S): S & SideReps => ({
  ...set,
  reps: countedReps(set),
  repsLeft: null,
  repsRight: null,
});

/**
 * The one number «Вместе» leaves of a set: the weaker side, and while only one side is entered the number that is there.
 * It is not what the set counts with, which is none until both are.
 */
export const repsTogether = (set: Reps): number | null =>
  countedReps(set) ?? set.repsLeft ?? set.repsRight ?? null;

/** A set of any time, or of a plan, with the repetitions as the card has them: one number goes to both sides. */
export const inSidesOf = <S extends Reps>(card: CardRecording, set: S): S & SideReps => {
  if (!areSidesApart(card)) {
    return { ...set, reps: repsTogether(set), repsLeft: null, repsRight: null };
  }
  const { reps, repsLeft = null, repsRight = null } = set;
  return reps === null
    ? { ...set, repsLeft, repsRight }
    : { ...set, reps: null, repsLeft: reps, repsRight: reps };
};
