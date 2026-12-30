import { untilStoppedOf, type WhatRuns } from '../../workout/activity';
import type { ApplyResult } from './apply-result';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied } from './row-change-builders';
import { allTimers, timersRemoved } from './timer-changes';

// The rest the user left in (requirements 5.8 «Продолжить»): it is over once the workout goes on, and the next set
// records none, as where there was no rest before it.

/** The rows that go as the workout goes on. While a set runs they are that set's, and stay. */
export const restLeft = (model: ReadModel, runs: WhatRuns): readonly RowChange[] =>
  untilStoppedOf(runs) === null ? timersRemoved(allTimers(model)) : [];

/**
 * A gesture made while the question stands, after the rows that are `left` are gone. Refused without them it was a
 * gesture of that rest («+15 с», «Начать подход», «Перейти к этому упражнению»), and the answer is all there is to it.
 */
export const appliedWithout = (
  left: readonly RowChange[],
  model: ReadModel,
  apply: (model: ReadModel) => ApplyResult,
): ApplyResult => {
  const result = apply({ ...model, getCurrentTimer: () => null, getEndedRest: () => null });
  return result.ok ? { ...result, changes: [...left, ...result.changes] } : applied(left);
};
