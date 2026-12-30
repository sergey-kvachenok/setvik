import { type ImplementedKind, parseCommand, type ParseResult } from '@setvik/shared/commands';
import { localDayOf } from '@setvik/shared/workout';

import type { DispatchDeps, DispatchInput } from './dispatch-types';

/** The command of a gesture made at `at`, checked by its payload's schema. */
export const buildCommand = <K extends ImplementedKind>(
  { zone, newId }: Pick<DispatchDeps, 'zone' | 'newId'>,
  { kind, payload }: DispatchInput<K>,
  at: Date,
): ParseResult => {
  if (typeof payload !== 'function') return parseCommand({ kind, payload });
  const now = at.toISOString();
  // The day asks the phone for its zone, which is slow: only a payload that takes it does.
  const today = () => localDayOf(at, zone);
  return parseCommand({ kind, payload: payload({ newId, now, today }) });
};
