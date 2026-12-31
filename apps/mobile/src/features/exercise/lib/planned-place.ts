import type { SetPlace } from '@setvik/shared/workout';

/** The place of a set of a plan, which holds no warm-ups (requirements «5.2а»), by its index there. */
export const plannedPlace = (index: number): Pick<SetPlace, 'isWarmUp' | 'number'> => ({
  isWarmUp: false,
  number: index + 1,
});
