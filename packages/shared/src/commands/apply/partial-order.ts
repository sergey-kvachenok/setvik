import { hasNoDuplicates } from '../../model/catalog-seed';
import { REFUSAL_REASON } from '../refusal';
import type { ApplyRefusal } from './apply-result';
import { refuse } from './row-change-builders';

/**
 * Why `named` is no new order of the `count` things there are; null: it is one. It names each of them once
 * (decisions/commands.md, "A new order is one command per completed drag"). That it names no other is
 * checked before, by what they are.
 */
export const partialOrder = (named: readonly string[], count: number): ApplyRefusal | null => {
  if (!hasNoDuplicates(named)) return refuse(REFUSAL_REASON.OrderNamesTwice);
  return named.length < count ? refuse(REFUSAL_REASON.OrderLeavesOut) : null;
};
