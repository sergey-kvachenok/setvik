import {
  applyCommand,
  type ApplyResult,
  type Command,
  type ReadModel,
} from '@setvik/shared/commands';

import type { LocalDb } from './local-db';
import { writeRowChanges } from './write-row-changes';

/**
 * The local applier of dispatch: the shared pure applier over the SQLite model, of a command made at `at`, then
 * its row changes in one transaction. A refusal writes nothing.
 */
export const applyLocally = (
  db: LocalDb,
  model: ReadModel,
  command: Command,
  at: string,
): ApplyResult => {
  const result = applyCommand(model, command, at);
  if (result.ok) writeRowChanges(db, result.changes);
  return result;
};
