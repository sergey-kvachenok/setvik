import type { CurrentRest } from '@tally/shared/model';

/**
 * Whether the end of a rest is signalled at `now`, in ms: while it is still to come, and when «−15 с» has
 * just brought it. `told` is the rest the phone was told of before. One that was over when it was first told
 * of, after a start of the app or an «Отменить», is late, and late is silent.
 */
export const isEndSignalled = (
  rest: CurrentRest,
  told: CurrentRest | null,
  now: number,
): boolean => {
  const isAhead = ({ endsAt }: CurrentRest) => Date.parse(endsAt) > now;
  return isAhead(rest) || (told?.setId === rest.setId && isAhead(told));
};
