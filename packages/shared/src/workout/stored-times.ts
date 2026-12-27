import { MS_PER_SECOND } from '../model/constants';

/** The stored time `at` moved by some seconds. */
export const movedBy = (at: string, seconds: number): string =>
  new Date(Date.parse(at) + seconds * MS_PER_SECOND).toISOString();

/** The seconds from one stored time to another; below 0 when the clock was set back between them. */
export const secondsBetween = (from: string, to: string): number =>
  (Date.parse(to) - Date.parse(from)) / MS_PER_SECOND;

/** The later of two stored times: they are texts of one width (timestampSchema). */
export const laterOf = (a: string, b: string): string => (a >= b ? a : b);
